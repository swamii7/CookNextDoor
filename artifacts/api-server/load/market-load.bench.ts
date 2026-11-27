import { it, expect, vi } from "vitest";
import express from "express";
import type {} from "pino-http";
import { mkdir, writeFile, stat, readFile } from "node:fs/promises";
import { cpus, totalmem } from "node:os";
import { monitorEventLoopDelay } from "node:perf_hooks";
import { sql } from "drizzle-orm";
import { db, pool } from "@workspace/db";
import { seed } from "./fixture";

// Never added to the application: authentication is replaced only inside Vitest.
vi.mock("@clerk/express", () => ({
  getAuth: (req: express.Request) => ({ userId: req.headers["x-load-user"] ?? null }),
}));
import router from "../src/routes/marketplace";
import dishesRouter from "../src/routes/dishes";

type Kind = "browse" | "history" | "analytics" | "write";
type Sample = { ms: number; status: number; valid: boolean };
const percentile = (values: number[], p: number) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return +sorted[Math.max(0, Math.ceil(sorted.length * p) - 1)].toFixed(2);
};
function summarize(samples: Sample[]) {
  const successes = samples.filter(s => s.status === 200 && s.valid);
  const quota = samples.filter(s => s.status === 429 && s.valid);
  return {
    requests: samples.length, successes: successes.length, quota: quota.length,
    errors: samples.length - successes.length - quota.length,
    errorRate: samples.length ? (samples.length - successes.length - quota.length) / samples.length : 0,
    quotaRate: samples.length ? quota.length / samples.length : 0,
    p50Ms: percentile(samples.map(s => s.ms), .5), p95Ms: percentile(samples.map(s => s.ms), .95),
    successP95Ms: percentile(successes.map(s => s.ms), .95),
    quotaP95Ms: percentile(quota.map(s => s.ms), .95),
  };
}

it("measures sustained marketplace traffic on a disposable local cluster", async () => {
  const socket = process.env.MARKET_LOAD_SOCKET ?? "";
  const url = new URL(process.env.DATABASE_URL!);
  // Fail before any query/DDL if invoked outside our private-cluster runner.
  expect(process.env.NODE_ENV).not.toBe("production");
  expect(socket).toMatch(/^\/tmp\/cnd-load\.[A-Za-z0-9]+$/);
  expect(url.searchParams.get("host")).toBe(socket);
  expect(url.pathname).toBe("/market_load");
  expect((await stat(`${socket}/db/PG_VERSION`)).isFile()).toBe(true);
  const app = express();
  app.use(express.json(), router, dishesRouter);
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>(r => server.once("listening", r));
  const address = server.address();
  if (!address || typeof address === "string") throw Error("Missing benchmark port");
  const base = `http://127.0.0.1:${address.port}`;
  const phases: unknown[] = [];
  const duration = Number(process.env.LOAD_SECONDS ?? 60);
  expect(duration).toBeGreaterThanOrEqual(10);
  expect(duration).toBeLessThanOrEqual(120);
  const metadata = {
    at: new Date().toISOString(), node: process.version, cpu: cpus()[0]?.model,
    visibleCpus: cpus().length, visibleMemoryBytes: totalmem(),
    cgroupCpuMax: await readFile("/sys/fs/cgroup/cpu.max", "utf8").catch(() => "unavailable"),
    cgroupMemoryMax: await readFile("/sys/fs/cgroup/memory.max", "utf8").catch(() => "unavailable"),
    postgres: (await db.execute(sql`select version()`)).rows[0].version,
    poolMax: pool.options.max, durationSeconds: duration,
    fixture: { chefs: 100, dishes: 1000, customers: 2000, orders: 100000, reviews: 10000, support: 10000, favorites: 20000 },
  };
  let sequence = 0;
  async function phase(distribution: string, label: string, rate: number, seconds: number, burst = false) {
    const samples: Record<Kind, Sample[]> = { browse: [], history: [], analytics: [], write: [] };
    const pending = new Set<Promise<void>>();
    const poolSamples: { busy: number; waiting: number }[] = [];
    const lag = monitorEventLoopDelay({ resolution: 20 }); lag.enable();
    const cpuStart = process.cpuUsage();
    const start = performance.now();
    let offered = 0, dropped = 0, maxInFlight = 0, writes = 0;
    const dispatchLag: number[] = [];
    const timer = setInterval(() => poolSamples.push({
      busy: pool.totalCount - pool.idleCount, waiting: pool.waitingCount,
    }), 20);
    async function request(n: number) {
      const bucket = n % 20;
      const kind: Kind = burst ? (bucket < 16 ? "write" : "history")
        : bucket < 8 ? "browse" : bucket < 16 ? "history" : bucket < 19 ? "analytics" : "write";
      // Deterministic independent tenant cycling (avoid modulo correlations with the mix).
      const cycle = Math.floor(n / 20);
      const hot = distribution === "concentrated";
      const customer = hot && cycle % 10 < 8 ? (cycle * 17) % 400 : (cycle * 17) % 2000;
      const chef = hot && cycle % 2 === 0 ? cycle % 5 : (cycle * 13) % 100;
      let actor = `customer-${customer}`, body: unknown;
      let path = `/market/kitchens?ids=${Array.from({ length: 20 }, (_, i) => 1 + (chef + i) % 100).join(",")}`;
      if (kind === "browse" && bucket < 4) path = cycle % 2 ? "/dishes?cuisine=Indian" : "/dishes";
      if (kind === "history") {
        const routes = ["test-orders", "support", "reviews", "favorites"];
        path = `/market/${routes[cycle % 4]}?limit=25`;
        if (cycle % 3 === 0 && cycle % 4 === 0) { actor = `chef-${chef}`; path += "&role=chef"; }
        if (cycle % 2) path += "&cursor=50000";
      }
      if (kind === "analytics") { actor = `chef-${chef}`; path = "/market/test-analytics?from=2026-01-01&to=2026-03-31"; }
      if (kind === "write") {
        actor = burst ? `burst-${writes++ % 4}` : `customer-${writes++ % 2000}`;
        path = "/market/support";
        body = { subject: "Synthetic load case", message: "Synthetic benchmark only", orderId: null };
      }
      const at = performance.now();
      let status = 0, valid = false;
      try {
        const response = await fetch(base + path, {
          method: body ? "POST" : "GET", headers: { "Content-Type": "application/json", "x-load-user": actor },
          ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(10000),
        });
        status = response.status;
        const data = await response.json() as {
          length?: number; items?: unknown[]; days?: unknown[]; top?: unknown[]; id?: number; error?: string;
        };
        valid = status === 429
          ? Number(response.headers.get("Retry-After")) > 0 && typeof data.error === "string"
          : kind === "browse" ? Array.isArray(data) && data.length === (bucket < 4 ? (cycle % 2 ? 500 : 1000) : 20)
          : kind === "history" ? Array.isArray(data.items) && data.items.length <= 25
          : kind === "analytics" ? Array.isArray(data.days) && data.days.length > 0 && data.days.length <= 90 && Array.isArray(data.top) && data.top.length <= 5
          : Number.isInteger(data.id);
      } catch { /* Network/timeouts/invalid JSON are counted, never retried silently. */ }
      samples[kind].push({ ms: performance.now() - at, status, valid });
    }
    // Open arrival model: maintain offered rate rather than slowing arrivals on responses.
    // Bound outstanding work and count dropped arrivals as an overload failure.
    while (offered < rate * seconds) {
      const due = start + offered * 1000 / rate;
      const delay = due - performance.now();
      if (delay > 0) await new Promise(r => setTimeout(r, delay));
      dispatchLag.push(Math.max(0, performance.now() - due));
      offered++;
      if (pending.size >= 200) { dropped++; continue; }
      const work = request(sequence++).finally(() => pending.delete(work));
      pending.add(work); maxInFlight = Math.max(maxInFlight, pending.size);
    }
    await Promise.all(pending);
    clearInterval(timer); lag.disable();
    const elapsed = (performance.now() - start) / 1000;
    const all = Object.values(samples).flat();
    const cpu = process.cpuUsage(cpuStart);
    const result = {
      distribution, label, offeredRps: rate, seconds, elapsedSeconds: elapsed, offered, dropped, maxInFlight,
      completedRps: all.length / elapsed, ...summarize(all),
      byRoute: Object.fromEntries(Object.entries(samples).map(([kind, s]) => [kind, summarize(s)])),
      pool: { samples: poolSamples.length, busyP95: percentile(poolSamples.map(s => s.busy), .95),
        waitingP95: percentile(poolSamples.map(s => s.waiting), .95),
        waitingMax: Math.max(0, ...poolSamples.map(s => s.waiting)),
        saturatedFraction: poolSamples.filter(s => s.busy >= pool.options.max!).length / poolSamples.length },
      dispatchLagP95Ms: percentile(dispatchLag, .95), eventLoopP95Ms: lag.percentile(95) / 1e6,
      appAndGeneratorCpuSeconds: (cpu.user + cpu.system) / 1e6,
    };
    phases.push(result);
    process.stdout.write(JSON.stringify(result) + "\n");
    return result;
  }
  try {
    for (const distribution of ["uniform", "concentrated"] as const) {
      await seed(distribution);
      await phase(distribution, "warmup", 20, 10);
      for (const rate of [30, 100, 300]) await phase(distribution, "sustained", rate, duration);
      await phase(distribution, "hot-actor-write-burst", 100, 15, true);
    }
  } finally {
    await mkdir(process.env.MARKET_LOAD_OUTPUT!, { recursive: true });
    await writeFile(`${process.env.MARKET_LOAD_OUTPUT}/results.json`, JSON.stringify({ metadata, phases }, null, 2));
    server.closeAllConnections();
    await new Promise<void>(r => server.close(() => r()));
    await pool.end();
  }
  expect(phases).toHaveLength(10);
});

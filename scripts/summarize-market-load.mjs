import { readFile, writeFile } from "node:fs/promises";

const input = process.argv[2] ?? "generated-artifacts/market-load/results.json";
const output = process.argv[3] ?? "generated-artifacts/market-load/summary.md";
const { metadata, phases } = JSON.parse(await readFile(input, "utf8"));
if (phases.length !== 10 || phases.filter(p => p.label === "sustained").length !== 6) {
  throw Error("Incomplete benchmark: require all ten phases, including six sustained stages.");
}
const pct = n => `${(100 * n).toFixed(2)}%`;
const f = n => n == null ? "—" : n.toFixed(2);
const limits = { browse: 500, history: 250, analytics: 1000, write: 500 };
const failures = p => {
  const reasons = [];
  if (p.seconds < 60) reasons.push("smoke duration");
  if (p.errorRate >= .01) reasons.push("errors");
  if (p.quotaRate >= .01) reasons.push("normal quota");
  if (p.dropped) reasons.push("dropped arrivals");
  if (p.dispatchLagP95Ms >= 100) reasons.push("generator lag");
  if (p.pool.saturatedFraction >= .1) reasons.push("pool saturation");
  for (const [kind, limit] of Object.entries(limits)) {
    const value = p.byRoute[kind].successP95Ms;
    if (value == null || value > limit) reasons.push(`${kind} latency`);
  }
  return reasons;
};
const sustained = phases.filter(p => p.label === "sustained");
const passingRates = [...new Set(sustained.map(p => p.offeredRps))]
  .filter(rate => {
    const rows = sustained.filter(p => p.offeredRps === rate);
    return rows.length === 2 && rows.every(p => failures(p).length === 0);
  }).sort((a, b) => a - b);
const lines = [
  "# Marketplace load measurements",
  "",
  `Run started: ${metadata.at}. Node ${metadata.node}. PostgreSQL: ${metadata.postgres}.`,
  `CPU: ${metadata.cpu}; cgroup CPU: ${metadata.cgroupCpuMax.trim()}; cgroup memory bytes: ${metadata.cgroupMemoryMax.trim()}. Pool maximum: ${metadata.poolMax}.`,
  "",
  "This is isolated local route-load evidence, not production or million-user capacity.",
  `Passing rates across both distributions: ${passingRates.join(", ") || "none"} requests/sec.`,
  `Conservative tested operating point: ${passingRates[0] ?? "none"} requests/sec.`,
  "",
  "| Distribution | Offered rps | Completed rps | p50 ms | p95 ms | Errors | Quotas | Dropped | Gate |",
  "|---|---:|---:|---:|---:|---:|---:|---:|---|",
  ...sustained.map(p => `| ${p.distribution} | ${p.offeredRps} | ${f(p.completedRps)} | ${p.p50Ms} | ${p.p95Ms} | ${pct(p.errorRate)} | ${pct(p.quotaRate)} | ${p.dropped} | ${failures(p).join(", ") || "pass"} |`),
  "",
  "## Latency by request family (p50 / successful p95, milliseconds)",
  "",
  "| Distribution | Offered rps | Browse | History | Analytics | Support write |",
  "|---|---:|---:|---:|---:|---:|",
  ...sustained.map(p => `| ${p.distribution} | ${p.offeredRps} | ${Object.keys(limits).map(k => `${p.byRoute[k].p50Ms} / ${p.byRoute[k].successP95Ms}`).join(" | ")} |`),
  "",
  "## Saturation and generator health",
  "",
  "| Distribution | Offered rps | Busy p95 / 10 | Waiters p95 / max | Fully busy samples | Dispatch lag p95 ms | Event loop p95 ms | Max in flight |",
  "|---|---:|---:|---:|---:|---:|---:|---:|",
  ...sustained.map(p => `| ${p.distribution} | ${p.offeredRps} | ${p.pool.busyP95} | ${p.pool.waitingP95} / ${p.pool.waitingMax} | ${pct(p.pool.saturatedFraction)} | ${p.dispatchLagP95Ms} | ${f(p.eventLoopP95Ms)} | ${p.maxInFlight} |`),
  "",
  "## Intentional hot-actor support bursts",
  "",
  "| Distribution | Writes | Successes | Valid 429s | Errors | Write p50 / p95 ms | Success p95 ms | Quota p95 ms |",
  "|---|---:|---:|---:|---:|---:|---:|---:|",
  ...phases.filter(p => p.label === "hot-actor-write-burst").map(p => {
    const w = p.byRoute.write;
    return `| ${p.distribution} | ${w.requests} | ${w.successes} | ${w.quota} (${pct(w.quotaRate)}) | ${w.errors} | ${w.p50Ms} / ${w.p95Ms} | ${w.successP95Ms} | ${w.quotaP95Ms} |`;
  }),
  "",
  "Warmups are excluded from these tables but retained in results.json. See docs/marketplace-traffic-validation.md for the workload, thresholds, safety boundaries and limitations.",
  "",
];
await writeFile(output, lines.join("\n"));
process.stdout.write(`Wrote ${output}\n`);

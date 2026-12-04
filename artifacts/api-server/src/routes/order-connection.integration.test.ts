import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import express from "express";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Server } from "node:http";
import { eq } from "drizzle-orm";

const fixture = vi.hoisted(() => ({ schema: `order_connection_${Date.now()}_${Math.random().toString(36).slice(2, 10)}` }));
vi.mock("@workspace/db", async (importOriginal) => {
  const original = await importOriginal<typeof import("@workspace/db")>();
  const schema = await import("@workspace/db/schema");
  const { drizzle } = await import("drizzle-orm/node-postgres");
  const Pool = original.pool.constructor as new (options: { connectionString?: string; max: number; options: string }) => typeof original.pool;
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 8, options: `-c search_path=${fixture.schema}` });
  return { ...schema, pool, db: drizzle(pool, { schema }) };
});
// Header identity is injected ONLY in this isolated Vitest server.
vi.mock("@clerk/express", () => ({ getAuth: (req: express.Request) => ({ userId: req.headers["x-test-user"] ?? null }) }));
vi.mock("../middleware/admin-auth", () => ({ requireAdminAuth: (_req: express.Request, res: express.Response) => { res.sendStatus(403); } }));
import { db, pool, chefsTable, dishesTable, kitchenSettings, testOrders, orderEventHeads, orderEvents } from "@workspace/db";
import { DEFAULT_KITCHEN, slotTimes } from "../lib/test-marketplace";
import router from "./marketplace";

describe.skipIf(process.env.RUN_ORDER_CONNECTION_TESTS !== "1" || !process.env.DATABASE_URL)("shared chef/consumer orders in an isolated PostgreSQL schema", () => {
  let server: Server, base: string, chefId: number, dishId: number, created = false;
  const owner = "connection-chef", customer = "connection-customer", stranger = "connection-stranger";
  const request = (path: string, user = customer, method = "GET", body?: unknown, signal?: AbortSignal) => fetch(base + path, {
    method, signal, headers: { "Content-Type": "application/json", ...(user ? { "x-test-user": user } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const events = async (role: "chef" | "customer", user: string, cursor?: number, waitMs = 0) => {
    const response = await request(`/market/order-events?role=${role}&waitMs=${waitMs}${cursor === undefined ? "" : `&cursor=${cursor}`}`, user);
    expect(response.status).toBe(200); return response.json();
  };
  const payload = () => ({
    requestKey: crypto.randomUUID(), chefId, items: [{ dishId, quantity: 1, expectedPrice: 125 }],
    scheduledAt: slotTimes(DEFAULT_KITCHEN)[0], name: "Test Neighbour", phone: "9876543210",
    instructions: "Test only", lat: 19.076, lng: 72.8777,
  });
  beforeAll(async () => {
    await pool.query(`CREATE SCHEMA "${fixture.schema}"`); created = true;
    const root = fileURLToPath(new URL("../../../../", import.meta.url));
    const ddl = execFileSync("pnpm", ["--filter", "@workspace/db", "exec", "drizzle-kit", "export", "--dialect", "postgresql", "--schema", "src/schema/index.ts", "--sql"], { cwd: root, encoding: "utf8", maxBuffer: 2_000_000 });
    await pool.query(ddl.replaceAll('"public".', `"${fixture.schema}".`));
    const [chef] = await db.insert(chefsTable).values({
      clerkUserId: owner, status: "approved", name: "Connection chef", kitchenName: "Connection kitchen",
      lat: 19.076, lng: 72.8777, approxLat: 19.076, approxLng: 72.8777,
    }).returning();
    chefId = chef.id;
    await db.insert(chefsTable).values({ clerkUserId: "connection-other-chef", status: "approved", name: "Other chef" });
    const [dish] = await db.insert(dishesTable).values({
      chefId, name: "Test thali", price: 125, currency: "INR", quantityAvailable: 20, quantityTotal: 20, published: true,
    }).returning(); dishId = dish.id;
    await db.insert(kitchenSettings).values({ chefId, data: DEFAULT_KITCHEN });
    const app = express(); app.use(express.json(), router);
    server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address(); if (!address || typeof address === "string") throw Error("No test listener");
    base = `http://127.0.0.1:${address.port}`;
  }, 60000);
  afterAll(async () => {
    if (server) { server.closeAllConnections(); await new Promise<void>((resolve) => server.close(() => resolve())); }
    if (created) await pool.query(`DROP SCHEMA "${fixture.schema}" CASCADE`);
    await pool.end();
  });
  it("requires verified identity and approved server-owned chef access", async () => {
    expect((await request("/market/chef/connection", "")).status).toBe(401);
    expect((await request("/market/chef/connection", stranger)).status).toBe(403);
    const chef = await (await request("/market/chef/connection", owner)).json();
    expect(chef).toMatchObject({ id: chefId, protocol: 1, isTest: true });
    expect((await request("/market/chef/orders?role=customer", stranger)).status).toBe(403);
    expect((await request("/market/order-events?role=chef&waitMs=0", stranger)).status).toBe(403);
    expect((await request("/market/order-events?role=all", owner)).status).toBe(400);
    expect((await request("/market/order-events?role=customer&cursor=-1", owner)).status).toBe(400);
  });
  it("delivers committed consumer requests to the chef without manual refresh or duplicate placement", async () => {
    const head = await events("chef", owner);
    const pending = events("chef", owner, head.cursor, 5000);
    await new Promise((resolve) => setTimeout(resolve, 80));
    const input = payload(), started = performance.now();
    const [a, b] = await Promise.all([request("/market/test-orders", customer, "POST", input), request("/market/test-orders", customer, "POST", input)]);
    expect(a.status).toBe(200); expect(b.status).toBe(200);
    const first = await a.json(); expect((await b.json()).id).toBe(first.id);
    const delivered = await pending;
    const latencyMs = Math.round(performance.now() - started);
    expect(delivered.events).toHaveLength(1);
    expect(delivered.events[0]).toMatchObject({ kind: "order.changed", orderId: first.id });
    expect(latencyMs).toBeLessThan(3000);
    console.info(JSON.stringify({ scenario: "consumer-request-to-chef-event", latencyMs, simultaneousPlacements: 2 }));
    if (process.env.ORDER_CONNECTION_REPORT) writeFileSync(process.env.ORDER_CONNECTION_REPORT, JSON.stringify({
      scenario: "consumer-request-to-chef-event", latencyMs, simultaneousPlacements: 2,
      environment: "isolated development schema; not a production load benchmark",
    }, null, 2));
    const list = await (await request("/market/chef/orders", owner)).json();
    expect(list.items.map((item: { id: number }) => item.id)).toContain(first.id);
    expect((await events("customer", stranger, 0)).events).toEqual([]);
    const alien = await (await request(`/market/chef/orders?chefId=${chefId}`, "connection-other-chef")).json();
    expect(alien.items).toEqual([]);
    expect((await request(`/market/test-orders/${first.id}/accept`, "connection-other-chef", "POST")).status).toBe(404);
  });
  it("accepts once under overlapping requests and updates the consumer to preparing", async () => {
    const placed = await (await request("/market/test-orders", customer, "POST", payload())).json();
    const head = await events("customer", customer);
    const pending = events("customer", customer, head.cursor, 5000);
    const attempts = await Promise.all([request(`/market/test-orders/${placed.id}/accept`, owner, "POST"), request(`/market/test-orders/${placed.id}/accept`, owner, "POST")]);
    expect(attempts.map((response) => response.status)).toEqual([200, 200]);
    const result = await attempts[0].json();
    expect(result.status).toBe("accepted");
    expect(result.events.filter((event: { status: string }) => event.status === "accepted")).toHaveLength(1);
    expect(result.events.at(-1).note).toBe("Your order is getting prepared.");
    const delivered = await pending; expect(delivered.events).toHaveLength(1);
    expect((await events("customer", customer, delivered.cursor)).events).toEqual([]);
    expect((await request(`/market/test-orders/${placed.id}/accept`, stranger, "POST")).status).toBe(403);
    const current = await (await request(`/market/test-orders/${placed.id}`, customer)).json();
    expect(current.status).toBe("accepted"); expect(current.isTest).toBe(true);
  });
  it("replays missed events after reconnect and resets impossible cursors", async () => {
    const head = await events("chef", owner);
    const placed = await (await request("/market/test-orders", customer, "POST", payload())).json();
    const replay = await events("chef", owner, head.cursor);
    expect(replay.events[0].orderId).toBe(placed.id);
    const reset = await events("chef", owner, Number.MAX_SAFE_INTEGER);
    expect(reset.reset).toBe(true);
  });
  it("saves either or both delivery choices across sessions, preserving hours and rejecting stale writes", async () => {
    const before = (await db.select().from(kitchenSettings).where(eq(kitchenSettings.chefId, chefId)))[0];
    const save = (types: string[], expectedRevision: number, user = owner) => request("/market/chef/delivery", user, "PUT", { types, expectedRevision });
    expect((await save([], 0)).status).toBe(400);
    expect((await save(["pickup"], 0)).status).toBe(400);
    expect((await save(["handout"], 0, stranger)).status).toBe(403);
    expect((await save(["handout"], 0)).status).toBe(200);
    expect((await save(["handout"], 0)).status).toBe(200);
    expect((await save(["partner_pickup"], 0)).status).toBe(409);
    expect((await save(["handout", "partner_pickup"], 1)).status).toBe(200);
    expect(await (await request("/market/chef/delivery", owner)).json()).toEqual({ types: ["handout", "partner_pickup"], revision: 2 });
    expect((await db.select().from(kitchenSettings).where(eq(kitchenSettings.chefId, chefId)))[0]).toEqual(before);
  });
  it("never exposes rolled-back events and preserves cursor ordering for the same recipient", async () => {
    const actor = "customer:rollback-fixture";
    const { appendOrderEvent } = await import("../lib/order-events");
    await expect(db.transaction(async (tx) => {
      await appendOrderEvent(tx, [actor], "order.changed", 1);
      throw Error("rollback");
    })).rejects.toThrow("rollback");
    expect(await db.select().from(orderEvents).where(eq(orderEvents.actor, actor))).toEqual([]);
    await Promise.all([1, 2].map((orderId) => db.transaction(async (tx) => {
      await appendOrderEvent(tx, [actor], "order.changed", orderId);
    })));
    const [head] = await db.select().from(orderEventHeads).where(eq(orderEventHeads.actor, actor));
    expect(head.seq).toBe(2);
  });
  it("does not overwrite a cancelled order when acceptance races cancellation", async () => {
    const placed = await (await request("/market/test-orders", customer, "POST", payload())).json();
    const replies = await Promise.all([
      request(`/market/test-orders/${placed.id}/accept`, owner, "POST"),
      request(`/market/test-orders/${placed.id}`, customer, "PATCH", { status: "cancelled", reason: "Test race cancellation", prepMinutes: placed.prepMinutes }),
    ]);
    expect(replies.every((response) => [200, 409].includes(response.status))).toBe(true);
    const saved = await (await request(`/market/test-orders/${placed.id}`, customer)).json();
    expect(saved.status).toBe("cancelled");
    expect(saved.events.filter((event: { status: string }) => event.status === "accepted").length).toBeLessThanOrEqual(1);
  });
  it("refuses subscriptions after approval is revoked", async () => {
    await db.update(chefsTable).set({ status: "pending" }).where(eq(chefsTable.id, chefId));
    expect((await request("/market/order-events?role=chef&waitMs=0", owner)).status).toBe(403);
    expect((await request("/market/chef/orders", owner)).status).toBe(403);
    await db.update(chefsTable).set({ status: "approved" }).where(eq(chefsTable.id, chefId));
  });
  it("bounds replay batches and resets clients that miss retained history", async () => {
    const actor = "customer:connection-batch";
    await db.insert(orderEventHeads).values({ actor, seq: 125 });
    await db.insert(orderEvents).values(Array.from({ length: 125 }, (_, index) => ({ actor, seq: index + 1, kind: "order.changed", orderId: 1 })));
    const first = await events("customer", "connection-batch", 0);
    expect(first.events).toHaveLength(100); expect(first.hasMore).toBe(true); expect(first.cursor).toBe(100);
    const rest = await events("customer", "connection-batch", first.cursor);
    expect(rest.events).toHaveLength(25); expect(rest.hasMore).toBe(false);
    const retained = "customer:connection-retention";
    await db.insert(orderEventHeads).values({ actor: retained, seq: 2999 });
    await db.insert(orderEvents).values([1, 1001, 2999].map((seq) => ({ actor: retained, seq, kind: "order.changed", orderId: 1 })));
    const { appendOrderEvent } = await import("../lib/order-events");
    await db.transaction((tx) => appendOrderEvent(tx, [retained], "order.changed", 1));
    expect((await db.select().from(orderEvents).where(eq(orderEvents.actor, retained))).some((event) => event.seq === 1)).toBe(false);
    const reset = await events("customer", "connection-retention", 0);
    expect(reset).toMatchObject({ reset: true, cursor: 3000, events: [] });
  });
  it("bounds open subscriptions and releases their slots after disconnect", async () => {
    const head = await events("chef", owner), abort = new AbortController();
    const pending = Array.from({ length: 4 }, () => request(`/market/order-events?role=chef&cursor=${head.cursor}&waitMs=5000`, owner, "GET", undefined, abort.signal).catch(() => null));
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect((await request(`/market/order-events?role=chef&cursor=${head.cursor}&waitMs=0`, owner)).status).toBe(429);
    abort.abort(); await Promise.all(pending);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect((await request(`/market/order-events?role=chef&waitMs=0`, owner)).status).toBe(200);
  });
});

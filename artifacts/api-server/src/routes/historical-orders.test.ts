import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import type { Server } from "node:http";

const state = vi.hoisted(() => ({
  userId: null as string | null,
  order: { id: 42, clerkUserId: "owner", currency: "USD", total: 25 },
  where: vi.fn(),
}));
vi.mock("@clerk/express", () => ({ getAuth: () => ({ userId: state.userId }) }));
vi.mock("@workspace/db", async (original) => ({
  ...await original<typeof import("@workspace/db")>(),
  db: { select: () => ({ from: () => ({ where: state.where }) }) },
}));
vi.mock("../lib/data", () => ({ assembleOrders: async (rows: unknown) => rows }));
vi.mock("../lib/order-tokens", () => ({
  verifyOrderToken: (_id: number, token: string) => token === "receipt-token",
  computeOrderToken: vi.fn(),
}));
vi.mock("@workspace/api-zod", async (original) => ({
  ...await original<typeof import("@workspace/api-zod")>(),
  GetOrderResponse: { parse: (value: unknown) => value },
}));
import router from "./orders";
let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json(), router);
  await new Promise<void>(resolve => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
afterAll(() => new Promise<void>(resolve => server.close(() => resolve())));
beforeEach(() => {
  state.userId = null;
  state.where.mockReset().mockResolvedValue([state.order]);
});
describe("read-only historical purchases", () => {
  it("requires sign-in before querying account history", async () => {
    expect((await fetch(`${base}/orders`)).status).toBe(401);
    expect(state.where).not.toHaveBeenCalled();
  });
  it("allows the owning Clerk account without a receipt token", async () => {
    state.userId = "owner";
    const response = await fetch(`${base}/orders/42`);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ currency: "USD", total: 25 });
  });
  it("rejects another signed-in account, even with the saved receipt", async () => {
    state.userId = "different-account";
    expect((await fetch(`${base}/orders/42`, { headers: { Authorization: "Bearer receipt-token" } })).status).toBe(401);
  });
  it("preserves guest device receipt access with a valid token only", async () => {
    expect((await fetch(`${base}/orders/42`)).status).toBe(401);
    expect((await fetch(`${base}/orders/42`, { headers: { Authorization: "Bearer receipt-token" } })).status).toBe(200);
  });
  it("does not re-enable new paid orders", async () => {
    expect((await fetch(`${base}/orders`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })).status).toBe(503);
  });
});

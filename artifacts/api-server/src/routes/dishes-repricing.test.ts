import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import type { Server } from "node:http";

const state = vi.hoisted(() => ({
  existing: { id: 7, chefId: 1, price: 10, currency: "USD", published: true },
  updates: [] as Record<string, unknown>[],
  conflict: false,
  stripe: vi.fn(),
}));
vi.mock("../lib/stripeClient", () => ({ getUncachableStripeClient: state.stripe }));
vi.mock("../middleware/chef-auth", () => ({
  requireChefAuth: (req: any, res: any, next: any) => {
    if (!req.headers["x-test-chef"]) return res.status(401).json({ error: "Unauthorized" });
    req.authenticatedChefId = Number(req.headers["x-test-chef"]);
    next();
  },
}));
vi.mock("@workspace/db", async (importOriginal) => {
  const original = await importOriginal<typeof import("@workspace/db")>();
  return { ...original, db: {
    select: () => ({ from: (table: unknown) => ({ where: async () =>
      table === original.dishesTable ? [state.existing] : [{ id: 1 }] }) }),
    update: (table: unknown) => {
      expect(table).toBe(original.dishesTable);
      return { set: (changes: Record<string, unknown>) => ({ where: () => ({
        returning: async () => {
          if (state.conflict) return [];
          state.updates.push(changes);
          Object.assign(state.existing, changes);
          return [state.existing];
        },
      }) }) };
    },
  } };
});
vi.mock("../lib/marketplace", async (importOriginal) => ({
  ...await importOriginal<typeof import("../lib/marketplace")>(),
  toDishResponse: (dish: unknown) => dish,
}));
vi.mock("@workspace/api-zod", async (importOriginal) => {
  const original = await importOriginal<typeof import("@workspace/api-zod")>();
  return { ...original, UpdateDishResponse: { parse: (value: unknown) => value } };
});
import router from "./dishes";
import ordersRouter from "./orders";

let server: Server;
let url: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json(), router);
  app.use(ordersRouter);
  await new Promise<void>((resolve) => { server = app.listen(0, resolve); });
  url = `http://127.0.0.1:${(server.address() as { port: number }).port}/dishes/7`;
});
afterAll(() => new Promise<void>(resolve => server.close(() => resolve())));
beforeEach(() => {
  state.existing = { id: 7, chefId: 1, price: 10, currency: "USD", published: true };
  state.updates = [];
  state.conflict = false;
  state.stripe.mockClear();
});
const review = { confirmed: true, originalPrice: 10, originalCurrency: "USD" };
const patch = (body: unknown, chef = "1") => fetch(url, {
  method: "PATCH", headers: { "Content-Type": "application/json", ...(chef ? { "x-test-chef": chef } : {}) },
  body: JSON.stringify(body),
});

describe("authenticated legacy menu repricing", () => {
  it("accepts native ordinary edits without converting the legacy price", async () => {
    const { dishPricing } = await import("../../../cooknextdoor-mobile/lib/dishPricing");
    const pricing = dishPricing({ price: 10, currency: "USD" }, "957.80", false, false);
    expect(pricing).toEqual({ price: 10, currency: "USD" });
    expect((await patch({ ...pricing, name: "Updated native dish" })).status).toBe(200);
    expect(state.existing).toMatchObject({ price: 10, currency: "USD", name: "Updated native dish" });
  });
  it("requires explicit native repricing confirmation and sends the reviewed snapshot", async () => {
    const { dishPricing } = await import("../../../cooknextdoor-mobile/lib/dishPricing");
    const original = { price: 10, currency: "USD" as const };
    expect(() => dishPricing(original, "850.50", true, false)).toThrow(/confirm/);
    expect(() => dishPricing(original, "", true, true)).toThrow(/price/);
    expect(() => dishPricing(original, "1.234", true, true)).toThrow(/price/);
    const pricing = dishPricing(original, "850.50", true, true);
    expect(pricing).toEqual({ price: 850.50, currency: "INR", repriceReview: review });
    expect((await patch(pricing)).status).toBe(200);
    expect(state.existing).toMatchObject({ price: 850.50, currency: "INR" });
  });
  it("requires authentication and ownership", async () => {
    expect((await patch({ price: 900, currency: "INR", repriceReview: review }, "")).status).toBe(401);
    expect((await patch({ price: 900, currency: "INR", repriceReview: review }, "2")).status).toBe(403);
    expect(state.updates).toEqual([]);
  });
  it.each([
    { currency: "INR" },
    { currency: "INR", price: 900 },
    { currency: "INR", price: 900, repriceReview: { ...review, confirmed: false } },
    { currency: "INR", price: -1, repriceReview: review },
    { currency: "INR", price: 1.234, repriceReview: review },
    { currency: "INR", price: null, repriceReview: review },
  ])("rejects incomplete, unreviewed or invalid repricing: %j", async body => {
    expect((await patch(body)).status).toBe(400);
    expect(state.updates).toEqual([]);
  });
  it("saves the chef-selected amount and currency together, never writing order tables or review metadata", async () => {
    expect((await patch({ currency: "INR", price: 850.50, repriceReview: review })).status).toBe(200);
    expect(state.updates).toEqual([{ currency: "INR", price: 850.50 }]);
  });
  it("preserves legacy price and currency for ordinary edits", async () => {
    expect((await patch({ published: false })).status).toBe(200);
    expect(state.existing).toMatchObject({ price: 10, currency: "USD", published: false });
  });
  it("allows existing same-currency price edits", async () => {
    expect((await patch({ price: 12, currency: "USD" })).status).toBe(200);
    expect(state.existing).toMatchObject({ price: 12, currency: "USD" });
  });
  it("rejects stale reviews and concurrent changes", async () => {
    expect((await patch({ currency: "INR", price: 850, repriceReview: { ...review, originalPrice: 9 } })).status).toBe(409);
    state.conflict = true;
    expect((await patch({ currency: "INR", price: 850, repriceReview: review })).status).toBe(409);
    expect(state.updates).toEqual([]);
  });
  it("rejects replay after conversion", async () => {
    const body = { currency: "INR", price: 850, repriceReview: review };
    expect((await patch(body)).status).toBe(200);
    expect((await patch(body)).status).toBe(409);
  });
  it("blocks ordering a converted INR dish from any client before creating an order or a USD payment", async () => {
    expect((await patch({ currency: "INR", price: 957.80, repriceReview: review })).status).toBe(200);
    expect(state.existing).toMatchObject({ price: 957.80, currency: "INR" });
    const response = await fetch(url.replace("/dishes/7", "/orders"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chefId: 1, items: [{ dishId: 7, quantity: 1 }], fulfillment: "pickup" }),
    });
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ code: "INDIA_LAUNCH_PREVIEW" });
    expect(state.stripe).not.toHaveBeenCalled();
    // The mocked database has no insert/transaction methods: reaching order creation fails this test.
    expect(state.updates).toEqual([{ currency: "INR", price: 957.80 }]);
  });
  it("blocks courier quotes for the INR preview as well", async () => {
    const response = await fetch(url.replace("/dishes/7", "/delivery/quote"), {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chefId: 1, dropoffAddress: "Mumbai" }),
    });
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ code: "INDIA_LAUNCH_PREVIEW" });
    expect(state.stripe).not.toHaveBeenCalled();
  });
});

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import express from "express";
import type { Server } from "node:http";
import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { db, chefsTable, testOrders, marketReviews, type TestOrderData } from "@workspace/db";
// Public endpoint must work with no signed-in user at all.
vi.mock("@clerk/express", () => ({ getAuth: () => ({ userId: null }) }));
import router from "./marketplace";
import { publicReviewerName } from "./market-public-reviews";

describe.skipIf(!process.env.DATABASE_URL)("public reviews", () => {
  const user = `pubrev-${randomUUID()}`;
  let chefId = 0, otherChefId = 0, server: Server, base = "";
  const visibleIds: number[] = [];
  const DISH = 990_001, OTHER_DISH = 990_002;

  const order = (isTest: boolean, dishIds: number[], customerName = "Priya Sharma", status = "completed"): Promise<number> => {
    const data: TestOrderData = {
      chefName: "Pub", kitchenName: "Pub", customerName, phone: "+919876500000", scheduledAt: "2026-01-01T06:30:00.000Z",
      placedAt: "2026-01-01T06:00:00.000Z", items: dishIds.map(id => ({ dishId: id, name: `Dish ${id}`, image: "", quantity: 1, unitPrice: 100 })),
      instructions: "", subtotal: 100, platformFee: 0, total: 100, prepMinutes: 30, events: [], pickupArea: "Mumbai", pickupAddress: "",
      pickupLat: null, pickupLng: null, isTest,
    };
    return db.insert(testOrders).values({ userId: user, chefId, requestKey: randomUUID(), requestHash: "x", status, serviceDate: "2026-01-01", data })
      .returning({ id: testOrders.id }).then(r => r[0].id);
  };
  const review = async (orderId: number, extra: Partial<{ rating: number; comment: string; response: string; hidden: boolean; reportReason: string; customerName: string }> = {}, chef = chefId) => {
    const [r] = await db.insert(marketReviews).values({ orderId, userId: user, chefId: chef, data: {
      customerName: "Priya Sharma", rating: 5, comment: "Lovely food", response: "", hidden: false, reportReason: "",
      createdAt: new Date().toISOString(), audit: [{ author: "Customer", message: "secret audit", at: "2026-01-01" }], ...extra,
    } }).returning({ id: marketReviews.id });
    return r.id;
  };
  const get = async (q: string) => { const r = await fetch(`${base}/market/public-reviews?${q}`); return { status: r.status, body: await r.json() }; };

  beforeAll(async () => {
    [{ id: chefId }] = await db.insert(chefsTable).values({ name: "Public review kitchen", clerkUserId: `${user}-chef`, status: "approved" }).returning({ id: chefsTable.id });
    [{ id: otherChefId }] = await db.insert(chefsTable).values({ name: "Other kitchen", clerkUserId: `${user}-chef2`, status: "approved" }).returning({ id: chefsTable.id });
    // 5 visible real reviews (oldest first) on DISH.
    for (let i = 0; i < 5; i++) visibleIds.push(await review(await order(false, [DISH]), { comment: `Real review ${i}`, rating: (i % 5) + 1, response: i === 4 ? "Thank you!" : "" }));
    await review(await order(true, [DISH]), { comment: "TEST ORDER review" });
    await review(await order(false, [DISH]), { comment: "HIDDEN review", hidden: true });
    await review(await order(false, [DISH]), { comment: "REPORTED review", reportReason: "rude" });
    await review(await order(false, [DISH]), { comment: "   " });
    await review(await order(false, [OTHER_DISH]), { comment: "Other dish review" });
  }, 30_000);
  afterAll(async () => {
    server?.close();
    await db.delete(marketReviews).where(eq(marketReviews.userId, user));
    await db.delete(testOrders).where(eq(testOrders.userId, user));
    await db.delete(chefsTable).where(inArray(chefsTable.id, [chefId, otherChefId].filter(Boolean)));
  });
  beforeAll(async () => {
    const app = express(); app.use(express.json(), router);
    server = app.listen(0, "127.0.0.1");
    await new Promise<void>(r => server.once("listening", r));
    const a = server.address(); if (!a || typeof a === "string") throw Error("no port");
    base = `http://127.0.0.1:${a.port}`;
  });

  it("works without sign-in and returns only visible real reviews for the kitchen, newest first", async () => {
    const { status, body } = await get(`kitchenId=${chefId}`);
    expect(status).toBe(200);
    const comments = body.items.map((i: { comment: string }) => i.comment);
    expect(comments).toEqual(["Other dish review", "Real review 4", "Real review 3", "Real review 2", "Real review 1", "Real review 0"]);
    expect(body.nextCursor).toBeNull();
  });

  it("excludes test-order, hidden, pending-report and empty reviews", async () => {
    const all = JSON.stringify((await get(`kitchenId=${chefId}&limit=50`)).body);
    for (const bad of ["TEST ORDER", "HIDDEN", "REPORTED"]) expect(all).not.toContain(bad);
  });

  it("filters by dish using the order's items", async () => {
    const { body } = await get(`dishId=${DISH}`);
    expect(body.items.map((i: { id: number }) => i.id)).toEqual([...visibleIds].reverse());
    expect(body.items[0]).toMatchObject({ dishNames: [`Dish ${DISH}`], reply: "Thank you!", rating: 5 });
    expect(body.items[1].reply).toBeNull();
    expect((await get(`dishId=${OTHER_DISH}`)).body.items).toHaveLength(1);
  });

  it("paginates with a cursor without overlap or gaps", async () => {
    const p1 = (await get(`dishId=${DISH}&limit=2`)).body;
    expect(p1.items).toHaveLength(2);
    expect(p1.nextCursor).toBe(String(p1.items[1].id));
    const p2 = (await get(`dishId=${DISH}&limit=2&cursor=${p1.nextCursor}`)).body;
    const p3 = (await get(`dishId=${DISH}&limit=2&cursor=${p2.nextCursor}`)).body;
    expect(p3.nextCursor).toBeNull();
    expect([...p1.items, ...p2.items, ...p3.items].map((i: { id: number }) => i.id)).toEqual([...visibleIds].reverse());
  });

  it("never exposes contact details, full surnames, IDs or moderation fields", async () => {
    const { body } = await get(`kitchenId=${chefId}&limit=50`);
    for (const item of body.items) {
      expect(Object.keys(item).sort()).toEqual(["comment", "createdAt", "dishNames", "id", "rating", "reply", "reviewerName"]);
      expect(item.reviewerName).toBe("Priya S.");
    }
    const raw = JSON.stringify(body);
    for (const leak of ["Sharma", "9876500000", user, "secret audit", "orderId", "userId", "hidden", "reportReason"]) expect(raw).not.toContain(leak);
  });

  it("reduces reviewer names to first name + initial", () => {
    expect(publicReviewerName("Priya Sharma")).toBe("Priya S.");
    expect(publicReviewerName("  rahul  kumar  verma ")).toBe("rahul V.");
    expect(publicReviewerName("Asha")).toBe("Asha");
    expect(publicReviewerName("priya@example.com")).toBe("Customer");
    expect(publicReviewerName("9876543210")).toBe("Customer");
    expect(publicReviewerName("")).toBe("Customer");
  });

  it("rejects missing, double or invalid filters", async () => {
    expect((await get("")).status).toBe(400);
    expect((await get(`kitchenId=${chefId}&dishId=${DISH}`)).status).toBe(400);
    expect((await get("kitchenId=abc")).status).toBe(400);
    expect((await get(`kitchenId=${chefId}&limit=500`)).status).toBe(400);
    expect((await get(`kitchenId=${otherChefId}`)).body.items).toEqual([]);
  });
});

import { beforeAll, afterAll, describe, it, expect, vi } from "vitest";
import express from "express";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, marketProfiles, marketAddresses, communityPostsTable, supportCases, testOrders, chefsTable } from "@workspace/db";

const clerk = vi.hoisted(() => ({
  deleteUser: vi.fn(async (_id: string) => ({})),
  getUserList: vi.fn(async (_q: unknown) => ({ data: [{ id: "user_reviewer" }] })),
  createSignInToken: vi.fn(async (_q: unknown) => ({ token: "ticket_123" })),
}));
vi.mock("@clerk/express", () => ({
  getAuth: (req: { headers: Record<string, string> }) => ({ userId: req.headers["x-test-user"] || null }),
  clerkClient: { users: { deleteUser: clerk.deleteUser, getUserList: clerk.getUserList }, signInTokens: { createSignInToken: clerk.createSignInToken } },
}));
import routes from "./index";

const user = `app-review-test-${randomUUID()}`;
const other = `app-review-other-${randomUUID()}`;
let server: Server, base: string, postId: number, chefId: number;
const call = (path: string, method = "GET", data?: unknown, who = user) => fetch(`${base}${path}`, {
  method, headers: { "Content-Type": "application/json", ...(who ? { "x-test-user": who } : {}) },
  body: data === undefined ? undefined : JSON.stringify(data),
});

beforeAll(async () => {
  const app = express(); app.use(express.json()); app.use(routes);
  server = app.listen(0);
  await new Promise<void>(resolve => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const [post] = await db.insert(communityPostsTable).values({ clerkUserId: other, posterName: "Neighbour", title: "Extra dal" }).returning();
  postId = post.id;
});
afterAll(async () => {
  await db.delete(communityPostsTable).where(eq(communityPostsTable.clerkUserId, other));
  await db.delete(supportCases).where(eq(supportCases.userId, user));
  await db.delete(testOrders).where(eq(testOrders.userId, user));
  if (chefId) await db.delete(chefsTable).where(eq(chefsTable.id, chefId));
  server?.close();
});

describe("community report and block", () => {
  it("gives each post an opaque poster ID, not the account ID", async () => {
    const posts = await (await call("/community")).json() as { id: number; posterId: string }[];
    const mine = posts.find(p => p.id === postId)!;
    expect(mine.posterId).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(mine.posterId).not.toContain(other);
  });
  it("saves a report for review and needs sign-in", async () => {
    expect((await call(`/community/${postId}/report`, "POST", { reason: "Spam" }, "")).status).toBe(401);
    expect((await call(`/community/${postId}/report`, "POST", { reason: " " })).status).toBe(400);
    expect((await call(`/community/2000000000/report`, "POST", { reason: "Spam" })).status).toBe(404);
    expect((await call(`/community/${postId}/report`, "POST", { reason: "Spam or scam" })).status).toBe(201);
    const [c] = await db.select().from(supportCases).where(eq(supportCases.userId, user));
    expect(c.subject).toBe(`Community post #${postId} reported`);
  });
});

describe("delete account", () => {
  it("removes personal data, keeps orders without name or phone, and deletes the Clerk user", async () => {
    await db.insert(marketProfiles).values({ userId: user, name: "Asha", phone: "+919800000000" });
    await db.insert(marketAddresses).values({ userId: user, data: { label: "Home", address: "1 Test Road", lat: 19, lng: 72 } });
    await db.insert(communityPostsTable).values({ clerkUserId: user, posterName: "Asha", title: "Rice" });
    await db.insert(testOrders).values({ userId: user, chefId: 1, requestKey: randomUUID(), requestHash: "h", status: "placed", serviceDate: "2026-12-18",
      data: { chefName: "C", kitchenName: "K", customerName: "Asha", phone: "+919800000000", scheduledAt: "", placedAt: "", items: [], instructions: "", subtotal: 0, platformFee: 0, total: 0, prepMinutes: 0, events: [], pickupArea: "", pickupAddress: "", pickupLat: null, pickupLng: null, isTest: true } });
    expect((await call("/market/account", "DELETE", undefined, "")).status).toBe(401);
    const res = await call("/market/account", "DELETE");
    expect(res.status).toBe(200);
    expect(clerk.deleteUser).toHaveBeenCalledWith(user);
    expect(await db.select().from(marketProfiles).where(eq(marketProfiles.userId, user))).toHaveLength(0);
    expect(await db.select().from(marketAddresses).where(eq(marketAddresses.userId, user))).toHaveLength(0);
    expect(await db.select().from(communityPostsTable).where(eq(communityPostsTable.clerkUserId, user))).toHaveLength(0);
    expect(await db.select().from(supportCases).where(eq(supportCases.userId, user))).toHaveLength(0);
    const [order] = await db.select().from(testOrders).where(eq(testOrders.userId, user));
    expect(order.status).toBe("placed");
    expect(order.data.customerName).toBe("Deleted customer");
    expect(order.data.phone).toBe("");
  });
  it("sends chef accounts to support", async () => {
    const chefUser = `app-review-chef-${randomUUID()}`;
    const [chef] = await db.insert(chefsTable).values({ name: "Chef test", status: "approved", clerkUserId: chefUser }).returning();
    chefId = chef.id;
    expect((await call("/market/account", "DELETE", undefined, chefUser)).status).toBe(409);
  });
});

describe("App Review demo sign-in", () => {
  it("is off until configured", async () => {
    delete process.env.REVIEW_LOGIN_EMAIL; delete process.env.REVIEW_LOGIN_CODE;
    expect(await (await call("/review-login/check", "POST", { email: "x@y.z" })).json()).toEqual({ reviewer: false });
    expect((await call("/review-login", "POST", { email: "x@y.z", code: "123456" })).status).toBe(503);
  });
  it("issues a one-time ticket only for the configured email and code", async () => {
    process.env.REVIEW_LOGIN_EMAIL = "AppReview@Example.com"; process.env.REVIEW_LOGIN_CODE = "246810";
    expect(await (await call("/review-login/check", "POST", { email: " appreview@example.com " })).json()).toEqual({ reviewer: true });
    expect(await (await call("/review-login/check", "POST", { email: "someone@example.com" })).json()).toEqual({ reviewer: false });
    expect((await call("/review-login", "POST", { email: "appreview@example.com", code: "000000" })).status).toBe(401);
    expect((await call("/review-login", "POST", { email: "someone@example.com", code: "246810" })).status).toBe(401);
    const ok = await call("/review-login", "POST", { email: "appreview@example.com", code: "246810" });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ ticket: "ticket_123" });
    expect(clerk.createSignInToken).toHaveBeenCalledWith({ userId: "user_reviewer", expiresInSeconds: 300 });
    delete process.env.REVIEW_LOGIN_EMAIL; delete process.env.REVIEW_LOGIN_CODE;
  });
});

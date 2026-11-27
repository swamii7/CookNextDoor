import { beforeAll, afterAll, describe, it, expect, vi } from "vitest";
import express from "express";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { db, availabilityAlertsTable as alerts, chefsTable, dishesTable, notificationsTable } from "@workspace/db";

vi.mock("@clerk/express", () => ({
  getAuth: (req: { headers: Record<string, string> }) => ({ userId: req.headers["x-test-user"] || null }),
}));
import router from "../routes/availability-alerts";
import { deliverAvailabilityAlerts } from "./availability-alerts";

const user = `availability-test-${randomUUID()}`;
const other = `${user}-other`;
let server: Server, base: string, chefId: number, dishId: number, alertId: number;
const request = (path = "", method = "GET", data?: unknown, who = user) => fetch(`${base}/availability-alerts${path}`, {
  method, headers: { "Content-Type": "application/json", ...(who ? { "x-test-user": who } : {}) },
  body: data === undefined ? undefined : JSON.stringify(data),
});

beforeAll(async () => {
  const app = express(); app.use(express.json()); app.use(router);
  server = app.listen(0);
  await new Promise<void>(resolve => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const [chef] = await db.insert(chefsTable).values({ name: "Alert test kitchen", status: "approved", approxLat: 80, approxLng: -120 }).returning();
  chefId = chef.id;
  const [dish] = await db.insert(dishesTable).values({
    chefId, name: "Alert test dish", price: 10, currency: "INR", cuisine: "Indian", quantityAvailable: 0, published: false,
  }).returning();
  dishId = dish.id;
});

afterAll(async () => {
  await db.delete(notificationsTable).where(inArray(notificationsTable.recipientClerkUserId, [user, other]));
  await db.delete(alerts).where(inArray(alerts.clerkUserId, [user, other]));
  if (dishId) await db.delete(dishesTable).where(eq(dishesTable.id, dishId));
  if (chefId) await db.delete(chefsTable).where(eq(chefsTable.id, chefId));
  server?.close();
});

describe("nearby-chef alerts", () => {
  it("requires auth and validates location", async () => {
    expect((await request("", "POST", { area: "Area", lat: 80, lng: -120 }, "")).status).toBe(401);
    expect((await request("", "POST", { area: "Area", lat: 91, lng: -120 })).status).toBe(400);
    expect((await request("", "POST", { area: " ", lat: 80, lng: -120 })).status).toBe(400);
  });
  it("persists and deduplicates subscriptions without trusting a supplied user ID", async () => {
    const data = { area: "Test area", lat: 80, lng: -120, clerkUserId: other };
    const first = await request("", "POST", data);
    expect(first.status).toBe(200);
    alertId = (await first.json()).id;
    const second = await request("", "POST", data);
    expect((await second.json()).id).toBe(alertId);
    expect((await (await request()).json()).length).toBe(1);
    expect((await (await request("", "GET", undefined, other)).json()).length).toBe(0);
  });
  it("does not alert for drafts, sold-out dishes, unapproved or distant chefs", async () => {
    await deliverAvailabilityAlerts(user);
    await db.update(dishesTable).set({ published: true }).where(eq(dishesTable.id, dishId));
    await deliverAvailabilityAlerts(user);
    await db.update(dishesTable).set({ quantityAvailable: 2 }).where(eq(dishesTable.id, dishId));
    await db.update(chefsTable).set({ status: "pending" }).where(eq(chefsTable.id, chefId));
    await deliverAvailabilityAlerts(user);
    await db.update(chefsTable).set({ status: "approved", approxLat: 70 }).where(eq(chefsTable.id, chefId));
    await deliverAvailabilityAlerts(user);
    const messages = await db.select().from(notificationsTable).where(eq(notificationsTable.recipientClerkUserId, user));
    expect(messages.length).toBe(0);
  });
  it("delivers one notification and chef link even with overlapping sweeps", async () => {
    await db.update(chefsTable).set({ approxLat: 80 }).where(eq(chefsTable.id, chefId));
    await Promise.all([deliverAvailabilityAlerts(user), deliverAvailabilityAlerts(user)]);
    await deliverAvailabilityAlerts(user);
    const messages = await db.select().from(notificationsTable).where(eq(notificationsTable.recipientClerkUserId, user));
    expect(messages).toHaveLength(1);
    expect(messages[0].link).toBe(`/chef/${chefId}`);
    const [saved] = await db.select().from(alerts).where(eq(alerts.id, alertId));
    expect(saved.active).toBe(false);
    expect(saved.notifiedAt).not.toBeNull();
  });
  it("only the subscriber can cancel; cancelled alerts never send", async () => {
    await request("", "POST", { area: "Test area", lat: 80, lng: -120 });
    expect((await request(`/${alertId}`, "DELETE", undefined, other)).status).toBe(404);
    expect((await request(`/${alertId}`, "DELETE")).status).toBe(204);
    await deliverAvailabilityAlerts(user);
    expect(await db.select().from(alerts).where(and(eq(alerts.clerkUserId, user), eq(alerts.active, true)))).toHaveLength(0);
    expect(await db.select().from(notificationsTable).where(eq(notificationsTable.recipientClerkUserId, user))).toHaveLength(1);
  });
});

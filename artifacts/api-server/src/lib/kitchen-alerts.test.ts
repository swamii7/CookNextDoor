import { beforeAll, afterAll, describe, it, expect, vi } from "vitest";
import express from "express";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, chefsTable, kitchenSettings, kitchenAlertsTable as alerts, notificationsTable } from "@workspace/db";

vi.mock("@clerk/express", () => ({
  getAuth: (req: { headers: Record<string, string> }) => ({ userId: req.headers["x-test-user"] || null }),
}));
import router from "../routes/kitchen-alerts";
import { deliverKitchenAlerts } from "./availability-alerts";

const user = `kitchen-alert-test-${randomUUID()}`;
let server: Server, base: string, chefId: number;
const request = (path = "", method = "GET", data?: unknown, who = user) => fetch(`${base}/kitchen-alerts${path}`, {
  method, headers: { "Content-Type": "application/json", ...(who ? { "x-test-user": who } : {}) },
  body: data === undefined ? undefined : JSON.stringify(data),
});
const config = { paused: false, openDays: [] as number[], opensAt: "10:00", closesAt: "20:00", holidays: [], slotMinutes: 30, slotCapacity: 5, dailyLimit: 50 };

beforeAll(async () => {
  const app = express(); app.use(express.json()); app.use(router);
  server = app.listen(0);
  await new Promise<void>(resolve => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const [chef] = await db.insert(chefsTable).values({ name: "Kitchen alert test", status: "approved" }).returning();
  chefId = chef.id;
});

afterAll(async () => {
  await db.delete(notificationsTable).where(eq(notificationsTable.recipientClerkUserId, user));
  await db.delete(alerts).where(eq(alerts.clerkUserId, user));
  if (chefId) { await db.delete(kitchenSettings).where(eq(kitchenSettings.chefId, chefId)); await db.delete(chefsTable).where(eq(chefsTable.id, chefId)); }
  server?.close();
});

describe("kitchen-open alerts", () => {
  it("requires sign-in and a real kitchen", async () => {
    expect((await request("", "POST", { chefId }, "")).status).toBe(401);
    expect((await request("", "POST", { chefId: 0 })).status).toBe(400);
    expect((await request("", "POST", { chefId: 2_000_000_000 })).status).toBe(404);
  });
  it("saves one alert per kitchen and does not fire while the kitchen has no hours or is paused", async () => {
    const a = await (await request("", "POST", { chefId })).json();
    const b = await (await request("", "POST", { chefId })).json();
    expect(b.id).toBe(a.id);
    await deliverKitchenAlerts(user);
    await db.insert(kitchenSettings).values({ chefId, data: { ...config, openDays: [1, 2], paused: true } });
    await deliverKitchenAlerts(user);
    expect(await db.select().from(notificationsTable).where(eq(notificationsTable.recipientClerkUserId, user))).toHaveLength(0);
  });
  it("notifies once when the kitchen starts taking orders", async () => {
    await db.update(kitchenSettings).set({ data: { ...config, openDays: [1, 2] } }).where(eq(kitchenSettings.chefId, chefId));
    await Promise.all([deliverKitchenAlerts(user), deliverKitchenAlerts(user)]);
    await deliverKitchenAlerts(user);
    const messages = await db.select().from(notificationsTable).where(eq(notificationsTable.recipientClerkUserId, user));
    expect(messages).toHaveLength(1);
    expect(messages[0].link).toBe(`/chef/${chefId}`);
    expect(messages[0].pushStatus).toBe("due");
    const [row] = await (await request()).json();
    expect(row.active).toBe(false);
    expect(row.notifiedAt).not.toBeNull();
  });
  it("cancels", async () => {
    await request("", "POST", { chefId });
    expect((await request(`/${chefId}`, "DELETE")).status).toBe(204);
    expect(await (await request()).json()).toHaveLength(0);
  });
});

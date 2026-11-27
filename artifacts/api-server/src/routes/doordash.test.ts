import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import express from "express";
import type { Server } from "node:http";
import { eq } from "drizzle-orm";
import { db, ordersTable, notificationsTable } from "@workspace/db";

process.env.DOORDASH_WEBHOOK_SECRET = "test-webhook-secret";
const { default: doordashRouter } = await import("./doordash");

const TEST_USER = "test_user_dd_webhook_route";
const TEST_DELIVERY_ID = "cnd-order-test-dd-webhook-route";

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/api", doordashRouter);
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => resolve());
  });
  const address = server.address();
  if (typeof address === "object" && address) {
    baseUrl = `http://127.0.0.1:${address.port}`;
  }
});

async function cleanup() {
  await db
    .delete(notificationsTable)
    .where(eq(notificationsTable.recipientClerkUserId, TEST_USER));
  await db
    .delete(ordersTable)
    .where(eq(ordersTable.doordashDeliveryId, TEST_DELIVERY_ID));
}

beforeEach(cleanup);
afterAll(async () => {
  await cleanup();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

function post(
  body: unknown,
  auth?: string,
): Promise<Response> {
  return fetch(`${baseUrl}/api/doordash/webhook`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(auth ? { Authorization: auth } : {}),
    },
    body: JSON.stringify(body),
  });
}

function basic(user: string, pass: string) {
  return `Basic ${Buffer.from(`${user}:${pass}`).toString("base64")}`;
}

/** Documented DoorDash Drive (v2) webhook event payload shape. */
function ddEvent(eventName: string, deliveryStatus: string) {
  return {
    event_name: eventName,
    event_time: "2026-08-07T18:00:00Z",
    external_delivery_id: TEST_DELIVERY_ID,
    delivery_status: deliveryStatus,
    tracking_url: "https://track.doordash.com/test",
    dropoff_time_estimated: "2026-08-07T18:30:00Z",
  };
}

describe("POST /api/doordash/webhook", () => {
  it("rejects missing or invalid credentials", async () => {
    expect((await post(ddEvent("DASHER_PICKED_UP", "picked_up"))).status).toBe(401);
    expect(
      (await post(ddEvent("DASHER_PICKED_UP", "picked_up"), basic("dd", "wrong"))).status,
    ).toBe(401);
    expect(
      (await post(ddEvent("DASHER_PICKED_UP", "picked_up"), "Bearer wrong")).status,
    ).toBe(401);
  });

  it("rejects payloads missing required fields", async () => {
    const res = await post({ event_name: "DASHER_PICKED_UP" }, basic("dd", "test-webhook-secret"));
    expect(res.status).toBe(400);
  });

  it("applies a documented pickup event and notifies the customer", async () => {
    const [order] = await db
      .insert(ordersTable)
      .values({
        chefId: 1,
        clerkUserId: TEST_USER,
        status: "ready",
        fulfillment: "delivery",
        subtotal: 20,
        total: 25,
        deliveryAddress: "123 Test St",
        deliveryPhone: "+16505555555",
        doordashDeliveryId: TEST_DELIVERY_ID,
        deliveryStatus: "confirmed",
        paymentStatus: "paid",
      })
      .returning();

    const res = await post(
      ddEvent("DASHER_PICKED_UP", "picked_up"),
      basic("doordash", "test-webhook-secret"),
    );
    expect(res.status).toBe(200);

    const [after] = await db
      .select()
      .from(ordersTable)
      .where(eq(ordersTable.id, order.id));
    expect(after.deliveryStatus).toBe("picked_up");
    expect(after.deliveryTrackingUrl).toBe("https://track.doordash.com/test");

    // Bearer auth also accepted; delivered event notifies too.
    const res2 = await post(
      ddEvent("DASHER_DROPPED_OFF", "delivered"),
      "Bearer test-webhook-secret",
    );
    expect(res2.status).toBe(200);

    const notifications = await db
      .select()
      .from(notificationsTable)
      .where(eq(notificationsTable.recipientClerkUserId, TEST_USER));
    expect(notifications.map((n) => n.type).sort()).toEqual([
      "courier_delivered",
      "courier_picked_up",
      "order_completed",
    ]);

    // Delivery confirmation auto-completes the order itself.
    const [delivered] = await db
      .select()
      .from(ordersTable)
      .where(eq(ordersTable.id, order.id));
    expect(delivered.deliveryStatus).toBe("delivered");
    expect(delivered.status).toBe("completed");
  });
});

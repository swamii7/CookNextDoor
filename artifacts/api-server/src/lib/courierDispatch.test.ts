import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import { and, eq } from "drizzle-orm";
import { db, ordersTable, notificationsTable } from "@workspace/db";

const refundsCreate = vi.fn();
const refundsList = vi.fn(async () => ({ data: [] }));
vi.mock("./stripeClient", () => ({
  getUncachableStripeClient: async () => ({
    refunds: { create: refundsCreate, list: refundsList },
  }),
}));

import { handleDeliveryEvent, recordDispatchResult } from "./courierDispatch";

const TEST_USER = "test_user_courier_dispatch";
const TEST_DELIVERY_ID = "cnd-order-test-courier-dispatch";

const TEST_CHEF_ID = 987654;

async function cleanup() {
  await db
    .delete(notificationsTable)
    .where(eq(notificationsTable.recipientClerkUserId, TEST_USER));
  await db
    .delete(notificationsTable)
    .where(eq(notificationsTable.recipientChefId, TEST_CHEF_ID));
  await db
    .delete(ordersTable)
    .where(eq(ordersTable.doordashDeliveryId, TEST_DELIVERY_ID));
}

async function insertOrder(
  deliveryStatus: string | null,
  extra: Partial<typeof ordersTable.$inferInsert> = {},
) {
  const [order] = await db
    .insert(ordersTable)
    .values({
      chefId: TEST_CHEF_ID,
      clerkUserId: TEST_USER,
      status: "ready",
      fulfillment: "delivery",
      subtotal: 20,
      total: 25,
      deliveryAddress: "123 Test St",
      deliveryPhone: "+16505555555",
      doordashDeliveryId: TEST_DELIVERY_ID,
      deliveryStatus,
      paymentStatus: "paid",
      ...extra,
    })
    .returning();
  return order;
}

async function getOrder(id: number) {
  const [order] = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.id, id));
  return order;
}

async function countNotifications(type: string) {
  const rows = await db
    .select()
    .from(notificationsTable)
    .where(
      and(
        eq(notificationsTable.recipientClerkUserId, TEST_USER),
        eq(notificationsTable.type, type),
      ),
    );
  return rows.length;
}

async function countChefNotifications(type: string) {
  const rows = await db
    .select()
    .from(notificationsTable)
    .where(
      and(
        eq(notificationsTable.recipientChefId, TEST_CHEF_ID),
        eq(notificationsTable.type, type),
      ),
    );
  return rows.length;
}

beforeEach(cleanup);
afterAll(cleanup);

describe("handleDeliveryEvent", () => {
  it("applies a status update and notifies on pickup exactly once", async () => {
    const order = await insertOrder("confirmed");
    const updated = await handleDeliveryEvent({
      externalDeliveryId: TEST_DELIVERY_ID,
      status: "picked_up",
      trackingUrl: "https://track.example/t1",
    });
    expect(updated?.deliveryStatus).toBe("picked_up");
    expect(updated?.deliveryTrackingUrl).toBe("https://track.example/t1");
    expect(await countNotifications("courier_picked_up")).toBe(1);

    // Replay of the same event is a no-op and must not re-notify.
    const replay = await handleDeliveryEvent({
      externalDeliveryId: TEST_DELIVERY_ID,
      status: "picked_up",
      trackingUrl: null,
    });
    expect(replay).toBeNull();
    expect(await countNotifications("courier_picked_up")).toBe(1);
    expect((await getOrder(order.id)).deliveryStatus).toBe("picked_up");
  });

  it("drops stale non-terminal events that would move status backwards", async () => {
    const order = await insertOrder("picked_up");
    const result = await handleDeliveryEvent({
      externalDeliveryId: TEST_DELIVERY_ID,
      status: "confirmed",
      trackingUrl: null,
    });
    expect(result).toBeNull();
    expect((await getOrder(order.id)).deliveryStatus).toBe("picked_up");
    expect(await countNotifications("courier_picked_up")).toBe(0);
  });

  it("never resurrects a terminal delivery", async () => {
    const order = await insertOrder("delivered");
    for (const status of ["enroute_to_dropoff", "picked_up", "cancelled"]) {
      const result = await handleDeliveryEvent({
        externalDeliveryId: TEST_DELIVERY_ID,
        status,
        trackingUrl: null,
      });
      expect(result).toBeNull();
    }
    expect((await getOrder(order.id)).deliveryStatus).toBe("delivered");
  });

  it("notifies on delivered", async () => {
    const order = await insertOrder("picked_up");
    await handleDeliveryEvent({
      externalDeliveryId: TEST_DELIVERY_ID,
      status: "delivered",
      trackingUrl: null,
    });
    expect((await getOrder(order.id)).deliveryStatus).toBe("delivered");
    expect(await countNotifications("courier_delivered")).toBe(1);
  });

  it("notifies on cancelled exactly once and closes out the order", async () => {
    const order = await insertOrder("enroute_to_pickup");
    await handleDeliveryEvent({
      externalDeliveryId: TEST_DELIVERY_ID,
      status: "cancelled",
      trackingUrl: null,
    });
    const after = await getOrder(order.id);
    expect(after.deliveryStatus).toBe("cancelled");
    // The order must not stay stuck in "ready".
    expect(after.status).toBe("completed");
    // No Stripe payment intent, so no refund can be promised.
    expect(after.paymentStatus).toBe("paid");
    expect(await countNotifications("courier_cancelled")).toBe(1);
    const [cancelledNotification] = await db
      .select()
      .from(notificationsTable)
      .where(
        and(
          eq(notificationsTable.recipientClerkUserId, TEST_USER),
          eq(notificationsTable.type, "courier_cancelled"),
        ),
      );
    expect(cancelledNotification.body).toContain("contact your chef");

    const replay = await handleDeliveryEvent({
      externalDeliveryId: TEST_DELIVERY_ID,
      status: "cancelled",
      trackingUrl: null,
    });
    expect(replay).toBeNull();
    expect(await countNotifications("courier_cancelled")).toBe(1);
  });

  it("notifies and closes out the order on returned exactly once", async () => {
    const order = await insertOrder("picked_up");
    await handleDeliveryEvent({
      externalDeliveryId: TEST_DELIVERY_ID,
      status: "returned",
      trackingUrl: null,
    });
    const after = await getOrder(order.id);
    expect(after.deliveryStatus).toBe("returned");
    // The order must not stay stuck in "ready".
    expect(after.status).toBe("completed");
    expect(await countNotifications("courier_returned")).toBe(1);
    expect(await countChefNotifications("courier_returned_chef")).toBe(1);
    // No misleading "enjoy your meal" completion notification.
    expect(await countNotifications("order_completed")).toBe(0);
    // No Stripe payment intent on this order, so no refund can be issued:
    // paymentStatus stays paid and the customer gets the fallback message,
    // never a false refund promise.
    expect(after.paymentStatus).toBe("paid");
    const [returnedNotification] = await db
      .select()
      .from(notificationsTable)
      .where(
        and(
          eq(notificationsTable.recipientClerkUserId, TEST_USER),
          eq(notificationsTable.type, "courier_returned"),
        ),
      );
    expect(returnedNotification.body).toContain("contact your chef");

    const replay = await handleDeliveryEvent({
      externalDeliveryId: TEST_DELIVERY_ID,
      status: "returned",
      trackingUrl: null,
    });
    expect(replay).toBeNull();
    expect(await countNotifications("courier_returned")).toBe(1);
    expect(await countChefNotifications("courier_returned_chef")).toBe(1);
  });

  it("marks a paid order refund_due on returned and refunds it inline", async () => {
    refundsCreate.mockReset();
    refundsCreate.mockResolvedValue({ id: "re_cd_1", status: "succeeded" });
    const order = await insertOrder("picked_up", {
      stripePaymentIntentId: "pi_test_courier_dispatch",
    });
    await handleDeliveryEvent({
      externalDeliveryId: TEST_DELIVERY_ID,
      status: "returned",
      trackingUrl: null,
    });
    const after = await getOrder(order.id);
    expect(after.paymentStatus).toBe("refunded");
    expect(refundsCreate).toHaveBeenCalledTimes(1);
    expect(await countNotifications("order_refunded")).toBe(1);
    const [returnedNotification] = await db
      .select()
      .from(notificationsTable)
      .where(
        and(
          eq(notificationsTable.recipientClerkUserId, TEST_USER),
          eq(notificationsTable.type, "courier_returned"),
        ),
      );
    expect(returnedNotification.body).toContain("refunding your $25.00");
  });

  it("marks a paid order refund_due on cancelled and refunds it inline", async () => {
    refundsCreate.mockReset();
    refundsCreate.mockResolvedValue({ id: "re_cd_2", status: "succeeded" });
    const order = await insertOrder("picked_up", {
      stripePaymentIntentId: "pi_test_courier_dispatch",
    });
    await handleDeliveryEvent({
      externalDeliveryId: TEST_DELIVERY_ID,
      status: "cancelled",
      trackingUrl: null,
    });
    const after = await getOrder(order.id);
    expect(after.paymentStatus).toBe("refunded");
    expect(after.status).toBe("completed");
    expect(refundsCreate).toHaveBeenCalledTimes(1);
    expect(await countNotifications("order_refunded")).toBe(1);
    const [cancelledNotification] = await db
      .select()
      .from(notificationsTable)
      .where(
        and(
          eq(notificationsTable.recipientClerkUserId, TEST_USER),
          eq(notificationsTable.type, "courier_cancelled"),
        ),
      );
    expect(cancelledNotification.body).toContain("refunding your $25.00");
  });

  it("keeps the order refund_due when the inline Stripe refund fails", async () => {
    refundsCreate.mockReset();
    refundsCreate.mockRejectedValue(new Error("stripe unreachable"));
    const order = await insertOrder("picked_up", {
      stripePaymentIntentId: "pi_test_courier_dispatch",
    });
    await handleDeliveryEvent({
      externalDeliveryId: TEST_DELIVERY_ID,
      status: "returned",
      trackingUrl: null,
    });
    const after = await getOrder(order.id);
    // Durably owed: the refund sweep retries until Stripe succeeds.
    expect(after.paymentStatus).toBe("refund_due");
    expect(await countNotifications("order_refunded")).toBe(0);
  });

  it("ignores events with no matching order", async () => {
    const result = await handleDeliveryEvent({
      externalDeliveryId: "cnd-order-does-not-exist",
      status: "picked_up",
      trackingUrl: null,
    });
    expect(result).toBeNull();
  });
});

describe("recordDispatchResult", () => {
  it("records the dispatch response while the claim is still pending", async () => {
    const order = await insertOrder("dispatching");
    await recordDispatchResult(order.id, {
      status: "created",
      trackingUrl: "https://track.example/created",
    });
    const after = await getOrder(order.id);
    expect(after.deliveryStatus).toBe("created");
    expect(after.deliveryTrackingUrl).toBe("https://track.example/created");
  });

  it("does not overwrite a status delivered by a webhook that won the race", async () => {
    const order = await insertOrder("dispatching");
    // Webhook arrives between createDelivery and the post-dispatch write.
    await handleDeliveryEvent({
      externalDeliveryId: TEST_DELIVERY_ID,
      status: "picked_up",
      trackingUrl: null,
    });
    await recordDispatchResult(order.id, {
      status: "created",
      trackingUrl: "https://track.example/late",
    });
    const after = await getOrder(order.id);
    // Status stays at the newer webhook value; missing tracking URL backfilled.
    expect(after.deliveryStatus).toBe("picked_up");
    expect(after.deliveryTrackingUrl).toBe("https://track.example/late");
  });

  it("does not overwrite a terminal webhook status", async () => {
    const order = await insertOrder("dispatching");
    await handleDeliveryEvent({
      externalDeliveryId: TEST_DELIVERY_ID,
      status: "cancelled",
      trackingUrl: null,
    });
    await recordDispatchResult(order.id, { status: "created", trackingUrl: null });
    expect((await getOrder(order.id)).deliveryStatus).toBe("cancelled");
  });
});

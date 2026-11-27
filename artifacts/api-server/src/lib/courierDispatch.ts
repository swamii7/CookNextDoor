import { db, ordersTable, chefsTable } from "@workspace/db";
import { logger } from "./logger";
import {
  createDelivery,
  getDelivery,
  isDoorDashConfigured,
} from "./doordash";
import { toDispatchPhone, DEFAULT_PICKUP_PHONE } from "./phone";

export { toDispatchPhone, DEFAULT_PICKUP_PHONE };
import { createNotification } from "./notifications";
import { processDueRefund } from "./orderRefunds";
import { and, eq, isNull } from "drizzle-orm";

/** Delivery statuses that no longer change. */
const TERMINAL_DELIVERY_STATUSES = ["delivered", "cancelled", "returned"];

/**
 * Dispatches a DoorDash courier for an order if (and only if) it is a paid,
 * ready delivery order with no courier yet. Safe to call from multiple code
 * paths concurrently: an atomic DB claim (doordash_delivery_id NULL -> id)
 * guarantees exactly one caller performs the external dispatch. On failure
 * the claim is released so a later transition can retry.
 */
export async function dispatchCourierIfNeeded(orderId: number): Promise<void> {
  if (!isDoorDashConfigured()) return;

  // Unique per attempt: if createDelivery reaches DoorDash but the response
  // is lost (timeout, 5xx), DoorDash keeps the delivery under this ID. A
  // retry with the same ID would be rejected as a duplicate forever, so each
  // attempt gets a fresh suffix. Webhooks/polling look the order up by the
  // stored doordashDeliveryId, so the suffix is transparent to them.
  const claimId = `cnd-order-${orderId}-${crypto.randomUUID()}`;
  const [claimed] = await db
    .update(ordersTable)
    .set({ doordashDeliveryId: claimId, deliveryStatus: "dispatching" })
    .where(
      and(
        eq(ordersTable.id, orderId),
        isNull(ordersTable.doordashDeliveryId),
        eq(ordersTable.fulfillment, "delivery"),
        eq(ordersTable.status, "ready"),
        eq(ordersTable.paymentStatus, "paid"),
      ),
    )
    .returning();
  if (!claimed) return; // Not eligible, or another caller holds the claim.

  const releaseClaim = () =>
    db
      .update(ordersTable)
      .set({ doordashDeliveryId: null, deliveryStatus: null })
      .where(
        and(
          eq(ordersTable.id, orderId),
          eq(ordersTable.doordashDeliveryId, claimId),
        ),
      );

  if (!claimed.deliveryAddress) {
    await releaseClaim();
    return;
  }

  const [chef] = await db
    .select()
    .from(chefsTable)
    .where(eq(chefsTable.id, claimed.chefId));
  if (!chef?.address) {
    logger.warn(
      { orderId, chefId: claimed.chefId },
      "Delivery order ready but chef has no kitchen address; courier not dispatched",
    );
    await releaseClaim();
    return;
  }

  // DoorDash rejects non-E.164 phones outright. Normalize stored numbers
  // (legacy rows may predate validation); if a number still can't be
  // parsed, fall back explicitly to the sandbox test number and log it.
  const pickupPhone = toDispatchPhone(chef.phone);
  if (chef.phone && pickupPhone.fellBack) {
    logger.warn(
      { orderId, chefId: chef.id },
      "Chef phone is not a valid E.164 number; using fallback pickup phone",
    );
  }
  const dropoffPhone = toDispatchPhone(claimed.deliveryPhone);
  if (claimed.deliveryPhone && dropoffPhone.fellBack) {
    logger.warn(
      { orderId },
      "Customer delivery phone is not a valid E.164 number; using fallback dropoff phone",
    );
  }

  try {
    const dispatch = await createDelivery({
      externalDeliveryId: claimId,
      pickupAddress: chef.address,
      pickupPhone: pickupPhone.phone,
      pickupBusinessName: chef.name,
      pickupInstructions: chef.pickupInstructions || undefined,
      dropoffAddress: claimed.deliveryAddress,
      dropoffPhone: dropoffPhone.phone,
      orderValue: claimed.subtotal,
    });
    await recordDispatchResult(orderId, dispatch);
    logger.info({ orderId }, "DoorDash courier dispatched");
  } catch (err) {
    // The request may have reached DoorDash even though the response failed
    // (timeout, 5xx). If DoorDash holds a delivery under this attempt's ID,
    // adopt it instead of releasing the claim — releasing would dispatch a
    // second courier on retry.
    try {
      const existing = await getDelivery(claimId);
      await recordDispatchResult(orderId, existing);
      logger.warn(
        { err, orderId },
        "DoorDash dispatch response failed but delivery exists; adopted it",
      );
      return;
    } catch {
      // No delivery exists under this ID; safe to release and retry later.
    }
    logger.error({ err, orderId }, "DoorDash dispatch failed; claim released");
    await releaseClaim();
  }
}

/**
 * Records the synchronous createDelivery response without clobbering any
 * status a webhook already delivered while the dispatch call was in flight:
 * the status write only lands while the order is still in the "dispatching"
 * claim state. If a webhook won the race, only a missing tracking URL is
 * backfilled.
 */
export async function recordDispatchResult(
  orderId: number,
  dispatch: { status: string; trackingUrl: string | null },
): Promise<void> {
  const [updated] = await db
    .update(ordersTable)
    .set({
      deliveryTrackingUrl: dispatch.trackingUrl,
      deliveryStatus: dispatch.status,
    })
    .where(
      and(
        eq(ordersTable.id, orderId),
        eq(ordersTable.deliveryStatus, "dispatching"),
      ),
    )
    .returning();
  if (!updated && dispatch.trackingUrl) {
    await db
      .update(ordersTable)
      .set({ deliveryTrackingUrl: dispatch.trackingUrl })
      .where(
        and(eq(ordersTable.id, orderId), isNull(ordersTable.deliveryTrackingUrl)),
      );
  }
}
export interface DoorDashWebhookEvent {
  externalDeliveryId: string;
  status: string;
  trackingUrl: string | null;
}
const lastStatusCheck = new Map<number, number>();
const STATUS_CHECK_INTERVAL_MS = 30_000;

/**
 * Refreshes the stored courier status from DoorDash, throttled to once per
 * 30s per order. Returns the (possibly updated) order row.
 */
export async function refreshDeliveryStatus(
  order: typeof ordersTable.$inferSelect,
): Promise<typeof ordersTable.$inferSelect> {
  if (
    !order.doordashDeliveryId ||
    order.deliveryStatus === "dispatching" ||
    TERMINAL_DELIVERY_STATUSES.includes(order.deliveryStatus ?? "") ||
    !isDoorDashConfigured()
  ) {
    return order;
  }
  const last = lastStatusCheck.get(order.id) ?? 0;
  if (Date.now() - last < STATUS_CHECK_INTERVAL_MS) return order;
  lastStatusCheck.set(order.id, Date.now());

  try {
    const live = await getDelivery(order.doordashDeliveryId);
    // Route through the same guarded apply path as webhooks so polling can
    // never move a delivery backwards or duplicate notifications.
    const updated = await handleDeliveryEvent({
      externalDeliveryId: order.doordashDeliveryId,
      status: live.status,
      trackingUrl: live.trackingUrl,
    });
    if (updated) return updated;
    if (live.trackingUrl && live.trackingUrl !== order.deliveryTrackingUrl) {
      const [row] = await db
        .update(ordersTable)
        .set({ deliveryTrackingUrl: live.trackingUrl })
        .where(eq(ordersTable.id, order.id))
        .returning();
      return row ?? order;
    }
  } catch (err) {
    logger.warn({ err, orderId: order.id }, "Failed to refresh courier status");
  }
  return order;
}

/**
 * Applies a DoorDash delivery event to the matching order. Idempotent and
 * order-safe: a row lock serializes concurrent events, terminal statuses are
 * never overwritten, replays of the same status are no-ops, and stale
 * events that would move the delivery backwards in its lifecycle are
 * dropped. Notifications only fire when the stored status actually changed.
 * Returns the updated order row, or null when the event was ignored.
 */
export async function handleDeliveryEvent(
  event: DoorDashWebhookEvent,
): Promise<typeof ordersTable.$inferSelect | null> {
  let orderCompleted = false;
  const updated = await db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(ordersTable)
      .where(eq(ordersTable.doordashDeliveryId, event.externalDeliveryId))
      .for("update");
    if (!current) return null;

    const currentStatus = current.deliveryStatus;
    if (currentStatus === event.status) return null;
    if (TERMINAL_DELIVERY_STATUSES.includes(currentStatus ?? "")) return null;

    // Drop stale events that would move a known status backwards. Unknown
    // (future) statuses are accepted as long as the delivery isn't terminal.
    const currentRank = DELIVERY_STATUS_RANK[currentStatus ?? ""];
    const eventRank = DELIVERY_STATUS_RANK[event.status];
    if (
      currentRank !== undefined &&
      eventRank !== undefined &&
      eventRank <= currentRank
    ) {
      return null;
    }

    // When the courier delivers, the order itself is done — auto-complete it
    // so the chef doesn't have to. A "returned" delivery (courier couldn't
    // drop off and brought the food back to the chef) or a "cancelled" one
    // (courier called off mid-delivery, no re-dispatch happens) is also
    // terminal for the order: nothing further will happen, so close it out
    // rather than leaving it stuck in "ready". Never resurrect
    // declined/completed orders.
    const failedDelivery =
      event.status === "returned" || event.status === "cancelled";
    const completeOrder =
      (event.status === "delivered" || failedDelivery) &&
      current.status !== "completed" &&
      current.status !== "declined";

    // A returned or cancelled delivery means the customer paid for food they
    // never received: mark the refund owed ("refund_due") in the same
    // transaction that records the terminal status. This persisted state
    // survives Stripe outages and crashes; the actual Stripe refund is
    // issued afterwards and retried by the refund sweep until it succeeds.
    const markRefundDue =
      failedDelivery &&
      current.paymentStatus === "paid" &&
      !!current.stripePaymentIntentId;

    const [row] = await tx
      .update(ordersTable)
      .set({
        deliveryStatus: event.status,
        ...(completeOrder ? { status: "completed" } : {}),
        ...(markRefundDue ? { paymentStatus: "refund_due" } : {}),
        ...(event.trackingUrl
          ? { deliveryTrackingUrl: event.trackingUrl }
          : {}),
      })
      .where(eq(ordersTable.id, current.id))
      .returning();
    if (row && completeOrder) {
      logger.info(
        { orderId: row.id, deliveryStatus: event.status },
        event.status === "delivered"
          ? "Order auto-completed on courier delivery"
          : "Order closed out after failed delivery",
      );
      orderCompleted = true;
    }
    return row ?? null;
  });

  if (!updated) {
    logger.info(
      { externalDeliveryId: event.externalDeliveryId, status: event.status },
      "DoorDash delivery event ignored (no matching order, replay, or stale)",
    );
    return null;
  }

  logger.info(
    { orderId: updated.id, status: event.status },
    "Courier status updated from DoorDash event",
  );

  // Attempt the owed Stripe refund immediately (best effort). If Stripe is
  // down, the persisted refund_due state keeps the order eligible for the
  // periodic refund sweep, which retries until it succeeds. processDueRefund
  // sends the "refund issued" notification itself when it wins the flip.
  const refundOwed = updated.paymentStatus === "refund_due";
  if (refundOwed) {
    try {
      await processDueRefund(updated);
    } catch (err) {
      logger.error(
        { err, orderId: updated.id },
        "Inline refund attempt failed; refund sweep will retry",
      );
    }
  }

  // Tell the chef the delivery was called off so the food isn't left waiting.
  if (event.status === "cancelled") {
    await createNotification({
      type: "courier_cancelled_chef",
      title: "A delivery was cancelled",
      body: refundOwed
        ? `The courier for order #${updated.id} was cancelled and won't pick up the food. The customer is being refunded — no need to keep the order waiting.`
        : `The courier for order #${updated.id} was cancelled and won't pick up the food. No need to keep the order waiting.`,
      link: `/chef/orders`,
      recipientChefId: updated.chefId,
    });
  }

  // Tell the chef the food is coming back to them.
  if (event.status === "returned") {
    await createNotification({
      type: "courier_returned_chef",
      title: "A delivery is being returned to you",
      body: `The courier couldn't deliver order #${updated.id} and is bringing the food back to your kitchen.`,
      link: `/chef/orders`,
      recipientChefId: updated.chefId,
    });
  }

  if (!updated.clerkUserId) return updated;
  const trackingHint = updated.deliveryTrackingUrl
    ? " Track it live from your order page."
    : "";
  const notificationByStatus: Record<
    string,
    { type: string; title: string; body: string } | undefined
  > = {
    picked_up: {
      type: "courier_picked_up",
      title: "Your courier picked up your order!",
      body: `Order #${updated.id} is on its way to you.${trackingHint}`,
    },
    delivered: {
      type: "courier_delivered",
      title: "Your order was delivered",
      body: `Order #${updated.id} has arrived. Enjoy your meal!`,
    },
    cancelled: {
      type: "courier_cancelled",
      title: "Delivery ran into a problem",
      body: refundOwed
        ? `The courier for order #${updated.id} was cancelled and your food won't be delivered. We're refunding your $${updated.total.toFixed(2)} payment — you'll get a confirmation as soon as it's issued.`
        : `The courier for order #${updated.id} was cancelled. Please contact your chef about a refund or a new delivery.`,
    },
    returned: {
      type: "courier_returned",
      title: "Your delivery couldn't be completed",
      body: refundOwed
        ? `The courier couldn't deliver order #${updated.id} and returned the food to your chef. We're refunding your $${updated.total.toFixed(2)} payment — you'll get a confirmation as soon as it's issued.`
        : `The courier couldn't deliver order #${updated.id} and returned the food to your chef. Please contact your chef about a refund or a new delivery.`,
    },
  };
  const notification = notificationByStatus[event.status];
  if (notification) {
    await createNotification({
      ...notification,
      link: `/order/${updated.id}`,
      recipientClerkUserId: updated.clerkUserId,
    });
  }
  if (orderCompleted && event.status === "delivered") {
    // Mirrors the order_completed notification sent when a chef manually
    // marks an order complete.
    await createNotification({
      type: "order_completed",
      title: "Order complete",
      body: `Your order #${updated.id} is complete. Enjoy your meal!`,
      link: `/order/${updated.id}`,
      recipientClerkUserId: updated.clerkUserId,
    });
  }
  return updated;
}

/**
 * Rank of each DoorDash delivery status in its normal lifecycle. Used to
 * reject stale out-of-order events (DoorDash does not guarantee webhook
 * ordering). Terminal statuses share the highest rank.
 */
const DELIVERY_STATUS_RANK: Record<string, number> = {
  dispatching: 0,
  created: 1,
  confirmed: 2,
  enroute_to_pickup: 3,
  arrived_at_pickup: 4,
  picked_up: 5,
  enroute_to_dropoff: 6,
  arrived_at_dropoff: 7,
  delivered: 8,
  cancelled: 8,
  returned: 8,
};

import type Stripe from "stripe";
import { and, eq, ne } from "drizzle-orm";
import { db, ordersTable } from "@workspace/db";
import { logger } from "./logger";
import { createNotification } from "./notifications";
import { dispatchCourierIfNeeded } from "./courierDispatch";

/**
 * Marks an order as paid based on a Stripe PaymentIntent, after validating
 * that the PaymentIntent actually belongs to the order and covers the full
 * amount. Idempotent: does nothing if the order is already paid.
 *
 * Returns true if the order is paid after this call.
 */
export async function settleOrderPayment(
  paymentIntent: Stripe.PaymentIntent,
): Promise<boolean> {
  const orderId = Number(paymentIntent.metadata?.orderId);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return false;
  }

  const [order] = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.id, orderId));
  if (!order) {
    logger.warn(
      { orderId, paymentIntentId: paymentIntent.id },
      "PaymentIntent references unknown order",
    );
    return false;
  }

  if (order.paymentStatus === "paid") {
    return true;
  }

  if (order.paymentStatus === "expired") {
    // Stock for this order was already restored by the abandoned-order
    // sweep; settling now would hand out stock we no longer hold.
    logger.warn(
      { orderId, paymentIntentId: paymentIntent.id },
      "Payment arrived for an expired order; not marking paid",
    );
    return false;
  }

  if (order.stripePaymentIntentId !== paymentIntent.id) {
    logger.warn(
      { orderId, paymentIntentId: paymentIntent.id },
      "PaymentIntent does not match the one stored on the order",
    );
    return false;
  }

  if (paymentIntent.status !== "succeeded") {
    return false;
  }

  const expectedAmount = Math.round(order.total * 100);
  if (
    paymentIntent.currency !== "usd" ||
    paymentIntent.amount_received < expectedAmount
  ) {
    logger.error(
      {
        orderId,
        paymentIntentId: paymentIntent.id,
        expectedAmount,
        receivedAmount: paymentIntent.amount_received,
        currency: paymentIntent.currency,
      },
      "PaymentIntent succeeded but amount/currency mismatch; not marking paid",
    );
    return false;
  }

  const updated = await db
    .update(ordersTable)
    .set({ paymentStatus: "paid" })
    .where(
      // Guard against concurrent settles (webhook + confirm-payment racing)
      // and against the abandoned-order sweep expiring the order after we
      // read it: only a still-pending order can flip to paid, and only the
      // call that actually flips it sends the notification.
      and(
        eq(ordersTable.id, orderId),
        eq(ordersTable.paymentStatus, "pending"),
      ),
    )
    .returning({ paymentStatus: ordersTable.paymentStatus });

  if (updated.length === 0) {
    // We didn't flip it — someone else did. Re-read to see the outcome.
    const [current] = await db
      .select({ paymentStatus: ordersTable.paymentStatus })
      .from(ordersTable)
      .where(eq(ordersTable.id, orderId));
    if (current?.paymentStatus === "paid") {
      return true;
    }
    logger.warn(
      { orderId, paymentIntentId: paymentIntent.id, status: current?.paymentStatus },
      "Order was expired concurrently; not marking paid",
    );
    return false;
  }

  if (updated.length > 0) {
    await createNotification({
      type: "new_order",
      title: "New order received!",
      body: `${order.customerName} placed order #${order.id} — $${order.total.toFixed(2)} (${order.fulfillment}).`,
      link: "/kitchen/orders",
      recipientChefId: order.chefId,
    });

    // If the chef already marked this delivery order ready while payment was
    // still settling, dispatch the courier now (idempotent, atomic claim).
    if (order.fulfillment === "delivery" && order.status === "ready") {
      dispatchCourierIfNeeded(order.id).catch((err) =>
        logger.error({ err, orderId }, "Post-settlement courier dispatch failed"),
      );
    }
  }

  logger.info({ orderId, paymentIntentId: paymentIntent.id }, "Order marked paid");
  return true;
}

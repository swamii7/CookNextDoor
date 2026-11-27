import { and, eq } from "drizzle-orm";
import { db, ordersTable } from "@workspace/db";
import { logger } from "./logger";
import { createNotification } from "./notifications";
import { getUncachableStripeClient } from "./stripeClient";

/**
 * Refunds for returned deliveries are processed as a durable two-step flow:
 *
 * 1. When the courier "returned" event lands, the same transaction that
 *    records the terminal delivery status flips paymentStatus
 *    paid -> "refund_due". That persisted state is the outbox entry: the
 *    order owes the customer a refund even if Stripe is unreachable right
 *    now or the process crashes.
 * 2. processDueRefund issues the Stripe refund (idempotency-keyed, so
 *    retries can never double-refund) and, only on success, flips
 *    refund_due -> "refunded" and notifies the customer. It is attempted
 *    inline when the event arrives and retried by a periodic sweep until it
 *    succeeds.
 */

const REFUND_SWEEP_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Processes a refund for an order in the "refund_due" state. Idempotent and
 * safe to call concurrently or repeatedly:
 * - The Stripe refund uses a stable idempotency key per (order, intent), so
 *   even racing callers produce at most one refund.
 * - An already-refunded intent (e.g. refund succeeded but the DB write was
 *   lost in a crash) is reconciled to "refunded" instead of failing forever.
 * - The refund_due -> refunded flip is guarded, so only the caller that
 *   actually flips it sends the customer notification.
 *
 * Returns true if the order is refunded after this call.
 */
export async function processDueRefund(
  order: typeof ordersTable.$inferSelect,
): Promise<boolean> {
  if (order.paymentStatus !== "refund_due") {
    return order.paymentStatus === "refunded";
  }
  if (!order.stripePaymentIntentId) {
    // Should not happen (refund_due is only set on orders with an intent),
    // but never leave an order stuck: surface loudly.
    logger.error(
      { orderId: order.id },
      "Order is refund_due but has no Stripe payment intent",
    );
    return false;
  }

  try {
    const stripe = await getUncachableStripeClient();

    // Check live refund state first. This both reconciles refunds issued
    // out-of-band (dashboard, prior crashed attempt) and gives the *current*
    // status of an in-flight refund — an idempotency-keyed create replay
    // would only return the original (possibly stale "pending") response.
    const existing = await stripe.refunds.list({
      payment_intent: order.stripePaymentIntentId,
      limit: 100,
    });
    let refund =
      existing.data.find((r) => r.status === "succeeded") ??
      existing.data.find(
        (r) => r.status === "pending" || r.status === "requires_action",
      );

    if (!refund) {
      // No live or successful refund exists. Any earlier attempts have
      // terminally failed/been canceled, so key the new attempt on the
      // number of prior refunds: retries of *this* attempt stay idempotent,
      // while a fresh attempt after a failure gets a new key.
      try {
        refund = await stripe.refunds.create(
          {
            payment_intent: order.stripePaymentIntentId,
            reason: "requested_by_customer",
            metadata: { orderId: String(order.id), cause: "delivery_failed" },
          },
          {
            idempotencyKey: `cnd-refund-${order.id}-${order.stripePaymentIntentId}-${existing.data.length}`,
          },
        );
      } catch (err) {
        const code = (err as { code?: string } | null)?.code;
        if (code !== "charge_already_refunded") throw err;
        // Fully refunded already (e.g. manually) — reconcile to refunded.
        refund = undefined;
      }
    }

    if (refund && refund.status !== "succeeded") {
      // Pending/requires_action refunds are not done yet; failed/canceled
      // ones need a fresh attempt. Either way the order stays refund_due so
      // the sweep re-checks — never report an unconfirmed refund as issued.
      logger.warn(
        { orderId: order.id, refundStatus: refund.status },
        "Stripe refund not yet succeeded; refund sweep will re-check",
      );
      return false;
    }
  } catch (err) {
    logger.error(
      { err, orderId: order.id },
      "Stripe refund attempt failed; will retry via refund sweep",
    );
    return false;
  }

  const [flipped] = await db
    .update(ordersTable)
    .set({ paymentStatus: "refunded" })
    .where(
      and(
        eq(ordersTable.id, order.id),
        eq(ordersTable.paymentStatus, "refund_due"),
      ),
    )
    .returning();
  if (!flipped) {
    // A concurrent caller flipped it (and sent the notification).
    return true;
  }

  logger.info(
    { orderId: order.id, paymentIntentId: order.stripePaymentIntentId },
    "Refunded returned delivery order",
  );
  if (flipped.clerkUserId) {
    await createNotification({
      type: "order_refunded",
      title: "Your refund has been issued",
      body: `We've refunded your $${flipped.total.toFixed(2)} payment for order #${flipped.id}. It should appear on your original payment method within a few business days.`,
      link: `/order/${flipped.id}`,
      recipientClerkUserId: flipped.clerkUserId,
    });
  }
  return true;
}

/**
 * Retries every order still owing a refund. Run periodically so transient
 * Stripe/network failures can never permanently strand a refund.
 */
export async function sweepDueRefunds(): Promise<void> {
  const due = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.paymentStatus, "refund_due"));
  for (const order of due) {
    try {
      await processDueRefund(order);
    } catch (err) {
      logger.error({ err, orderId: order.id }, "Refund sweep attempt failed");
    }
  }
}

export function startRefundSweep(): void {
  const run = () =>
    sweepDueRefunds().catch((err) =>
      logger.error({ err }, "Refund sweep failed"),
    );
  run();
  setInterval(run, REFUND_SWEEP_INTERVAL_MS).unref();
}

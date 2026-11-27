import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import { and, eq } from "drizzle-orm";
import { db, ordersTable, notificationsTable } from "@workspace/db";

const refundsCreate = vi.fn();
const refundsList = vi.fn();
vi.mock("./stripeClient", () => ({
  getUncachableStripeClient: async () => ({
    refunds: { create: refundsCreate, list: refundsList },
  }),
}));

import { processDueRefund, sweepDueRefunds } from "./orderRefunds";

const TEST_USER = "test_user_order_refunds";
const TEST_INTENT = "pi_test_order_refunds";

async function cleanup() {
  await db
    .delete(notificationsTable)
    .where(eq(notificationsTable.recipientClerkUserId, TEST_USER));
  await db
    .delete(ordersTable)
    .where(eq(ordersTable.stripePaymentIntentId, TEST_INTENT));
}

async function insertRefundDueOrder(paymentStatus = "refund_due") {
  const [order] = await db
    .insert(ordersTable)
    .values({
      chefId: 987655,
      clerkUserId: TEST_USER,
      status: "completed",
      fulfillment: "delivery",
      subtotal: 20,
      total: 25,
      deliveryStatus: "returned",
      paymentStatus,
      stripePaymentIntentId: TEST_INTENT,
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

async function countRefundNotifications() {
  const rows = await db
    .select()
    .from(notificationsTable)
    .where(
      and(
        eq(notificationsTable.recipientClerkUserId, TEST_USER),
        eq(notificationsTable.type, "order_refunded"),
      ),
    );
  return rows.length;
}

beforeEach(async () => {
  refundsCreate.mockReset();
  refundsList.mockReset();
  refundsList.mockResolvedValue({ data: [] });
  await cleanup();
});
afterAll(cleanup);

describe("processDueRefund", () => {
  it("refunds via Stripe, flips to refunded, and notifies once", async () => {
    refundsCreate.mockResolvedValue({ id: "re_1", status: "succeeded" });
    const order = await insertRefundDueOrder();

    expect(await processDueRefund(order)).toBe(true);

    expect(refundsCreate).toHaveBeenCalledTimes(1);
    const [params, options] = refundsCreate.mock.calls[0];
    expect(params.payment_intent).toBe(TEST_INTENT);
    // Stable idempotency key so retries can never double-refund.
    expect(options.idempotencyKey).toBe(
      `cnd-refund-${order.id}-${TEST_INTENT}-0`,
    );

    expect((await getOrder(order.id)).paymentStatus).toBe("refunded");
    expect(await countRefundNotifications()).toBe(1);

    // Replays are no-ops: no second refund call, no second notification.
    expect(await processDueRefund(await getOrder(order.id))).toBe(true);
    expect(refundsCreate).toHaveBeenCalledTimes(1);
    expect(await countRefundNotifications()).toBe(1);
  });

  it("keeps a pending refund as refund_due and completes once it succeeds", async () => {
    refundsCreate.mockResolvedValue({ id: "re_p1", status: "pending" });
    const order = await insertRefundDueOrder();

    // Refund created but not yet succeeded: no flip, no notification.
    expect(await processDueRefund(order)).toBe(false);
    expect((await getOrder(order.id)).paymentStatus).toBe("refund_due");
    expect(await countRefundNotifications()).toBe(0);

    // Sweep re-checks: the pending refund is found live, no new create.
    refundsList.mockResolvedValue({
      data: [{ id: "re_p1", status: "pending" }],
    });
    await sweepDueRefunds();
    expect(refundsCreate).toHaveBeenCalledTimes(1);
    expect((await getOrder(order.id)).paymentStatus).toBe("refund_due");

    // The refund eventually succeeds on Stripe's side.
    refundsList.mockResolvedValue({
      data: [{ id: "re_p1", status: "succeeded" }],
    });
    await sweepDueRefunds();
    expect(refundsCreate).toHaveBeenCalledTimes(1);
    expect((await getOrder(order.id)).paymentStatus).toBe("refunded");
    expect(await countRefundNotifications()).toBe(1);
  });

  it("retries with a fresh idempotency key after a failed refund", async () => {
    refundsCreate.mockResolvedValueOnce({ id: "re_f1", status: "failed" });
    const order = await insertRefundDueOrder();

    // First attempt terminally fails: stays refund_due, no false notification.
    expect(await processDueRefund(order)).toBe(false);
    expect((await getOrder(order.id)).paymentStatus).toBe("refund_due");
    expect(await countRefundNotifications()).toBe(0);

    // Sweep sees only the failed refund and issues a NEW one under a new key.
    refundsList.mockResolvedValue({
      data: [{ id: "re_f1", status: "failed" }],
    });
    refundsCreate.mockResolvedValueOnce({ id: "re_f2", status: "succeeded" });
    await sweepDueRefunds();
    expect(refundsCreate).toHaveBeenCalledTimes(2);
    expect(refundsCreate.mock.calls[1][1].idempotencyKey).toBe(
      `cnd-refund-${order.id}-${TEST_INTENT}-1`,
    );
    expect((await getOrder(order.id)).paymentStatus).toBe("refunded");
    expect(await countRefundNotifications()).toBe(1);
  });

  it("leaves the order refund_due on transient Stripe failure, then succeeds on retry", async () => {
    refundsCreate.mockRejectedValueOnce(new Error("stripe unreachable"));
    const order = await insertRefundDueOrder();

    expect(await processDueRefund(order)).toBe(false);
    expect((await getOrder(order.id)).paymentStatus).toBe("refund_due");
    expect(await countRefundNotifications()).toBe(0);

    // The periodic sweep retries and completes the refund.
    refundsCreate.mockResolvedValueOnce({ id: "re_2", status: "succeeded" });
    await sweepDueRefunds();
    expect((await getOrder(order.id)).paymentStatus).toBe("refunded");
    expect(await countRefundNotifications()).toBe(1);
  });

  it("reconciles an already-refunded intent to refunded", async () => {
    const err = Object.assign(new Error("already refunded"), {
      code: "charge_already_refunded",
    });
    refundsCreate.mockRejectedValue(err);
    const order = await insertRefundDueOrder();

    expect(await processDueRefund(order)).toBe(true);
    expect((await getOrder(order.id)).paymentStatus).toBe("refunded");
    expect(await countRefundNotifications()).toBe(1);
  });

  it("does not touch orders that are not refund_due", async () => {
    const order = await insertRefundDueOrder("paid");
    expect(await processDueRefund(order)).toBe(false);
    expect(refundsCreate).not.toHaveBeenCalled();
    expect((await getOrder(order.id)).paymentStatus).toBe("paid");
  });
});

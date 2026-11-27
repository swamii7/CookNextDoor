import { and, eq, lt, sql } from "drizzle-orm";
import { db, ordersTable, orderItemsTable, dishesTable } from "@workspace/db";
import { logger } from "./logger";

/** Orders stuck in pending payment longer than this are considered abandoned. */
const ABANDON_AFTER_MS = 60 * 60 * 1000; // 1 hour
const SWEEP_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes

/**
 * Marks stale pending-payment orders as expired and restores the dish stock
 * that was reserved when the order was created. Payment settlement refuses
 * to settle expired orders, so stock is never double-counted.
 */
export async function sweepAbandonedOrders(): Promise<void> {
  const cutoff = new Date(Date.now() - ABANDON_AFTER_MS);

  const stale = await db
    .select({ id: ordersTable.id })
    .from(ordersTable)
    .where(
      and(
        eq(ordersTable.paymentStatus, "pending"),
        lt(ordersTable.placedAt, cutoff),
      ),
    );

  for (const { id } of stale) {
    // Single transaction: the guarded pending -> expired flip and the stock
    // restoration commit (or roll back) together, so a concurrent settle or
    // second sweep can't double-restock and a crash can't leave an expired
    // order with stock still reserved.
    const expired = await db.transaction(async (tx) => {
      const updated = await tx
        .update(ordersTable)
        .set({ paymentStatus: "expired" })
        .where(
          and(eq(ordersTable.id, id), eq(ordersTable.paymentStatus, "pending")),
        )
        .returning({ id: ordersTable.id });
      if (updated.length === 0) return false;

      const items = await tx
        .select()
        .from(orderItemsTable)
        .where(eq(orderItemsTable.orderId, id));
      for (const item of items) {
        if (item.dishId == null) continue;
        await tx
          .update(dishesTable)
          .set({
            quantityAvailable: sql`${dishesTable.quantityAvailable} + ${item.quantity}`,
          })
          .where(eq(dishesTable.id, item.dishId));
      }
      return true;
    });
    if (expired) {
      logger.info({ orderId: id }, "Expired abandoned order and restored stock");
    }
  }
}

export function startAbandonedOrderSweep(): void {
  const run = () =>
    sweepAbandonedOrders().catch((err) =>
      logger.error({ err }, "Abandoned-order sweep failed"),
    );
  run();
  setInterval(run, SWEEP_INTERVAL_MS).unref();
}

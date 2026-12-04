import { and, eq, lte, sql } from "drizzle-orm";
import { db, orderEventHeads, orderEvents } from "@workspace/db";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function appendOrderEvent(
  tx: Transaction, recipients: string[], kind: "order.changed" | "delivery.changed", orderId: number | null,
) {
  // Stable lock order prevents recipient-counter deadlocks across kitchens.
  for (const actor of [...new Set(recipients)].sort()) {
    const [head] = await tx.insert(orderEventHeads).values({ actor, seq: 1 })
      .onConflictDoUpdate({ target: orderEventHeads.actor, set: { seq: sql`${orderEventHeads.seq} + 1` } }).returning();
    await tx.insert(orderEvents).values({ actor, seq: head.seq, kind, orderId });
    // Keep bounded recipient replay (2,000–2,999 events). Older cursors trigger
    // a fresh authorised snapshot instead of accumulating an unlimited log.
    if (head.seq > 2000 && head.seq % 1000 === 0) {
      await tx.delete(orderEvents).where(and(eq(orderEvents.actor, actor), lte(orderEvents.seq, head.seq - 2000)));
    }
  }
}

export const orderRecipients = (chefId: number, userId: string) => [`chef:${chefId}`, `customer:${userId}`];

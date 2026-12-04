import { Router } from "express";
import { setTimeout as delay } from "node:timers/promises";
import { and, eq, gt, asc } from "drizzle-orm";
import { db, chefsTable, orderEventHeads, orderEvents } from "@workspace/db";
import { WaitOrderEventsQueryParams, WaitOrderEventsResponse } from "@workspace/api-zod";
import { getAuth } from "../lib/test-auth";
import { MarketError } from "../lib/test-marketplace";

const router = Router();
const leases = new Map<string, number>();
let total = 0;

async function recipient(userId: string, role: string) {
  if (role === "customer") return `customer:${userId}`;
  const [chef] = await db.select({ id: chefsTable.id }).from(chefsTable)
    .where(and(eq(chefsTable.clerkUserId, userId), eq(chefsTable.status, "approved")));
  if (!chef) throw new MarketError(403, "Approved chef access required.");
  return `chef:${chef.id}`;
}

router.get("/order-events", async (req, res) => {
  const parsed = WaitOrderEventsQueryParams.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: "Check event role, cursor and wait duration." }); return; }
  const { role, cursor, waitMs = 25000 } = parsed.data;
  if ((cursor !== undefined && !Number.isSafeInteger(cursor)) || !Number.isSafeInteger(waitMs)) {
    res.status(400).json({ error: "Invalid event cursor." }); return;
  }
  const userId = getAuth(req).userId!, actor = await recipient(userId, role);
  if (res.destroyed) return;
  if ((leases.get(actor) ?? 0) >= 4 || total >= 256) {
    res.setHeader("Retry-After", "5"); res.status(429).json({ error: "Too many event connections. Retry shortly." }); return;
  }
  leases.set(actor, (leases.get(actor) ?? 0) + 1); total++;
  const abort = new AbortController(), close = () => abort.abort();
  res.once("close", close);
  const deadline = Date.now() + waitMs;
  try {
    while (!abort.signal.aborted) {
      // Short pooled queries, never a checked-out DB connection per waiting client.
      const [head] = await db.select().from(orderEventHeads).where(eq(orderEventHeads.actor, actor));
      const latest = head?.seq ?? 0;
      if (cursor === undefined || cursor > latest) {
        res.json(WaitOrderEventsResponse.parse({ cursor: latest, reset: true, hasMore: false, events: [] })); return;
      }
      const rows = await db.select({ seq: orderEvents.seq, kind: orderEvents.kind, orderId: orderEvents.orderId })
        .from(orderEvents).where(and(eq(orderEvents.actor, actor), gt(orderEvents.seq, cursor))).orderBy(asc(orderEvents.seq)).limit(101);
      // Detect retention gaps rather than pretending a stale cursor is complete.
      const reset = (rows.length > 0 && rows[0].seq !== cursor + 1) || (!rows.length && latest > cursor);
      if (reset || rows.length || Date.now() >= deadline) {
        if (await recipient(userId, role) !== actor) throw new MarketError(403, "Kitchen access changed.");
        const events = reset ? [] : rows.slice(0, 100);
        res.json(WaitOrderEventsResponse.parse({ cursor: reset ? latest : events.at(-1)?.seq ?? cursor, reset, hasMore: !reset && rows.length > 100, events })); return;
      }
      await delay(Math.min(500, Math.max(1, deadline - Date.now())), undefined, { signal: abort.signal });
    }
  } catch (error) {
    if (!abort.signal.aborted) throw error;
  } finally {
    res.off("close", close);
    const remaining = (leases.get(actor) ?? 1) - 1;
    if (remaining) leases.set(actor, remaining); else leases.delete(actor);
    total--;
  }
});
export default router;

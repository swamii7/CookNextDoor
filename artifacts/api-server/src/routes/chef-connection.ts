import { Router } from "express";
import { and, eq, sql } from "drizzle-orm";
import { db, chefsTable, chefDeliverySettings, testOrders, notificationsTable } from "@workspace/db";
import { SaveChefDeliveryBody, GetConnectedChefResponse, GetChefDeliveryResponse } from "@workspace/api-zod";
import { requireChefAuth } from "../middleware/chef-auth";
import { MarketError } from "../lib/test-marketplace";
import { consumeWriteLimit } from "../lib/market-limits";
import { appendOrderEvent, orderRecipients } from "../lib/order-events";
import { getAuth } from "../lib/test-auth";
import { orderResponse } from "./market-orders";

const router = Router();
router.get("/chef/connection", requireChefAuth, async (req, res) => {
  const [chef] = await db.select().from(chefsTable).where(eq(chefsTable.id, req.authenticatedChefId!));
  res.json(GetConnectedChefResponse.parse({ id: chef.id, name: chef.name, kitchenName: chef.kitchenName, protocol: 1, isTest: true }));
});
router.get("/chef/delivery", requireChefAuth, async (req, res) => {
  const [row] = await db.select().from(chefDeliverySettings).where(eq(chefDeliverySettings.chefId, req.authenticatedChefId!));
  res.json(GetChefDeliveryResponse.parse(row ?? { types: [], revision: 0 }));
});
router.put("/chef/delivery", requireChefAuth, async (req, res) => {
  const parsed = SaveChefDeliveryBody.safeParse(req.body);
  if (!parsed.success || new Set(parsed.data.types).size !== parsed.data.types.length) {
    res.status(400).json({ error: "Choose Handout, Pick up, or both and reload the current revision." }); return;
  }
  const { types, expectedRevision } = parsed.data, chefId = req.authenticatedChefId!;
  const saved = await db.transaction(async (tx) => {
    await consumeWriteLimit(tx, getAuth(req).userId!, "orderUpdate");
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`kitchen:${chefId}`}))`);
    const [prior] = await tx.select().from(chefDeliverySettings).where(eq(chefDeliverySettings.chefId, chefId)).for("update");
    // Identical retries after a lost response succeed without incrementing twice.
    if (prior && JSON.stringify(prior.types) === JSON.stringify(types)) return prior;
    if ((prior?.revision ?? 0) !== expectedRevision) throw new MarketError(409, "Delivery settings changed on another device. Reload before saving.");
    const [result] = await tx.insert(chefDeliverySettings).values({ chefId, types, revision: expectedRevision + 1 })
      .onConflictDoUpdate({ target: chefDeliverySettings.chefId, set: { types, revision: expectedRevision + 1 } }).returning();
    await appendOrderEvent(tx, [`chef:${chefId}`], "delivery.changed", null);
    return result;
  });
  res.json(GetChefDeliveryResponse.parse(saved));
});
router.post("/test-orders/:id/accept", requireChefAuth, async (req, res) => {
  const id = Number(req.params.id), chefId = req.authenticatedChefId!;
  if (!Number.isSafeInteger(id) || id < 1) { res.status(400).json({ error: "Invalid order." }); return; }
  const updated = await db.transaction(async (tx) => {
    await consumeWriteLimit(tx, getAuth(req).userId!, "orderUpdate");
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`kitchen:${chefId}`}))`);
    const [order] = await tx.select().from(testOrders).where(and(eq(testOrders.id, id), eq(testOrders.chefId, chefId))).for("update");
    if (!order) throw new MarketError(404, "Test order not found.");
    if (order.data.events.some((event) => event.status === "accepted")) return order;
    if (order.status !== "new") throw new MarketError(409, "This order has changed. Refresh before accepting.");
    const data = { ...order.data, events: [...order.data.events, { status: "accepted", at: new Date().toISOString(), note: "Your order is getting prepared." }] };
    const [saved] = await tx.update(testOrders).set({ status: "accepted", data }).where(eq(testOrders.id, id)).returning();
    await tx.insert(notificationsTable).values({
      type: "test_order", title: "Your order is getting prepared.", body: `Test #${id}: no real fulfilment or charges.`,
      recipientClerkUserId: order.userId, link: `/test-orders/${id}`,
    });
    await appendOrderEvent(tx, orderRecipients(chefId, order.userId), "order.changed", id);
    return saved;
  });
  res.json(orderResponse(updated));
});
export default router;

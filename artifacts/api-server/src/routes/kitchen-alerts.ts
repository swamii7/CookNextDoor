import { Router } from "express";
import { getAuth } from "../lib/test-auth";
import { and, eq, desc } from "drizzle-orm";
import { db, chefsTable, kitchenAlertsTable as alerts } from "@workspace/db";
import { SubscribeKitchenAlertBody } from "@workspace/api-zod";

/** Customers ask to be told when a kitchen that isn't taking orders starts taking them. */
const router = Router();
router.use("/kitchen-alerts", (req, res, next) => {
  if (!getAuth(req).userId) { res.status(401).json({ error: "Sign in to get notified when this kitchen opens." }); return; }
  next();
});
const response = (a: typeof alerts.$inferSelect) => ({
  id: a.id, chefId: a.chefId, active: a.active, notifiedAt: a.notifiedAt?.toISOString() ?? null,
});

router.get("/kitchen-alerts", async (req, res) => {
  const rows = await db.select().from(alerts).where(eq(alerts.clerkUserId, getAuth(req).userId!)).orderBy(desc(alerts.active), desc(alerts.createdAt)).limit(200);
  res.json(rows.map(response));
});

router.post("/kitchen-alerts", async (req, res) => {
  const parsed = SubscribeKitchenAlertBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Choose a kitchen." }); return; }
  const [chef] = await db.select({ id: chefsTable.id }).from(chefsTable)
    .where(and(eq(chefsTable.id, parsed.data.chefId), eq(chefsTable.status, "approved")));
  if (!chef) { res.status(404).json({ error: "Kitchen not found" }); return; }
  const [row] = await db.insert(alerts).values({ clerkUserId: getAuth(req).userId!, chefId: chef.id })
    .onConflictDoUpdate({ target: [alerts.clerkUserId, alerts.chefId], set: { active: true, notifiedAt: null } })
    .returning();
  res.json(response(row));
});

router.delete("/kitchen-alerts/:chefId", async (req, res) => {
  const chefId = Number(req.params.chefId);
  if (!Number.isSafeInteger(chefId) || chefId <= 0) { res.status(400).json({ error: "Invalid kitchen" }); return; }
  await db.delete(alerts).where(and(eq(alerts.chefId, chefId), eq(alerts.clerkUserId, getAuth(req).userId!)));
  res.status(204).end();
});
export default router;

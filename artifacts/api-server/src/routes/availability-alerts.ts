import { Router } from "express";
import { getAuth } from "../lib/test-auth";
import { and, eq, desc } from "drizzle-orm";
import { db, availabilityAlertsTable as alerts } from "@workspace/db";
import { SubscribeAvailabilityAlertBody } from "@workspace/api-zod";

const router = Router();
router.use("/availability-alerts", (req, res, next) => {
  if (!getAuth(req).userId) { res.status(401).json({ error: "Sign in to get nearby-chef notifications." }); return; }
  next();
});
const response = (a: typeof alerts.$inferSelect) => ({
  id: a.id, area: a.area, lat: a.lat, lng: a.lng, active: a.active, notifiedAt: a.notifiedAt?.toISOString() ?? null,
});

router.get("/availability-alerts", async (req, res) => {
  const rows = await db.select().from(alerts).where(eq(alerts.clerkUserId, getAuth(req).userId!)).orderBy(desc(alerts.active), desc(alerts.createdAt)).limit(100);
  res.json(rows.map(response));
});

router.post("/availability-alerts", async (req, res) => {
  const parsed = SubscribeAvailabilityAlertBody.safeParse(req.body);
  if (!parsed.success || !parsed.data.area.trim()) { res.status(400).json({ error: "Choose a valid location before requesting an alert." }); return; }
  const userId = getAuth(req).userId!;
  const lat = Number(parsed.data.lat.toFixed(3)), lng = Number(parsed.data.lng.toFixed(3));
  const [row] = await db.insert(alerts).values({ clerkUserId: userId, area: parsed.data.area.trim(), lat, lng })
    .onConflictDoUpdate({
      target: [alerts.clerkUserId, alerts.lat, alerts.lng],
      set: { area: parsed.data.area.trim(), active: true, notifiedAt: null },
    }).returning();
  res.json(response(row));
});

router.delete("/availability-alerts/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) { res.status(400).json({ error: "Invalid alert" }); return; }
  const deleted = await db.delete(alerts).where(and(eq(alerts.id, id), eq(alerts.clerkUserId, getAuth(req).userId!))).returning({ id: alerts.id });
  if (!deleted.length) { res.status(404).json({ error: "Alert not found" }); return; }
  res.status(204).end();
});
export default router;

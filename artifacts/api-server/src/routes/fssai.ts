import { Router } from "express";
import { asc, eq } from "drizzle-orm";
import { db, chefsTable } from "@workspace/db";
import { UpdateFssaiLicenseBody } from "@workspace/api-zod";
import { requireAdminAuth } from "../middleware/admin-auth";
import { isFssaiLicensed, validLicenseDate } from "../lib/fssai";

const router = Router();
function response(chef: typeof chefsTable.$inferSelect) {
  return {
    id: chef.id, name: chef.name, kitchenName: chef.kitchenName,
    fssaiLicenseNumber: chef.fssaiLicenseNumber, fssaiValidUntil: chef.fssaiValidUntil,
    fssaiVerified: chef.fssaiVerified, eligible: isFssaiLicensed(chef),
  };
}
router.get("/admin/fssai-licenses", requireAdminAuth, async (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const rows = await db.select().from(chefsTable).orderBy(asc(chefsTable.name));
  res.json(rows.map(response));
});
router.patch("/admin/fssai-licenses/:id", requireAdminAuth, async (req, res) => {
  const id = Number(req.params.id);
  const parsed = UpdateFssaiLicenseBody.safeParse(req.body);
  if (!Number.isSafeInteger(id) || id < 1 || !parsed.success) {
    res.status(400).json({ error: "Check the chef and licence details." }); return;
  }
  const data = parsed.data;
  if ((data.fssaiLicenseNumber && !/^\d{14}$/.test(data.fssaiLicenseNumber)) ||
      (data.fssaiValidUntil && !validLicenseDate(data.fssaiValidUntil)) ||
      (data.fssaiVerified && !isFssaiLicensed(data))) {
    res.status(400).json({ error: "Verification requires a 14-digit licence number and a valid, unexpired licence date." }); return;
  }
  const [chef] = await db.update(chefsTable).set(data).where(eq(chefsTable.id, id)).returning();
  if (!chef) { res.status(404).json({ error: "Chef not found" }); return; }
  res.json(response(chef));
});
export default router;

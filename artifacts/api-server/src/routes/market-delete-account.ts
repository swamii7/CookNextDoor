import { Router } from "express";
import { eq } from "drizzle-orm";
import { clerkClient } from "@clerk/express";
import { db, chefsTable } from "@workspace/db";
import { getAuth } from "../lib/test-auth";
import { deleteCustomerData } from "../lib/accountDeletion";

const router = Router();

// Mounted behind the signed-in check in marketplace.ts.
router.delete("/account", async (req, res) => {
  const userId = getAuth(req).userId!;
  const [chef] = await db.select({ id: chefsTable.id }).from(chefsTable).where(eq(chefsTable.clerkUserId, userId));
  if (chef) {
    res.status(409).json({ error: "This account also has a kitchen. Contact support to delete a chef account." });
    return;
  }
  await deleteCustomerData(userId);
  // Local test-login accounts have no Clerk user.
  if (!req.testAuthUser) {
    try {
      await clerkClient.users.deleteUser(userId);
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (status !== 404) {
        req.log?.error({ err }, "Clerk user deletion failed");
        res.status(502).json({ error: "Your data was removed, but we couldn't close your sign-in. Please try again." });
        return;
      }
    }
  }
  res.json({ ok: true });
});

export default router;

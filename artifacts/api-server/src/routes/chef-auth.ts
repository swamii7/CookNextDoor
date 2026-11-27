import { Router, type IRouter } from "express";
import { and, eq, asc } from "drizzle-orm";
import { getAuth } from "../lib/test-auth";
import { z } from "zod";
import { db, chefsTable, dishesTable } from "@workspace/db";
import {
  requireAdminAuth,
  verifyAdminCredentials,
  verifyAdminSessionToken,
  createAdminSessionToken,
  adminCookieOptions,
  ADMIN_COOKIE_NAME,
  checkLoginRateLimit,
  clearLoginRateLimit,
} from "../middleware/admin-auth";
import { approximateLocation } from "../lib/geocode";
import { createNotification } from "../lib/notifications";
import { normalizeIndiaPhone as normalizePhoneE164, INDIA_PHONE_ERROR as PHONE_ERROR_MESSAGE } from "../lib/indiaPhone";

const router: IRouter = Router();

const AdminLoginBody = z.object({
  adminId: z.string().trim().min(1).max(100),
  password: z.string().min(1).max(200),
});

router.post("/admin/login", async (req, res): Promise<void> => {
  const parsed = AdminLoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Admin ID and password are required" });
    return;
  }

  const ip = req.ip ?? "unknown";
  if (!checkLoginRateLimit(ip)) {
    res.status(429).json({
      error: "Too many sign-in attempts. Try again in 15 minutes.",
    });
    return;
  }

  const check = verifyAdminCredentials(
    parsed.data.adminId,
    parsed.data.password,
  );
  if (!check.configured) {
    res.status(503).json({ error: "Admin access is not configured" });
    return;
  }
  if (!check.ok) {
    res.status(401).json({ error: "Incorrect admin ID or password" });
    return;
  }

  const token = createAdminSessionToken();
  if (!token) {
    res.status(503).json({ error: "Admin access is not configured" });
    return;
  }

  clearLoginRateLimit(ip);
  res.cookie(ADMIN_COOKIE_NAME, token, adminCookieOptions());
  res.json({ ok: true });
});

router.get("/admin/session", (req, res): void => {
  const token = req.cookies?.[ADMIN_COOKIE_NAME];
  res.json({ authenticated: verifyAdminSessionToken(token) });
});

router.post("/admin/logout", (_req, res): void => {
  res.clearCookie(ADMIN_COOKIE_NAME, { path: "/" });
  res.json({ ok: true });
});

router.get("/chef/me", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  const [chef] = await db
    .select({
      id: chefsTable.id,
      name: chefsTable.name,
      status: chefsTable.status,
    })
    .from(chefsTable)
    .where(eq(chefsTable.clerkUserId, userId));

  if (!chef) {
    res.json({ status: "none" });
    return;
  }

  // Temporary open enrollment: existing pending applicants unlock on next visit.
  // Approval grants access only; verification flags remain unchanged.
  if (chef.status === "pending") {
    await db.update(chefsTable)
      .set({ status: "approved" })
      .where(and(eq(chefsTable.id, chef.id), eq(chefsTable.status, "pending")));
    const [current] = await db.select({ status: chefsTable.status })
      .from(chefsTable).where(eq(chefsTable.id, chef.id));
    chef.status = current?.status ?? chef.status;
  }

  res.json({ chefId: chef.id, name: chef.name, status: chef.status });
});

const ApplyBody = z.object({
  name: z.string().trim().min(2).max(80),
  kitchenName: z.string().trim().max(100).optional().default(""),
  contactEmail: z.string().trim().email("Enter a valid contact email.").max(254),
  tagline: z.string().trim().max(120).optional().default(""),
  bio: z.string().trim().max(1000).optional().default(""),
  yearsCooking: z.number().int().min(0).max(80).optional().default(0),
  address: z.string().trim().min(5).max(200),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  pickupArea: z.string().trim().max(120).optional().default(""),
  pickupInstructions: z.string().trim().max(500).optional().default(""),
  phone: z
    .string()
    .trim()
    .min(1, "A contact phone number is required.")
    .max(30)
    .transform((val, ctx) => {
      const normalized = normalizePhoneE164(val);
      if (!normalized || !/^\+?[\d\s().-]+$/.test(val)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: PHONE_ERROR_MESSAGE });
        return z.NEVER;
      }
      return normalized;
    }),
  foodHandlerCertified: z.boolean().optional().default(false),
});

router.post("/chef/apply", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Sign in to apply as a chef" });
    return;
  }

  const parsed = ApplyBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid application" });
    return;
  }

  const [existing] = await db
    .select({ id: chefsTable.id, status: chefsTable.status })
    .from(chefsTable)
    .where(eq(chefsTable.clerkUserId, userId));

  if (existing) {
    res.status(409).json({
      error:
        existing.status === "rejected"
          ? "Your previous application was declined. Contact support to reapply."
          : "You already have a chef application",
      status: existing.status,
    });
    return;
  }

  const data = parsed.data;
  let created: { id: number };
  try {
    [created] = await db
      .insert(chefsTable)
      .values({
        clerkUserId: userId,
        status: "approved",
        verified: false,
        kitchenVerified: false,
        idVerified: false,
        name: data.name,
        kitchenName: data.kitchenName,
        tagline: data.tagline,
        bio: data.bio,
        yearsCooking: data.yearsCooking,
        address: data.address,
        lat: data.lat,
        lng: data.lng,
        pickupArea: data.pickupArea,
        pickupInstructions: data.pickupInstructions,
        phone: data.phone,
        contactEmail: data.contactEmail.toLowerCase(),
        foodHandlerCertified: data.foodHandlerCertified,
      })
      .returning({ id: chefsTable.id });
  } catch (err: unknown) {
    const code = (err as { code?: string; cause?: { code?: string } }).code ??
      (err as { cause?: { code?: string } }).cause?.code;
    if (code === "23505") {
      res.status(409).json({ error: "You already have a chef application" });
      return;
    }
    throw err;
  }

  const approx = approximateLocation(data.lat, data.lng, created.id);
  await db
    .update(chefsTable)
    .set({ approxLat: approx.approxLat, approxLng: approx.approxLng })
    .where(eq(chefsTable.id, created.id));

  res.status(201).json({ chefId: created.id, status: "approved" });
});

router.get(
  "/admin/chef-applications",
  requireAdminAuth,
  async (_req, res): Promise<void> => {
    const pending = await db
      .select({
        chefId: chefsTable.id,
        name: chefsTable.name,
        tagline: chefsTable.tagline,
        bio: chefsTable.bio,
        yearsCooking: chefsTable.yearsCooking,
        address: chefsTable.address,
        pickupArea: chefsTable.pickupArea,
        foodHandlerCertified: chefsTable.foodHandlerCertified,
      })
      .from(chefsTable)
      .where(eq(chefsTable.status, "pending"))
      .orderBy(asc(chefsTable.id));

    res.json({ applications: pending });
  },
);

const DecisionBody = z.object({
  decision: z.enum(["approve", "reject"]),
});

router.post(
  "/admin/chef-applications/:id/decision",
  requireAdminAuth,
  async (req, res): Promise<void> => {
    const chefId = parseInt(String(req.params.id), 10);
    if (!Number.isFinite(chefId) || chefId < 1) {
      res.status(400).json({ error: "Invalid application id" });
      return;
    }

    const parsed = DecisionBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Decision must be approve or reject" });
      return;
    }

    const [chef] = await db
      .select({
        id: chefsTable.id,
        status: chefsTable.status,
        clerkUserId: chefsTable.clerkUserId,
      })
      .from(chefsTable)
      .where(eq(chefsTable.id, chefId));

    if (!chef) {
      res.status(404).json({ error: "Application not found" });
      return;
    }

    if (chef.status !== "pending") {
      res.status(409).json({ error: "Application already decided" });
      return;
    }

    const newStatus = parsed.data.decision === "approve" ? "approved" : "rejected";
    // Conditional on still-pending so two concurrent admin decisions can't
    // both win: only the request that flips the status proceeds.
    const decided = await db
      .update(chefsTable)
      .set({
        status: newStatus,
        verified: newStatus === "approved",
        kitchenVerified: newStatus === "approved",
        idVerified: newStatus === "approved",
      })
      .where(and(eq(chefsTable.id, chefId), eq(chefsTable.status, "pending")))
      .returning({ id: chefsTable.id });
    if (decided.length === 0) {
      res.status(409).json({ error: "Application already decided" });
      return;
    }

    if (newStatus === "rejected") {
      await db
        .update(dishesTable)
        .set({ published: false })
        .where(eq(dishesTable.chefId, chefId));
    }

    if (chef.clerkUserId) {
      await createNotification(
        newStatus === "approved"
          ? {
              type: "chef_application_approved",
              title: "You're approved to cook!",
              body: "Congratulations — your chef application was approved. Your kitchen is now live.",
              link: "/kitchen",
              recipientClerkUserId: chef.clerkUserId,
            }
          : {
              type: "chef_application_rejected",
              title: "Chef application update",
              body: "Unfortunately your chef application wasn't approved this time. You can reach out to support with any questions.",
              link: "/account",
              recipientClerkUserId: chef.clerkUserId,
            },
      );
    }

    res.json({ chefId, status: newStatus });
  },
);

export default router;

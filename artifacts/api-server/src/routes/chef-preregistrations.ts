import { Router, type Request } from "express";
import { desc } from "drizzle-orm";
import { db, chefPreregistrationsTable } from "@workspace/db";
import { requireAdminAuth } from "../middleware/admin-auth";
import { PREREG_LABELS, createRateLimiter, toCsv, validatePreregistration } from "../lib/chefPreregistration";

const router = Router();

/** 5 submissions per 10 minutes per client address. Counts every attempt, valid or not. */
export const preregLimiter = createRateLimiter(5, 10 * 60 * 1000);

// The app sits behind the platform proxy without `trust proxy`, so req.ip is the proxy.
// Use the first forwarded address for this soft limit; the UNIQUE mobile is the real dedupe.
function clientKey(req: Request): string {
  const xff = req.headers["x-forwarded-for"];
  const first = (Array.isArray(xff) ? xff[0] : xff)?.split(",")[0]?.trim();
  return first || req.ip || "unknown";
}

function sourceHost(req: Request): string | null {
  const host = (req.headers["x-forwarded-host"] as string | undefined)?.split(",")[0]?.trim() || req.headers.host;
  return host ? host.slice(0, 255) : null;
}

router.post("/chef-preregistrations", async (req, res) => {
  if (!preregLimiter.allow(clientKey(req))) {
    res.status(429).json({ error: "Too many attempts. Please try again in a few minutes." });
    return;
  }
  const body = req.body && typeof req.body === "object" ? req.body : {};
  // Honeypot: bots fill the hidden "website" field. Pretend success, store nothing.
  if (typeof body.website === "string" && body.website.trim() !== "") {
    res.status(201).json({ status: "registered" });
    return;
  }
  const parsed = validatePreregistration(body);
  if (!parsed.ok) {
    res.status(400).json({ error: "Please check the highlighted details.", fields: parsed.fields });
    return;
  }
  const d = parsed.data;
  const inserted = await db.insert(chefPreregistrationsTable).values({
    fullName: d.fullName, mobile: d.mobile, email: d.email, locality: d.locality, pincode: d.pincode,
    city: d.city, foodType: d.foodType, cuisines: d.cuisines, age: d.age, sellsHomemadeFood: d.sellsHomemadeFood,
    menuItems: d.menuItems, priceRange: d.priceRange, dailyOrders: d.dailyOrders, workingHours: d.workingHours,
    fssaiStatus: d.fssaiStatus, fssaiNumber: d.fssaiStatus === "yes" ? d.fssaiNumber : null, deliveryPreference: d.deliveryPreference,
    soldOnlineBefore: d.soldOnlineBefore, previousPlatform: d.soldOnlineBefore ? d.previousPlatform : null,
    interest: d.interest, onboardingCall: d.onboardingCall, consent: true, sourceHost: sourceHost(req),
  }).onConflictDoNothing({ target: chefPreregistrationsTable.mobile }).returning({ id: chefPreregistrationsTable.id });
  if (inserted.length === 0) {
    // Existing number: keep the original entry and don't echo any of it back.
    res.status(200).json({ status: "already_registered" });
    return;
  }
  res.status(201).json({ status: "registered" });
});

async function listRows() {
  return db.select().from(chefPreregistrationsTable).orderBy(desc(chefPreregistrationsTable.createdAt), desc(chefPreregistrationsTable.id));
}

router.get("/admin/chef-preregistrations", requireAdminAuth, async (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const rows = await listRows();
  res.json(rows.map(r => ({
    id: r.id, fullName: r.fullName, mobile: r.mobile, email: r.email, locality: r.locality, pincode: r.pincode,
    city: r.city, foodType: r.foodType, cuisines: r.cuisines, age: r.age, sellsHomemadeFood: r.sellsHomemadeFood,
    menuItems: r.menuItems, priceRange: r.priceRange, dailyOrders: r.dailyOrders, workingHours: r.workingHours,
    fssaiStatus: r.fssaiStatus, fssaiNumber: r.fssaiNumber, deliveryPreference: r.deliveryPreference,
    soldOnlineBefore: r.soldOnlineBefore, previousPlatform: r.previousPlatform, interest: r.interest, onboardingCall: r.onboardingCall,
    sourceHost: r.sourceHost, createdAt: r.createdAt.toISOString(),
  })));
});

const IST = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short", hour12: false });

router.get("/admin/chef-preregistrations.csv", requireAdminAuth, async (_req, res) => {
  const rows = await listRows();
  const L = PREREG_LABELS;
  const label = (map: Record<string, string>, v: string) => map[v] ?? v;
  const yn = (v: boolean) => (v ? "Yes" : "No");
  const csv = toCsv(
    ["Registered (IST)", "Full name", "Mobile (WhatsApp)", "Email", "Age", "Residential area / locality", "PIN code", "City",
      "Food speciality", "Veg / Non-Veg", "Currently prepares homemade food for selling", "Food items to sell", "Price range per meal",
      "Orders per day", "Preferred working hours", "FSSAI registration/licence", "FSSAI number (self-declared, unverified)",
      "How customers receive orders", "Previously sold online", "Previous platform", "Interest in joining",
      "Available for onboarding discussion", "Source host"],
    rows.map(r => [IST.format(r.createdAt), r.fullName, r.mobile, r.email, r.age, r.locality, r.pincode, r.city,
      r.cuisines, label(L.foodType, r.foodType), yn(r.sellsHomemadeFood), r.menuItems, label(L.priceRange, r.priceRange),
      label(L.dailyOrders, r.dailyOrders), r.workingHours.map(h => label(L.workingHours, h)).join("; "), label(L.fssaiStatus, r.fssaiStatus),
      r.fssaiNumber, label(L.deliveryPreference, r.deliveryPreference), yn(r.soldOnlineBefore), r.previousPlatform,
      label(L.interest, r.interest), yn(r.onboardingCall), r.sourceHost]),
  );
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="chef-preregistrations-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send("\uFEFF" + csv);
});

export default router;

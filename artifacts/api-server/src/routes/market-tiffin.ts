import { Router } from "express";
import { createHash } from "node:crypto";
import { and, eq, gte, desc, sql } from "drizzle-orm";
import {
  db, chefsTable, kitchenSettings, notificationsTable, tiffinPlans, tiffinSubscriptions,
  type TiffinPlanData, type TiffinSubscriptionData,
} from "@workspace/db";
import { CreateTiffinPlanBody, SubscribeTiffinPlanBody } from "@workspace/api-zod";
import { getAuth } from "../lib/test-auth";
import { requireChefAuth } from "../middleware/chef-auth";
import { consumeWriteLimit } from "../lib/market-limits";
import { MarketError, indiaDay, minute, roundMoney, withinServiceArea } from "../lib/test-marketplace";
import { normalizeIndiaPhone } from "../lib/indiaPhone";

const DAY = 86_400_000;
export const MAX_MEALS = 30, MAX_PLATES = 5, START_WINDOW_DAYS = 14, AVAILABILITY_DAYS = 42;

/** Add whole days to an India calendar date (YYYY-MM-DD). */
export const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
export const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();
const validDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;

export function validPlan(p: TiffinPlanData) {
  return p.title.trim().length >= 3 && p.title.trim().length <= 80 && p.description.length <= 500 &&
    ["lunch", "dinner"].includes(p.meal) &&
    Number.isFinite(p.pricePerMeal) && p.pricePerMeal >= 1 && p.pricePerMeal <= 5000 &&
    p.days.length >= 1 && p.days.length <= 7 && new Set(p.days).size === p.days.length &&
    p.days.every(d => Number.isInteger(d) && d >= 0 && d <= 6) &&
    [p.pickupFrom, p.pickupTo].every(t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)) &&
    minute(p.pickupTo) > minute(p.pickupFrom) &&
    Number.isInteger(p.maxPlates) && p.maxPlates >= 1 && p.maxPlates <= 200;
}

/** The next `count` serving dates on or after `start`, skipping off-days and kitchen holidays. */
export function servingDates(days: number[], holidays: string[], start: string, count: number, horizon = 120) {
  const out: string[] = [];
  for (let i = 0; i < horizon && out.length < count; i++) {
    const d = addDays(start, i);
    if (days.includes(weekday(d)) && !holidays.includes(d)) out.push(d);
  }
  return out;
}

type SubRow = typeof tiffinSubscriptions.$inferSelect;
type PlanRow = typeof tiffinPlans.$inferSelect;
/** Plates booked per date for a set of subscriptions; cancelled dates never count. */
export function platesByDate(subs: SubRow[]) {
  const m = new Map<string, number>();
  for (const s of subs) {
    const cancelled = new Set(s.data.cancelledDates);
    for (const d of s.data.dates) if (!cancelled.has(d)) m.set(d, (m.get(d) ?? 0) + s.data.plates);
  }
  return m;
}

function planResponse(p: PlanRow, availability: { date: string; remaining: number }[]) {
  return { id: p.id, chefId: p.chefId, active: p.active, ...p.data, availability };
}
export function subResponse(s: SubRow, today = indiaDay(new Date())) {
  const status = s.status === "active" && s.lastDate < today ? "completed" : s.status;
  return { id: s.id, planId: s.planId, chefId: s.chefId, status, ...s.data };
}

async function settingsFor(chefId: number) {
  const [row] = await db.select().from(kitchenSettings).where(eq(kitchenSettings.chefId, chefId));
  return { paused: row?.data.paused ?? false, holidays: row?.data.holidays ?? [] };
}
async function availabilityFor(plans: PlanRow[], paused: boolean, holidays: string[]) {
  if (!plans.length) return new Map<number, { date: string; remaining: number }[]>();
  const today = indiaDay(new Date());
  const subs = await db.select().from(tiffinSubscriptions)
    .where(and(eq(tiffinSubscriptions.chefId, plans[0].chefId), gte(tiffinSubscriptions.lastDate, today)));
  const out = new Map<number, { date: string; remaining: number }[]>();
  for (const p of plans) {
    if (paused || !p.active) { out.set(p.id, []); continue; }
    const booked = platesByDate(subs.filter(s => s.planId === p.id));
    const dates = servingDates(p.data.days, holidays, addDays(today, 1), AVAILABILITY_DAYS, AVAILABILITY_DAYS);
    out.set(p.id, dates.map(date => ({ date, remaining: Math.max(0, p.data.maxPlates - (booked.get(date) ?? 0)) })));
  }
  return out;
}

/** Public: a kitchen's active plans with remaining plates per serving date. */
export const tiffinPublicRouter = Router();
tiffinPublicRouter.get("/:id/tiffin-plans", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id)) { res.status(400).json({ error: "Invalid kitchen." }); return; }
  const [chef] = await db.select().from(chefsTable).where(and(eq(chefsTable.id, id), eq(chefsTable.status, "approved")));
  if (!chef) { res.status(404).json({ error: "Kitchen not found." }); return; }
  const plans = await db.select().from(tiffinPlans).where(and(eq(tiffinPlans.chefId, id), eq(tiffinPlans.active, true))).orderBy(tiffinPlans.id);
  const { paused, holidays } = await settingsFor(id);
  const avail = await availabilityFor(plans, paused, holidays);
  res.json(plans.map(p => planResponse(p, avail.get(p.id) ?? [])));
});

/** Signed-in routes (mounted behind the marketplace sign-in guard). */
export const tiffinRouter = Router();

tiffinRouter.get("/chef/tiffin-plans", requireChefAuth, async (req, res) => {
  const chefId = req.authenticatedChefId!;
  const plans = await db.select().from(tiffinPlans).where(eq(tiffinPlans.chefId, chefId)).orderBy(tiffinPlans.id);
  const { paused, holidays } = await settingsFor(chefId);
  const avail = await availabilityFor(plans, paused, holidays);
  res.json(plans.map(p => planResponse(p, avail.get(p.id) ?? [])));
});

function parsePlan(body: unknown): { active: boolean; data: TiffinPlanData } {
  const p = CreateTiffinPlanBody.safeParse(body);
  if (!p.success) throw new MarketError(400, "Complete the plan details.");
  const { active, ...rest } = p.data;
  const data: TiffinPlanData = { ...rest, title: rest.title.trim(), description: rest.description.trim(), pricePerMeal: roundMoney(rest.pricePerMeal), days: [...rest.days].sort() };
  if (!validPlan(data)) throw new MarketError(400, "Check the plan: name, at least one serving day, a pickup window that ends after it starts, a price between ₹1 and ₹5,000 and 1–200 plates a day.");
  return { active, data };
}

tiffinRouter.post("/chef/tiffin-plans", requireChefAuth, async (req, res) => {
  const chefId = req.authenticatedChefId!;
  const { active, data } = parsePlan(req.body);
  const count = await db.select({ n: sql<number>`count(*)::int` }).from(tiffinPlans).where(eq(tiffinPlans.chefId, chefId));
  if ((count[0]?.n ?? 0) >= 10) throw new MarketError(409, "A kitchen can have up to 10 tiffin plans.");
  const [created] = await db.insert(tiffinPlans).values({ chefId, active, data, createdAt: new Date().toISOString() }).returning();
  const { paused, holidays } = await settingsFor(chefId);
  res.json(planResponse(created, (await availabilityFor([created], paused, holidays)).get(created.id) ?? []));
});

tiffinRouter.put("/chef/tiffin-plans/:id", requireChefAuth, async (req, res) => {
  const chefId = req.authenticatedChefId!, id = Number(req.params.id);
  if (!Number.isSafeInteger(id)) throw new MarketError(400, "Invalid plan.");
  const { active, data } = parsePlan(req.body);
  // Existing subscriptions keep their booked dates and price; edits apply to new subscriptions.
  const [saved] = await db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`tiffin-plan:${id}`}))`);
    return tx.update(tiffinPlans).set({ active, data }).where(and(eq(tiffinPlans.id, id), eq(tiffinPlans.chefId, chefId))).returning();
  });
  if (!saved) throw new MarketError(404, "Plan not found.");
  const { paused, holidays } = await settingsFor(chefId);
  res.json(planResponse(saved, (await availabilityFor([saved], paused, holidays)).get(saved.id) ?? []));
});

/** Plates to cook for the next 7 days (today first), grouped by plan. */
tiffinRouter.get("/chef/tiffin-schedule", requireChefAuth, async (req, res) => {
  const chefId = req.authenticatedChefId!, today = indiaDay(new Date());
  const plans = await db.select().from(tiffinPlans).where(eq(tiffinPlans.chefId, chefId)).orderBy(tiffinPlans.id);
  const subs = await db.select().from(tiffinSubscriptions).where(and(eq(tiffinSubscriptions.chefId, chefId), gte(tiffinSubscriptions.lastDate, today)));
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  res.json(days.map(date => ({
    date,
    plans: plans.map(p => {
      const subscribers = subs.filter(s => s.planId === p.id && s.data.dates.includes(date) && !s.data.cancelledDates.includes(date))
        .map(s => ({ subscriptionId: s.id, name: s.data.customerName, phone: s.data.phone, plates: s.data.plates, instructions: s.data.instructions }));
      return { planId: p.id, title: p.data.title, meal: p.data.meal, pickupFrom: p.data.pickupFrom, pickupTo: p.data.pickupTo,
        maxPlates: p.data.maxPlates, plates: subscribers.reduce((n, s) => n + s.plates, 0), subscribers };
    }).filter(p => p.plates > 0),
  })));
});

tiffinRouter.get("/tiffin-subscriptions", async (req, res) => {
  const user = getAuth(req).userId!;
  const rows = await db.select().from(tiffinSubscriptions).where(eq(tiffinSubscriptions.userId, user)).orderBy(desc(tiffinSubscriptions.id)).limit(50);
  const today = indiaDay(new Date());
  res.json(rows.map(r => subResponse(r, today)));
});

tiffinRouter.post("/tiffin-subscriptions", async (req, res) => {
  const p = SubscribeTiffinPlanBody.safeParse(req.body);
  if (!p.success) throw new MarketError(400, "Complete the plan details.");
  const b = p.data, user = getAuth(req).userId!, today = indiaDay(new Date());
  const phone = /^[+\d\s().-]+$/.test(b.phone) ? normalizeIndiaPhone(b.phone) : null;
  if (!phone || b.name.trim().length < 2) throw new MarketError(400, "Add your name and a 10-digit mobile number the cook can reach.");
  if (!/^[a-zA-Z0-9-]{16,80}$/.test(b.requestKey) || !Number.isInteger(b.meals) || b.meals < 1 || b.meals > MAX_MEALS ||
    !Number.isInteger(b.plates) || b.plates < 1 || b.plates > MAX_PLATES) throw new MarketError(400, `Choose 1–${MAX_MEALS} meals and 1–${MAX_PLATES} plates.`);
  if (!validDate(b.startDate) || b.startDate <= today || b.startDate > addDays(today, START_WINDOW_DAYS))
    throw new MarketError(400, `Choose a start date between tomorrow and ${START_WINDOW_DAYS} days from now.`);
  const requestHash = createHash("sha256").update(JSON.stringify(b)).digest("hex");
  const sub = await db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`tiffin-request:${user}:${b.requestKey}`}))`);
    const [prior] = await tx.select().from(tiffinSubscriptions).where(and(eq(tiffinSubscriptions.userId, user), eq(tiffinSubscriptions.requestKey, b.requestKey)));
    if (prior) { if (prior.requestHash !== requestHash) throw new MarketError(409, "This request was already used. Start again."); return prior; }
    await consumeWriteLimit(tx, user, "order");
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`tiffin-plan:${b.planId}`}))`);
    const [plan] = await tx.select().from(tiffinPlans).where(eq(tiffinPlans.id, b.planId));
    if (!plan || !plan.active) throw new MarketError(404, "This tiffin plan is no longer offered.");
    const [chef] = await tx.select().from(chefsTable).where(and(eq(chefsTable.id, plan.chefId), eq(chefsTable.status, "approved")));
    if (!chef) throw new MarketError(404, "Kitchen not found.");
    if (chef.clerkUserId === user) throw new MarketError(409, "You can't subscribe to your own kitchen's plan.");
    if (!withinServiceArea(b.lat, b.lng, chef.approxLat ?? chef.lat, chef.approxLng ?? chef.lng)) throw new MarketError(400, "Choose a location within 15 km of this kitchen.");
    const [setting] = await tx.select().from(kitchenSettings).where(eq(kitchenSettings.chefId, chef.id));
    if (setting?.data.paused) throw new MarketError(409, "This kitchen is paused right now.");
    const dates = servingDates(plan.data.days, setting?.data.holidays ?? [], b.startDate, b.meals);
    if (dates.length < b.meals) throw new MarketError(409, "Not enough serving days are available for that many meals.");
    const existing = await tx.select().from(tiffinSubscriptions).where(and(eq(tiffinSubscriptions.planId, plan.id), gte(tiffinSubscriptions.lastDate, dates[0])));
    const booked = platesByDate(existing);
    const full = dates.filter(d => (booked.get(d) ?? 0) + b.plates > plan.data.maxPlates);
    if (full.length) throw new MarketError(409, `This plan is full on ${full.slice(0, 3).join(", ")}${full.length > 3 ? " and more" : ""}. Choose another start date or fewer plates.`);
    const now = new Date().toISOString();
    const data: TiffinSubscriptionData = {
      planTitle: plan.data.title, meal: plan.data.meal, kitchenName: chef.kitchenName || chef.name, chefName: chef.name,
      pickupArea: chef.pickupArea, pickupFrom: plan.data.pickupFrom, pickupTo: plan.data.pickupTo,
      pricePerMeal: plan.data.pricePerMeal, plates: b.plates, dates, cancelledDates: [],
      total: roundMoney(plan.data.pricePerMeal * b.plates * dates.length),
      customerName: b.name.trim(), phone, instructions: b.instructions.trim(), createdAt: now, isTest: true,
    };
    const [created] = await tx.insert(tiffinSubscriptions).values({
      userId: user, planId: plan.id, chefId: chef.id, requestKey: b.requestKey, requestHash, status: "active",
      firstDate: dates[0], lastDate: dates[dates.length - 1], data,
    }).returning();
    await tx.insert(notificationsTable).values([
      { type: "tiffin", title: "New tiffin subscriber (test)", body: `${data.customerName}: ${b.plates} plate(s) of ${data.planTitle} for ${dates.length} meals from ${dates[0]}. No payment collected.`, pushStatus: "due", recipientChefId: chef.id, link: "/chef-portal/tiffin" },
      { type: "tiffin", title: "Tiffin plan booked (test)", body: `${data.planTitle} from ${data.kitchenName}, ${dates.length} meals from ${dates[0]}. No payment collected.`, pushStatus: "due", recipientClerkUserId: user, link: "/tiffin" },
    ]);
    return created;
  });
  res.json(subResponse(sub, today));
});

tiffinRouter.post("/tiffin-subscriptions/:id/cancel", async (req, res) => {
  const id = Number(req.params.id), user = getAuth(req).userId!, today = indiaDay(new Date());
  if (!Number.isSafeInteger(id)) throw new MarketError(400, "Invalid plan.");
  const saved = await db.transaction(async tx => {
    const [found] = await tx.select().from(tiffinSubscriptions).where(eq(tiffinSubscriptions.id, id));
    if (!found || found.userId !== user) throw new MarketError(404, "Tiffin plan not found.");
    await consumeWriteLimit(tx, user, "orderUpdate");
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`tiffin-plan:${found.planId}`}))`);
    const [s] = await tx.select().from(tiffinSubscriptions).where(eq(tiffinSubscriptions.id, id)).for("update");
    // Today's meal may already be cooking, so only future meals are cancelled.
    const future = s.data.dates.filter(d => d > today && !s.data.cancelledDates.includes(d));
    if (s.status !== "active" || !future.length) throw new MarketError(409, "There are no upcoming meals left to cancel.");
    const data: TiffinSubscriptionData = { ...s.data, cancelledDates: [...s.data.cancelledDates, ...future], cancelledAt: new Date().toISOString() };
    const [u] = await tx.update(tiffinSubscriptions).set({ status: "cancelled", data }).where(and(eq(tiffinSubscriptions.id, id), eq(tiffinSubscriptions.status, "active"))).returning();
    if (!u) throw new MarketError(409, "This plan changed. Refresh and try again.");
    await tx.insert(notificationsTable).values({ type: "tiffin", title: "Tiffin plan cancelled (test)", body: `${s.data.customerName} cancelled ${future.length} upcoming meal(s) of ${s.data.planTitle}.`, pushStatus: "due", recipientChefId: s.chefId, link: "/chef-portal/tiffin" });
    return u;
  });
  res.json(subResponse(saved, today));
});

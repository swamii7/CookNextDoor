import { z } from "zod/v4";

export const PREREG_CITIES = ["Mumbai", "Navi Mumbai", "Thane", "Panvel", "Other"] as const;
export const PREREG_FOOD_TYPES = ["veg", "non_veg", "both"] as const;
export const PREREG_PRICE_RANGES = ["below_100", "100_150", "150_200", "200_300", "above_300"] as const;
export const PREREG_DAILY_ORDERS = ["1_5", "6_10", "11_20", "20_plus"] as const;
export const PREREG_WORKING_HOURS = ["morning", "afternoon", "evening", "night"] as const;
export const PREREG_FSSAI = ["yes", "no", "applied"] as const;
export const PREREG_DELIVERY = ["pickup", "self_delivery", "both"] as const;
export const PREREG_INTEREST = ["yes", "interested", "maybe"] as const;

/** Human-readable labels for the admin CSV (match the form's wording). */
export const PREREG_LABELS = {
  foodType: { veg: "Veg", non_veg: "Non-Veg", both: "Both" },
  priceRange: { below_100: "Below ₹100", "100_150": "₹100–₹150", "150_200": "₹150–₹200", "200_300": "₹200–₹300", above_300: "Above ₹300" },
  dailyOrders: { "1_5": "1–5", "6_10": "6–10", "11_20": "11–20", "20_plus": "More than 20" },
  workingHours: { morning: "Morning (7–11 AM)", afternoon: "Afternoon (11 AM–3 PM)", evening: "Evening (3–7 PM)", night: "Night (7–11 PM)" },
  fssaiStatus: { yes: "Yes", no: "No", applied: "Applied, awaiting" },
  deliveryPreference: { pickup: "Customer pickup", self_delivery: "Self-delivery", both: "Both" },
  interest: { yes: "Yes, definitely", interested: "Interested, would like to know more", maybe: "Maybe, need more details" },
} as const;

/** Accepts "98200 12345", "+91 98200 12345", "09820012345"; returns the 10 digits or null. */
export function normalizeIndianMobile(input: string): string | null {
  const compact = input.replace(/[\s-]/g, "");
  const m = /^(?:\+91|91|0)?([6-9]\d{9})$/.exec(compact);
  return m ? m[1] : null;
}

const text = (min: number, max: number, label: string) =>
  z.string(`${label} is required`).trim().min(min, `${label} is required`).max(max, `${label} must be ${max} characters or fewer`);

/** Server-side rules for the public chef pre-registration form. */
export const ChefPreregistrationSchema = z.object({
  fullName: z.string("Enter your full name").trim().min(2, "Enter your full name").max(80, "Name must be 80 characters or fewer"),
  mobile: z.string("Enter your mobile number").transform((v, ctx) => {
    const n = normalizeIndianMobile(v);
    if (!n) { ctx.addIssue({ code: "custom", message: "Enter a 10-digit mobile number starting with 6, 7, 8 or 9" }); return z.NEVER; }
    return n;
  }),
  email: z.string().trim().max(254).optional().nullable()
    .transform(v => (v ? v.toLowerCase() : null))
    .pipe(z.email("Enter a valid email or leave it blank").nullable()),
  locality: text(2, 120, "Locality"),
  pincode: z.string("Enter a 6-digit PIN code").trim().regex(/^[1-9]\d{5}$/, "Enter a 6-digit PIN code"),
  city: z.enum(PREREG_CITIES, "Choose a city"),
  foodType: z.enum(PREREG_FOOD_TYPES, "Choose the food you cook"),
  cuisines: text(2, 200, "Food speciality"),
  age: z.number("Enter your age").int("Enter your age in whole years").min(18, "You must be 18 or older").max(100, "Enter an age between 18 and 100"),
  sellsHomemadeFood: z.boolean("Choose Yes or No"),
  menuItems: text(2, 500, "Food items"),
  priceRange: z.enum(PREREG_PRICE_RANGES, "Choose a price range"),
  dailyOrders: z.enum(PREREG_DAILY_ORDERS, "Choose how many orders a day"),
  workingHours: z.array(z.enum(PREREG_WORKING_HOURS, "Choose valid working hours"), "Choose at least one working time")
    .min(1, "Choose at least one working time").max(4)
    .transform(v => PREREG_WORKING_HOURS.filter(h => v.includes(h))),
  fssaiStatus: z.enum(PREREG_FSSAI, "Choose your FSSAI status"),
  fssaiNumber: z.string().trim().max(20, "Enter the 14-digit FSSAI number").optional().nullable().transform(v => v || null),
  deliveryPreference: z.enum(PREREG_DELIVERY, "Choose how customers receive orders"),
  soldOnlineBefore: z.boolean("Choose Yes or No"),
  previousPlatform: z.string().trim().max(100, "Platform name must be 100 characters or fewer").optional().nullable().transform(v => v || null),
  interest: z.enum(PREREG_INTEREST, "Choose your interest"),
  onboardingCall: z.boolean("Choose Yes or No"),
  consent: z.literal(true, "Please agree so we can contact you"),
  website: z.string().max(500).optional(),
});
export type ChefPreregistrationInput = z.output<typeof ChefPreregistrationSchema>;

/**
 * Conditional rules, checked on the raw body so they report even when other fields are wrong:
 * FSSAI number (self-declared, exactly 14 digits) only with fssaiStatus "yes"; platform name only when previously sold online.
 */
function conditionalErrors(body: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : v == null ? "" : String(v));
  const fssai = str(body.fssaiNumber);
  if (body.fssaiStatus === "yes" && !/^\d{14}$/.test(fssai)) out.fssaiNumber = "Enter your 14-digit FSSAI registration/licence number";
  if (body.fssaiStatus !== "yes" && fssai) out.fssaiNumber = "Only add an FSSAI number if you have a registration/licence";
  const platform = str(body.previousPlatform);
  if (body.soldOnlineBefore === true && !platform) out.previousPlatform = "Enter the platform name";
  if (body.soldOnlineBefore !== true && platform) out.previousPlatform = "Only add a platform name if you have sold online before";
  return out;
}

export function validatePreregistration(body: Record<string, unknown>):
  { ok: true; data: ChefPreregistrationInput } | { ok: false; fields: Record<string, string> } {
  const parsed = ChefPreregistrationSchema.safeParse(body);
  const fields = { ...(parsed.success ? {} : fieldErrors(parsed.error)) };
  for (const [k, v] of Object.entries(conditionalErrors(body))) fields[k] ??= v;
  if (!parsed.success || Object.keys(fields).length) return { ok: false, fields };
  return { ok: true, data: parsed.data };
}

/** First error message per field, for inline form messages. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

/** Quote a CSV cell and neutralise spreadsheet formulas (= + - @, plus tab/CR lead-ins). */
export function csvCell(value: unknown): string {
  let s = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  return [header, ...rows].map(r => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/** Simple fixed-window limiter: `limit` attempts per `windowMs` per key. */
export function createRateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, { count: number; start: number }>();
  return {
    allow(key: string, now = Date.now()): boolean {
      if (hits.size > 10_000) for (const [k, v] of hits) if (now - v.start > windowMs) hits.delete(k);
      const e = hits.get(key);
      if (!e || now - e.start > windowMs) { hits.set(key, { count: 1, start: now }); return true; }
      e.count += 1;
      return e.count <= limit;
    },
    reset() { hits.clear(); },
  };
}

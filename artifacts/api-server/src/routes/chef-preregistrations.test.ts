import express from "express";
import cookieParser from "cookie-parser";
import type { Server } from "node:http";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq, inArray } from "drizzle-orm";
import { db, chefPreregistrationsTable } from "@workspace/db";
import router, { preregLimiter } from "./chef-preregistrations";
import { ADMIN_COOKIE_NAME, createAdminSessionToken } from "../middleware/admin-auth";
import { csvCell, normalizeIndianMobile } from "../lib/chefPreregistration";

// Test-only mobiles in the 60000xxxxx range; every row created here is deleted in afterAll.
const run = String(Date.now() % 100000).padStart(5, "0");
const mobile = (n: number) => `6000${n}${run}`.slice(0, 10);
const used: string[] = [];
let server: Server;
let base: string;
let ipSeq = 0;

const valid = (m: string) => ({
  fullName: "Prereg Test Chef", mobile: `+91 ${m.slice(0, 5)} ${m.slice(5)}`, email: "", locality: "Test locality",
  pincode: "410206", city: "Panvel", foodType: "both", cuisines: "Test thali", age: 34, sellsHomemadeFood: true,
  menuItems: "Veg thali, poha", priceRange: "100_150", dailyOrders: "6_10", workingHours: ["evening", "morning"],
  fssaiStatus: "no", fssaiNumber: null, deliveryPreference: "pickup", soldOnlineBefore: false, previousPlatform: null,
  interest: "yes", onboardingCall: true, consent: true, website: "",
});
const post = (body: unknown, ip = `10.0.0.${++ipSeq}`) => fetch(`${base}/chef-preregistrations`, {
  method: "POST", headers: { "Content-Type": "application/json", "X-Forwarded-For": ip }, body: JSON.stringify(body),
});
const rowsFor = (m: string) => db.select().from(chefPreregistrationsTable).where(eq(chefPreregistrationsTable.mobile, m));

beforeAll(async () => {
  const app = express();
  app.use(cookieParser(), express.json(), router);
  server = await new Promise<Server>(resolve => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No port");
  base = `http://127.0.0.1:${address.port}`;
});
afterAll(async () => {
  if (used.length) await db.delete(chefPreregistrationsTable).where(inArray(chefPreregistrationsTable.mobile, used));
  await new Promise<void>((resolve, reject) => server.close(e => (e ? reject(e) : resolve())));
});
beforeEach(() => preregLimiter.reset());

describe("chef pre-registration", () => {
  it("stores a valid submission with the mobile normalised to 10 digits", async () => {
    const m = mobile(1); used.push(m);
    const r = await post(valid(m));
    expect(r.status).toBe(201);
    expect(await r.json()).toEqual({ status: "registered" });
    const [row] = await rowsFor(m);
    expect(row).toMatchObject({ mobile: m, fullName: "Prereg Test Chef", email: null, city: "Panvel", foodType: "both", consent: true });
    expect(row.sourceHost).toBeTruthy();
  });

  it("stores every new field for a full submission with FSSAI number and previous platform", async () => {
    const m = mobile(7); used.push(m);
    const r = await post({ ...valid(m), fssaiStatus: "yes", fssaiNumber: "12345678901234", soldOnlineBefore: true, previousPlatform: "  Test Platform  ",
      workingHours: ["night", "morning", "morning"], priceRange: "above_300", dailyOrders: "20_plus", deliveryPreference: "both", interest: "maybe", onboardingCall: false });
    expect(r.status).toBe(201);
    const [row] = await rowsFor(m);
    expect(row).toMatchObject({
      age: 34, sellsHomemadeFood: true, menuItems: "Veg thali, poha", priceRange: "above_300", dailyOrders: "20_plus",
      workingHours: ["morning", "night"], fssaiStatus: "yes", fssaiNumber: "12345678901234", deliveryPreference: "both",
      soldOnlineBefore: true, previousPlatform: "Test Platform", interest: "maybe", onboardingCall: false,
    });
  });

  it.each([
    ["age", { age: 17 }, "You must be 18 or older"],
    ["fssaiNumber", { fssaiStatus: "yes", fssaiNumber: null }, null],
    ["fssaiNumber", { fssaiStatus: "yes", fssaiNumber: "1234567890123" }, null],
    ["fssaiNumber", { fssaiStatus: "yes", fssaiNumber: "1234567890123a" }, null],
    ["fssaiNumber", { fssaiStatus: "no", fssaiNumber: "12345678901234" }, null],
    ["fssaiNumber", { fssaiStatus: "applied", fssaiNumber: "12345678901234" }, null],
    ["previousPlatform", { soldOnlineBefore: true, previousPlatform: "  " }, null],
    ["previousPlatform", { soldOnlineBefore: false, previousPlatform: "Some app" }, null],
    ["workingHours", { workingHours: [] }, null],
    ["workingHours", { workingHours: ["midnight"] }, null],
    ["priceRange", { priceRange: "cheap" }, null],
    ["dailyOrders", { dailyOrders: "100" }, null],
    ["fssaiStatus", { fssaiStatus: "maybe" }, null],
    ["deliveryPreference", { deliveryPreference: "courier" }, null],
    ["interest", { interest: "no" }, null],
    ["sellsHomemadeFood", { sellsHomemadeFood: "yes" }, null],
    ["onboardingCall", { onboardingCall: undefined }, null],
    ["menuItems", { menuItems: "x".repeat(501) }, null],
  ])("rejects an invalid %s (%j)", async (field, patch, message) => {
    const m = mobile(8); used.push(m);
    const r = await post({ ...valid(m), ...patch });
    expect(r.status).toBe(400);
    const fields = (await r.json()).fields;
    expect(fields[field]).toBeTruthy();
    if (message) expect(fields[field]).toBe(message);
    expect(await rowsFor(m)).toHaveLength(0);
  });

  it.each([
    ["mobile", { mobile: "12345" }],
    ["mobile", { mobile: "5123456789" }],
    ["pincode", { pincode: "012345" }],
    ["pincode", { pincode: "41020" }],
    ["fullName", { fullName: "A" }],
    ["email", { email: "not-an-email" }],
    ["city", { city: "Pune" }],
  ])("rejects an invalid %s with 400", async (field, patch) => {
    const m = mobile(2); used.push(m);
    const r = await post({ ...valid(m), ...patch });
    expect(r.status).toBe(400);
    expect((await r.json()).fields[field]).toBeTruthy();
    expect(await rowsFor(m)).toHaveLength(0);
  });

  it("rejects when consent is not given", async () => {
    const m = mobile(3); used.push(m);
    const r = await post({ ...valid(m), consent: false });
    expect(r.status).toBe(400);
    expect((await r.json()).fields.consent).toBeTruthy();
    expect(await rowsFor(m)).toHaveLength(0);
  });

  it("returns already_registered for a repeat mobile without overwriting", async () => {
    const m = mobile(4); used.push(m);
    expect((await post(valid(m))).status).toBe(201);
    const again = await post({ ...valid(`0${m}`), mobile: `0${m}`, fullName: "Someone Else" });
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual({ status: "already_registered" });
    const rows = await rowsFor(m);
    expect(rows).toHaveLength(1);
    expect(rows[0].fullName).toBe("Prereg Test Chef");
  });

  it("accepts but does not store honeypot submissions", async () => {
    const m = mobile(5); used.push(m);
    const r = await post({ ...valid(m), website: "http://spam.example" });
    expect(r.status).toBe(201);
    expect(await rowsFor(m)).toHaveLength(0);
  });

  it("rate-limits a single address after 5 attempts", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) statuses.push((await post({ consent: false }, "10.9.9.9")).status);
    expect(statuses.slice(0, 5).every(s => s === 400)).toBe(true);
    expect(statuses[5]).toBe(429);
  });

  it("requires admin sign-in for the list and CSV", async () => {
    expect((await fetch(`${base}/admin/chef-preregistrations`)).status).toBe(401);
    expect((await fetch(`${base}/admin/chef-preregistrations.csv`)).status).toBe(401);
    expect((await fetch(`${base}/admin/chef-preregistrations`, { headers: { Cookie: `${ADMIN_COOKIE_NAME}=forged.token` } })).status).toBe(401);
  });

  it("lists newest first and exports CSV for an admin", async () => {
    const token = createAdminSessionToken();
    if (!token) throw new Error("SESSION_SECRET is required for admin tests");
    const m = mobile(6); used.push(m);
    expect((await post({ ...valid(m), cuisines: "=HYPERLINK(\"x\"), \"quoted\"" })).status).toBe(201);
    const headers = { Cookie: `${ADMIN_COOKIE_NAME}=${token}` };
    const list = await fetch(`${base}/admin/chef-preregistrations`, { headers });
    expect(list.status).toBe(200);
    const rows = await list.json();
    expect(rows[0]).toMatchObject({ mobile: m, pincode: "410206", age: 34, priceRange: "100_150", workingHours: ["morning", "evening"], fssaiNumber: null });
    const csv = await fetch(`${base}/admin/chef-preregistrations.csv`, { headers });
    expect(csv.status).toBe(200);
    expect(csv.headers.get("content-type")).toContain("text/csv");
    const text = await csv.text();
    expect(text).toContain(`"'=HYPERLINK(""x""), ""quoted"""`);
    const header = text.replace(/^\uFEFF/, "").split("\r\n")[0];
    for (const h of ["Age", "Food items to sell", "Price range per meal", "Orders per day", "Preferred working hours",
      "FSSAI registration/licence", "FSSAI number (self-declared, unverified)", "How customers receive orders",
      "Previously sold online", "Previous platform", "Interest in joining", "Available for onboarding discussion",
      "Currently prepares homemade food for selling"]) expect(header).toContain(h);
    // Values are written as readable labels, not stored codes.
    expect(text).toContain("₹100–₹150");
    expect(text).toContain("Morning (7–11 AM); Evening (3–7 PM)");
    expect(text).toContain("Customer pickup");
    expect(text).toContain("Yes, definitely");
  });
});

describe("helpers", () => {
  it("normalises Indian mobiles", () => {
    expect(normalizeIndianMobile("+91 98200 12345")).toBe("9820012345");
    expect(normalizeIndianMobile("09820012345")).toBe("9820012345");
    expect(normalizeIndianMobile("5820012345")).toBeNull();
  });
  it("guards CSV cells against formulas and quotes", () => {
    expect(csvCell("-1+2")).toBe("'-1+2");
    expect(csvCell("@cmd")).toBe("'@cmd");
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell(null)).toBe("");
  });
});

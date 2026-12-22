import { createHash } from "node:crypto";
import { and, eq, lte, or, isNull, sql } from "drizzle-orm";
import { ReplitConnectors } from "@replit/connectors-sdk";
import { db, marketProfiles as p } from "@workspace/db";
import { logger } from "./logger";

const connectors = new ReplitConnectors();
/** Minutes to wait after each failed attempt. The long steps outlast a used-up daily quota. */
const backoff = [5, 30, 360, 1440];
const APP_URL = "https://app.cooknextdoor.ai";

/** Email is off until the Resend connector is attached and EMAIL_FROM is set. */
const sender = () => process.env.EMAIL_FROM?.trim() || null;

const EMAIL = /^[^\s@<>(),;:"\\[\]]+@[^\s@<>(),;:"\\[\]]+\.[^\s@<>(),;:"\\[\]]{2,}$/;
/** Returns the cleaned address, "" for blank, or null when it isn't a valid address. */
export function cleanEmail(value: string): string | null {
  const email = value.trim();
  if (!email) return "";
  return email.length <= 254 && EMAIL.test(email) ? email : null;
}

// The address is not verified, so the message never repeats text the customer typed.
const lines = [
  "Welcome to Cook Next Door. Your account is ready.",
  "Find home cooks near you, order their homemade food and collect it from their kitchen. You pay the cook in cash at pickup.",
];
const ignore = "You got this email because this address was added to a new Cook Next Door account. If that wasn't you, you can ignore it.";
export const welcomeMessage = {
  subject: "Welcome to Cook Next Door",
  text: `${lines.join("\n\n")}\n\nSee what's cooking: ${APP_URL}\n\n${ignore}`,
  html: `<div style="background:#FAF6EC;padding:24px;font-family:Arial,sans-serif;color:#2B211C"><div style="max-width:480px;margin:auto;background:#fff;border:1px solid #E6DEC9;border-radius:16px;padding:28px">`
    + `<h1 style="font-size:22px;margin:0 0 16px">Welcome to Cook Next Door</h1><p style="line-height:1.5">Your account is ready.</p><p style="line-height:1.5">${lines[1]}</p>`
    + `<p style="margin:24px 0"><a href="${APP_URL}" style="background:#B4532A;color:#fff;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:bold">See what's cooking</a></p>`
    + `<p style="font-size:12px;color:#6E6157;line-height:1.5">${ignore}</p></div></div>`,
};

async function send(userId: string, to: string, from: string): Promise<"sent" | "failed" | "retry"> {
  const key = createHash("sha256").update(`${userId}:${to}`).digest("hex");
  const res = await connectors.proxy("resend", "/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": `welcome-${key}` },
    body: JSON.stringify({ from, to: [to], ...welcomeMessage }),
  });
  if (res.ok) return "sent";
  logger.warn({ status: res.status }, "Welcome email was not accepted");
  // 400 and 422 mean this message can never be sent. Anything else may be setup or quota.
  return res.status === 400 || res.status === 422 ? "failed" : "retry";
}

/** The next-attempt time doubles as the lease deadline while sending. */
export async function sendWelcomeEmail(userId: string) {
  const from = sender();
  if (!from) return;
  try {
    const [row] = await db.update(p).set({
      welcomeStatus: "sending", welcomeAttempts: sql`${p.welcomeAttempts} + 1`,
      welcomeNextAttemptAt: sql`now() + interval '10 minutes'`,
    }).where(and(eq(p.userId, userId), or(
      and(eq(p.welcomeStatus, "due"), or(isNull(p.welcomeNextAttemptAt), lte(p.welcomeNextAttemptAt, sql`now()`))),
      and(eq(p.welcomeStatus, "sending"), lte(p.welcomeNextAttemptAt, sql`now()`)),
    ))).returning();
    if (!row) return;
    const lease = and(eq(p.userId, userId), eq(p.welcomeStatus, "sending"), eq(p.welcomeAttempts, row.welcomeAttempts));
    if (!row.email) {
      // The customer removed the address first. A later address can still get the welcome.
      await db.update(p).set({ welcomeStatus: null, welcomeAttempts: 0, welcomeNextAttemptAt: null }).where(lease);
      return;
    }
    let outcome: "sent" | "failed" | "retry" = "retry";
    try { outcome = await send(userId, row.email, from); }
    catch { logger.warn({ attempt: row.welcomeAttempts }, "Welcome email interrupted"); }
    const delay = backoff[row.welcomeAttempts - 1];
    const retry = outcome === "retry" && !!delay;
    await db.update(p).set({
      welcomeStatus: retry ? "due" : outcome === "sent" ? "sent" : "failed",
      welcomeNextAttemptAt: retry ? sql`now() + ${delay} * interval '1 minute'` : null,
    }).where(lease);
  } catch { logger.error("Welcome email update failed; sweep will recover"); }
}

export async function sweepWelcomeEmails() {
  if (!sender()) return;
  try {
    const rows = await db.select({ userId: p.userId }).from(p).where(and(
      or(eq(p.welcomeStatus, "due"), eq(p.welcomeStatus, "sending")),
      or(isNull(p.welcomeNextAttemptAt), lte(p.welcomeNextAttemptAt, sql`now()`)),
    )).limit(20);
    for (const row of rows) await sendWelcomeEmail(row.userId);
  } catch { logger.error("Could not sweep welcome emails; will retry"); }
}

export function startWelcomeEmailSweep() {
  void sweepWelcomeEmails();
  setInterval(() => void sweepWelcomeEmails(), 60_000).unref();
}

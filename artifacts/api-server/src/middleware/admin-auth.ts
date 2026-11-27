import { Request, Response, NextFunction } from "express";
import { createHmac, timingSafeEqual } from "crypto";

const COOKIE_NAME = "cnd_admin_session";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

function getSessionSecret(): string | null {
  return process.env.CHEF_SESSION_SECRET || process.env.SESSION_SECRET || null;
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export function createAdminSessionToken(): string | null {
  const secret = getSessionSecret();
  if (!secret) return null;
  const exp = String(Date.now() + SESSION_TTL_MS);
  return `${exp}.${sign(exp, secret)}`;
}

export function verifyAdminSessionToken(token: unknown): boolean {
  const secret = getSessionSecret();
  if (!secret || typeof token !== "string") return false;
  const dot = token.indexOf(".");
  if (dot <= 0) return false;
  const exp = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!/^\d+$/.test(exp) || Number(exp) < Date.now()) return false;
  return safeEqual(sig, sign(exp, secret));
}

export function verifyAdminCredentials(
  adminId: string,
  password: string,
): { ok: boolean; configured: boolean } {
  const expectedId = process.env.ADMIN_ID;
  const expectedPassword = process.env.ADMIN_PASSWORD;
  if (!expectedId || !expectedPassword) {
    return { ok: false, configured: false };
  }
  const idOk = safeEqual(adminId, expectedId);
  const passwordOk = safeEqual(password, expectedPassword);
  return { ok: idOk && passwordOk, configured: true };
}

export const ADMIN_COOKIE_NAME = COOKIE_NAME;
export const ADMIN_SESSION_TTL_MS = SESSION_TTL_MS;

const MAX_ATTEMPTS = 10;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const loginAttempts = new Map<string, { count: number; windowStart: number }>();

export function checkLoginRateLimit(ip: string): boolean {
  const now = Date.now();
  if (loginAttempts.size > 10_000) {
    for (const [key, entry] of loginAttempts) {
      if (now - entry.windowStart > ATTEMPT_WINDOW_MS) loginAttempts.delete(key);
    }
  }
  const entry = loginAttempts.get(ip);
  if (!entry || now - entry.windowStart > ATTEMPT_WINDOW_MS) {
    loginAttempts.set(ip, { count: 1, windowStart: now });
    return true;
  }
  entry.count += 1;
  return entry.count <= MAX_ATTEMPTS;
}

export function clearLoginRateLimit(ip: string): void {
  loginAttempts.delete(ip);
}

export function adminCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_TTL_MS,
    path: "/",
  };
}

export function requireAdminAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const token = req.cookies?.[COOKIE_NAME];
  if (!verifyAdminSessionToken(token)) {
    res.status(401).json({ error: "Admin sign-in required" });
    return;
  }
  next();
}

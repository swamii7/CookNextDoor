import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { pool } from "@workspace/db";
import { getAuth as clerkGetAuth } from "@clerk/express";
import type { Request, RequestHandler } from "express";

const scrypt = promisify(scryptCallback);
export const TEST_COOKIE = "cnd_test_session";
export const testAuthEnabled = () => process.env.TEST_AUTH_ENABLED === "true"
  && process.env.NODE_ENV !== "production" && process.env.REPLIT_DEPLOYMENT !== "1";
export type TestUser = { id: string; loginId: string; name: string; role: "chef" | "customer" };
declare global { namespace Express { interface Request { testAuthUser?: TestUser; } } }
export const hashToken = (value: string) => createHash("sha256").update(value).digest("hex");
export const newToken = () => randomBytes(32).toString("base64url");
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = await scrypt(password, salt, 64) as Buffer;
  return `${salt}:${hash.toString("hex")}`;
}
export async function verifyPassword(password: string, encoded: string) {
  const [salt, hex] = encoded.split(":");
  if (!salt || !hex || !/^[a-f0-9]{128}$/.test(hex)) return false;
  const actual = await scrypt(password, salt, 64) as Buffer;
  return timingSafeEqual(actual, Buffer.from(hex, "hex"));
}
export function allowedTestOrigins() {
  return [process.env.REPLIT_DEV_DOMAIN, process.env.REPLIT_EXPO_DEV_DOMAIN]
    .filter((v): v is string => !!v).map(v => `https://${v}`);
}
export const sessionToken = (req: Request): string | undefined => {
  const authorization = req.get("authorization");
  // Never let a stale test cookie override an explicit Clerk bearer.
  if (authorization) return authorization.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
  const cookie: unknown = req.cookies?.[TEST_COOKIE];
  return (typeof cookie === "string" && /^[A-Za-z0-9_-]{43}$/.test(cookie) ? cookie : undefined);
};
export const testSessionMiddleware: RequestHandler = async (req, res, next) => {
  try {
    if (testAuthEnabled()) {
      const token = sessionToken(req);
      if (token) {
        // Cookie-authenticated writes across the whole API need CSRF protection,
        // not only the login/logout routes. Native bearer requests are not ambient.
        if (!req.get("authorization") && !["GET", "HEAD", "OPTIONS"].includes(req.method)
          && !allowedTestOrigins().includes(req.get("origin") ?? "")) {
          res.status(403).json({ error: "Origin not allowed." });
          return;
        }
        const result = await pool.query(
          `SELECT a.user_id AS id, a.login_id AS "loginId", a.name, a.role
           FROM test_auth_sessions s JOIN test_auth_accounts a ON a.user_id=s.user_id
           WHERE s.token_hash=$1 AND s.expires_at>now()`, [hashToken(token)]);
        req.testAuthUser = result.rows[0];
      }
    }
    next();
  } catch (error) { next(error); }
};
// Existing authorization checks retain their ownership/chef checks. No client-provided ID is trusted.
export function getAuth(req: Request): { userId: string | null } {
  if (testAuthEnabled() && req.testAuthUser) return { userId: req.testAuthUser.id };
  try { return { userId: clerkGetAuth(req).userId }; }
  catch { return { userId: null }; }
}
export async function consumeLoginAttempt(key: string, limit: number) {
  const result = await pool.query(
    `INSERT INTO test_auth_attempts (key,attempts,resets_at) VALUES ($1,1,now()+interval '15 minutes')
     ON CONFLICT (key) DO UPDATE SET
       attempts=CASE WHEN test_auth_attempts.resets_at<=now() THEN 1 ELSE test_auth_attempts.attempts+1 END,
       resets_at=CASE WHEN test_auth_attempts.resets_at<=now() THEN now()+interval '15 minutes' ELSE test_auth_attempts.resets_at END
     RETURNING attempts`, [hashToken(key)]);
  return result.rows[0].attempts <= limit;
}

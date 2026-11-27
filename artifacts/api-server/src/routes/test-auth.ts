import { Router, type IRouter } from "express";
import { pool } from "@workspace/db";
import { LoginTestAccountBody, GetTestAuthSessionResponse } from "@workspace/api-zod";
import { TEST_COOKIE, allowedTestOrigins, consumeLoginAttempt, hashToken, newToken, sessionToken, testAuthEnabled, verifyPassword } from "../lib/test-auth";

const router: IRouter = Router();
const cookieOptions = { httpOnly: true, secure: true, sameSite: "none" as const, path: "/", maxAge: 8 * 60 * 60 * 1000 };
router.use("/auth/test", (_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
router.get("/auth/test/session", (req, res) => {
  res.json(GetTestAuthSessionResponse.parse({ enabled: testAuthEnabled(), user: req.testAuthUser ?? null }));
});
router.use("/auth/test", (req, res, next) => {
  if (!testAuthEnabled()) { res.status(404).json({ error: "Test login is unavailable." }); return; }
  const origin = req.get("origin");
  // Native clients have no Origin. Browser writes must come from our preview hosts.
  if ((origin && !allowedTestOrigins().includes(origin)) || (!origin && req.get("sec-fetch-site") === "cross-site")) {
    res.status(403).json({ error: "Origin not allowed." }); return;
  }
  if (req.method === "POST" && !req.is("application/json")) {
    res.status(400).json({ error: "JSON required." }); return;
  }
  next();
});
router.post("/auth/test/login", async (req, res): Promise<void> => {
  const input = LoginTestAccountBody.safeParse(req.body);
  if (!input.success) { res.status(400).json({ error: "Enter a login ID and password." }); return; }
  const loginId = input.data.loginId.trim().toLowerCase();
  const ipAllowed = await consumeLoginAttempt(`ip:${req.ip}`, 60);
  const accountAllowed = await consumeLoginAttempt(`account:${loginId}`, 10);
  if (!ipAllowed || !accountAllowed) { res.status(429).json({ error: "Too many attempts. Try again in 15 minutes." }); return; }
  const result = await pool.query("SELECT user_id AS id,login_id AS \"loginId\",name,role,password_hash FROM test_auth_accounts WHERE login_id=$1", [loginId]);
  const account = result.rows[0];
  // Dummy work prevents a cheap username-existence timing oracle.
  const valid = await verifyPassword(input.data.password, account?.password_hash ?? `${"0".repeat(32)}:${"0".repeat(128)}`);
  if (!account || !valid) { res.status(401).json({ error: "Incorrect login ID or password." }); return; }
  const old = sessionToken(req);
  if (old) await pool.query("DELETE FROM test_auth_sessions WHERE token_hash=$1", [hashToken(old)]);
  await pool.query("DELETE FROM test_auth_sessions WHERE expires_at<=now()");
  const token = newToken();
  await pool.query("INSERT INTO test_auth_sessions (token_hash,user_id,expires_at) VALUES ($1,$2,now()+interval '8 hours')", [hashToken(token), account.id]);
  const user = { id: account.id, loginId: account.loginId, name: account.name, role: account.role };
  if (input.data.client !== "native") res.cookie(TEST_COOKIE, token, cookieOptions);
  res.json(GetTestAuthSessionResponse.parse({ enabled: true, user, token: input.data.client === "native" ? token : null }));
});
router.post("/auth/test/logout", async (req, res): Promise<void> => {
  const token = sessionToken(req);
  if (token) await pool.query("DELETE FROM test_auth_sessions WHERE token_hash=$1", [hashToken(token)]);
  res.clearCookie(TEST_COOKIE, { ...cookieOptions, maxAge: undefined });
  res.status(204).end();
});
export default router;

import { Router } from "express";
import { createHash, timingSafeEqual } from "node:crypto";
import { clerkClient } from "@clerk/express";
import { CheckReviewLoginBody, ReviewLoginBody } from "@workspace/api-zod";
import { consumeLoginAttempt } from "../lib/test-auth";

/**
 * App Review demo sign-in. Apple's reviewers can't receive our SMS or email codes, so one
 * Clerk account, named by REVIEW_LOGIN_EMAIL, signs in with the fixed REVIEW_LOGIN_CODE.
 * Both are server secrets; with either unset the route is off.
 */
const router = Router();
const norm = (s: string) => s.trim().toLowerCase();
const digest = (s: string) => createHash("sha256").update(s).digest();
function config() {
  const email = process.env.REVIEW_LOGIN_EMAIL?.trim();
  const code = process.env.REVIEW_LOGIN_CODE?.trim();
  return email && code && code.length >= 6 ? { email: norm(email), code } : null;
}

router.post("/review-login/check", (req, res) => {
  const p = CheckReviewLoginBody.safeParse(req.body);
  const c = config();
  res.json({ reviewer: !!(c && p.success && norm(p.data.email) === c.email) });
});

router.post("/review-login", async (req, res) => {
  const c = config();
  if (!c) { res.status(503).json({ error: "Demo sign-in isn't available." }); return; }
  const allowed = await consumeLoginAttempt(`review-ip:${req.ip}`, 10) && await consumeLoginAttempt("review-login", 100);
  if (!allowed) {
    res.status(429).json({ error: "Too many attempts. Wait 15 minutes and try again." });
    return;
  }
  const p = ReviewLoginBody.safeParse(req.body);
  const ok = p.success && norm(p.data.email) === c.email && timingSafeEqual(digest(p.data.code.trim()), digest(c.code));
  if (!ok) { res.status(401).json({ error: "Incorrect code. Check it and try again." }); return; }
  const { data: users } = await clerkClient.users.getUserList({ emailAddress: [c.email], limit: 1 });
  const user = users[0];
  if (!user) { res.status(503).json({ error: "Demo sign-in isn't available." }); return; }
  const token = await clerkClient.signInTokens.createSignInToken({ userId: user.id, expiresInSeconds: 300 });
  res.json({ ticket: token.token });
});

export default router;

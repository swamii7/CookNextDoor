import { Router } from "express";
import { RequestMobileSmsCodeBody, VerifyMobileSmsCodeBody } from "@workspace/api-zod";

export const SMS_SETUP_MESSAGE = "SMS sign-in is not available yet. Use email sign-in while SMS setup is completed.";
const router = Router();
router.use("/auth/mobile/sms", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});
router.get("/auth/mobile/sms/status", (_req, res) => {
  res.json({ enabled: false, message: SMS_SETUP_MESSAGE });
});
// Intentionally fail closed. Connecting a provider must also implement challenge
// expiry, distributed rate limits, verified account linking and session issuance.
// Never match an unverified profile phone to a Clerk user or mint a test session.
router.post("/auth/mobile/sms/request", (req, res) => {
  if (!RequestMobileSmsCodeBody.safeParse(req.body).success) {
    res.status(400).json({ code: "INVALID_PHONE", error: "Enter a valid +91 mobile number." });
    return;
  }
  res.status(503).json({ code: "SMS_NOT_CONFIGURED", error: SMS_SETUP_MESSAGE });
});
router.post("/auth/mobile/sms/verify", (req, res) => {
  if (!VerifyMobileSmsCodeBody.safeParse(req.body).success) {
    res.status(400).json({ code: "INVALID_CODE", error: "Enter a valid mobile number and six-digit code." });
    return;
  }
  res.status(503).json({ code: "SMS_NOT_CONFIGURED", error: SMS_SETUP_MESSAGE });
});
export default router;

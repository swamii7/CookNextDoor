---
name: Stripe publishable/secret key account mismatch
description: Why the Stripe Payment Element can silently never mount, and how keys are sourced in this project
---

Rule: `STRIPE_PUBLISHABLE_KEY` (env var in .replit) must belong to the SAME Stripe account as the `STRIPE_TEST_API_KEY` secret. The account is encoded in the key itself: `pk_test_51<ACCT>...` / verify secret side with `GET https://api.stripe.com/v1/account`.

**Why:** In July 2026 checkout broke with the Payment Element staying blank forever (button stuck on loading, zero inputs in the Stripe iframe, no console error). Cause: `STRIPE_PUBLISHABLE_KEY` was from a stale account while the secret key (and the Replit Stripe connector) were `acct_1Tr049...`. Elements cannot load a PaymentIntent created under a different account and fails silently.

**How to apply:** If the Payment Element never mounts / `stripe.confirmPayment` says "elements should have a mounted Payment Element", first compare the account prefix of the served publishable key (`GET /api/stripe/config`) against the secret key's account. Fix by copying the publishable key from the Stripe connector (`listConnections('stripe')` → `settings.publishable`). Note: env keys take priority over the connector in `stripeClient.ts`, so both env values must stay in sync with each other.

Related hard-won UI fix: keep the Pay button disabled until `<PaymentElement onReady>` fires and wrap `stripe.confirmPayment` in try/catch — fast clicks before mount otherwise throw an unhandled rejection (vite error overlay).

---
name: Stripe account env override
description: How the app chooses between the user's own Stripe account and the Replit Stripe connector
---

The app runs against the user's own Stripe test account via env override, NOT the Replit Stripe connector.

**Rule:** `STRIPE_TEST_API_KEY` (secret) + `STRIPE_PUBLISHABLE_KEY` (shared env var) take priority over the connector in `getStripeCredentials`. Both must be from the same Stripe account; boot fails fast if the publishable key is missing while the secret is set.

**Why:** The user wanted their own Stripe account, but updating the Replit Stripe connector connection did not take effect — it kept returning the old account's keys. The env override was the reliable path.

**How to apply:** To switch Stripe accounts, update both env values (rotate via requestEnvVar for the secret). To go back to the connector, delete `STRIPE_TEST_API_KEY`. The managed webhook re-registers itself on boot against whichever account is active. Old account's synced rows remain in the `stripe.*` schema (harmless).

**Update (July 2026):** The secret key's account now matches the Replit connector account, and `STRIPE_PUBLISHABLE_KEY` had gone stale (different account), which silently broke the Payment Element — see [stripe-key-account-mismatch.md](stripe-key-account-mismatch.md). The pk was re-synced from the connector. The account priority rule above still holds.

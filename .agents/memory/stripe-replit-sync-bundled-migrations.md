---
name: stripe-replit-sync migrations no-op when bundled
description: Why runMigrations can log success but create no tables in esbuild-bundled servers
---

`stripe-replit-sync`'s `runMigrations` loads its `.sql` migration files from disk relative to the package directory. When the api-server is bundled with esbuild into `dist/index.mjs`, that relative path resolves inside `dist/`, no migration files are found, and `runMigrations` logs "Finished migrations" while applying **zero** migrations — the `stripe` schema stays empty and later calls fail with `relation "stripe.accounts" does not exist`.

**Why:** silent no-op is indistinguishable from success in the logs; only checking `information_schema.tables` reveals it.

**How to apply:** the permanent fix is in the api-server build script: after esbuild, copy the package's `migrations` dir (located via `require.resolve("stripe-replit-sync")`) into `dist/migrations`, and fail the build if no `.sql` files landed there. This makes `runMigrations` work identically in dev and production. (Fallback for a one-off: run migrations from an unbundled Node script at the workspace root.)

Related quirks learned in the same integration:
- The Stripe connector's settings keys are `secret` / `publishable` (not `secret_key` / `publishable_key`); read both defensively.
- Server-side `paymentIntents.confirm` on PIs created with automatic payment methods requires a `return_url` (or `allow_redirects: 'never'` at creation).
- Webhook must be the authoritative settlement path (`payment_intent.succeeded` → mark order paid, validating metadata orderId + amount + currency); the client confirm endpoint is only a reconciliation fallback.

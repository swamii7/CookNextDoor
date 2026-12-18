---
name: Clerk on replit.app domains
description: User-owned Clerk decision and external production domain restrictions.
---

**Rule:** Use the user's own external Clerk account, not Replit-managed Clerk.

**Why:** The user explicitly requested their own Clerk account and authorized replacing disposable test accounts. Do not revert to managed Clerk merely to resolve configuration issues.

**How to apply:** External production keys are restricted to the instance's configured domain and fail on unrelated preview hosts. Use matching external development keys for previews; production needs the user's verified custom domain and appropriate production keys. Never bypass origin restrictions or silently migrate existing user IDs.

The user subsequently requested test ID/password logins without Clerk while credentials are unavailable.

**Why:** They need customer and chef testing without waiting for Clerk or SMS setup.

**How to apply:** Keep these local test identities distinct from real Clerk accounts, explicitly development-only, and authenticated with server-verified passwords and revocable sessions. This temporary testing exception does not authorize production password login, account impersonation, or real paid ordering.
- Phone app publish build no longer requires CLERK_PUBLISHABLE_KEY (no Clerk keys are set as of 2026-12-05); without it sign-in is unavailable, matching the website.

Keep the generic Clerk publishable key out of production key selection.

**Why:** The owner reported that a stale deployment value for the www subdomain kept winning when the production-only override was unavailable at build time.

**How to apply:** When rotating the public fallback, keep the web build and API runtime aligned and check the built bundle without a live override.

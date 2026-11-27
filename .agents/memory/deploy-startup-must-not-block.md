---
name: Deploy startup must not block on external init
description: Why the api-server listens before Stripe/DB init and how a blocked port sinks deploys
---

On Replit autoscale deployments, the artifact process must open its port within ~60s or the deploy fails ("not all artifact ports opened within timeout", healthcheck 500s). Any awaited external initialization before `app.listen` (DB migrations, Stripe webhook registration, network calls) can sink the entire publish.

**Why:** a deploy failed with logs stopping at "Initializing Stripe schema..." — startup awaited `initStripe()` before `listen`, and in production the (broken, see bundled-migrations note) migration step stalled past the port timeout.

**How to apply:** keep `app.listen` first; run external init in the background with exponential backoff + jitter retries and clear per-step logging. `/api/healthz` must stay a static 200 with no dependency on init state. Also: `helium` DATABASE_URL is the dev-only database; production gets its own Neon DB automatically — verify prod state with the database skill's `environment: "production"` queries, not by assuming dev and prod share data.

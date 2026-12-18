# Clerk configuration: read-only audit (14 Dec 2026)

Nothing was changed. No key values are recorded here, only whether each one is set and its prefix. For the published app, the evidence comes from the public JS bundle and the API's response headers, because production-only deployment secrets can't be read from the workspace.

## Setup type
- **Manual (external) Clerk, not Replit's built-in Clerk integration.** The Replit Clerk status check returns `unknown` with dashboard access `unavailable`. It does not report a managed tenant.
- The keys are not in workspace secrets. Production evidently has them as deployment secrets/env vars (see below).
- The Replit Auth pane message "root domain is already in use by a Replit app" comes from the managed-Clerk flow. It does not apply to this external setup.

## Variables used by the code
| Variable | Used by | Purpose |
|---|---|---|
| `CLERK_PUBLISHABLE_KEY` | Website build, API server, Expo dev and publish build | Single source key. `vite.config.ts` injects it as `import.meta.env.VITE_CLERK_PUBLISHABLE_KEY`. Expo `dev` script and `scripts/build.js` copy it to `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`. |
| `CLERK_SECRET_KEY` | API server | `app.ts` enables `clerkMiddleware` only when both CLERK_PUBLISHABLE_KEY and CLERK_SECRET_KEY are set. It is also used by `scripts/seedTestAccounts.ts`. |
| `VITE_CLERK_PUBLISHABLE_KEY` | Website (`src/lib/auth.tsx`, `App.tsx`) | Read in the browser. Comes from the define above or from a directly set VITE_ var. |
| `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` | Expo (`lib/auth.tsx`, `app/_layout.tsx`) | Derived from CLERK_PUBLISHABLE_KEY at dev/build time. Not set separately. |
| `EXPO_PUBLIC_CLERK_PROXY_URL` | Expo `scripts/build.js` | Hard-coded to `''`. |
| `VITE_CLERK_PROXY_URL` | Nothing in source | Present in the production bundle (see below), but the code ignores it. |
| `TEST_AUTH_ENABLED` / `VITE_TEST_AUTH_ENABLED` / `EXPO_PUBLIC_TEST_AUTH_ENABLED` | All three | `true` turns on local test ID/password logins instead of Clerk. |

Other `CLERK_*` names found by search (CLERK_JWT_KEY, CLERK_API_URL, CLERK_DOMAIN, CLERK_IS_SATELLITE, CLERK_PROXY_URL, CLERK_TELEMETRY_*, etc.) appear only inside Clerk SDK bundles. None of them is set.

## Set / unset
| Variable | Development (workspace) | Production deployment |
|---|---|---|
| CLERK_PUBLISHABLE_KEY | unset | **set, pk_live**. Inferred: the live API runs `clerkMiddleware`, which requires it, and the website bundle carries a pk_live key. |
| CLERK_SECRET_KEY | unset | **set**. Inferred: the live API returns `x-clerk-auth-status: signed-out` headers, so the middleware is active. Prefix not observable, presumably sk_live. |
| VITE_CLERK_PUBLISHABLE_KEY | unset | **set, pk_live** (in the live bundle) |
| VITE_CLERK_PROXY_URL | unset | **set to `/api/__clerk`**, but unused by the code |
| EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY | unset (derived, and the source is empty) | n/a (store builds take it from CLERK_PUBLISHABLE_KEY at build time) |
| TEST_AUTH_ENABLED | `true` (development env var) | unset → bundle has `VITE_TEST_AUTH_ENABLED: "false"` |

Development therefore runs with test logins only, with no Clerk. Production runs Clerk with a live key.

## Proxy / domain / satellite
- **Proxy:**
  - Website `App.tsx`: `clerkProxyUrl = undefined`.
  - Expo `_layout.tsx`: `clerkProxyUrl = undefined`; `build.js`: `EXPO_PUBLIC_CLERK_PROXY_URL = ''`.
  - API: `clerkProxyMiddleware.ts` (`/api/__clerk`) exists but is **not mounted** in `app.ts`. `GET https://cooknextdoor.replit.app/api/__clerk/v1/environment` returns 404.
  - So no proxy is in use, even though production sets VITE_CLERK_PROXY_URL.
- **Domain / satellite:** none configured (no `domain`, `isSatellite`, or `CLERK_DOMAIN`).
- **The live pk_live key's Frontend API host is `clerk.www.cooknextdoor.ai`.** The Clerk production instance is registered for **www.cooknextdoor.ai**, not the root domain.
  - DNS: `clerk.www.cooknextdoor.ai` → frontend-api.clerk.services, and `accounts.www.cooknextdoor.ai` → accounts.clerk.services. Both exist.
  - `https://clerk.www.cooknextdoor.ai/v1/environment` gets **no HTTPS connection** (curl status 000). The likely cause is that Clerk has not yet issued the certificate for that host. This matches the live `failed_to_load_clerk_js` error.
  - The DNS records the user was given for the root domain (`clerk.cooknextdoor.ai`, `accounts.cooknextdoor.ai`, DKIM/clkmail) belong to a **different** Clerk domain setup. `clerk.cooknextdoor.ai/v1/environment` returns 200, but the live key does not point there.

## Published deployment domains
`getDeploymentInfo` reports autoscale, public, us-east1:
- Primary URL: **https://www.cooknextdoor.ai**
- Additional URL: **https://CookNextDoor.replit.app**
- **Root `cooknextdoor.ai` is not linked.** Its A record points to Replit (34.111.179.208), but it returns HTTP 404. Only www is attached to this deployment.

Note: the production build sets `VITE_CHEF_SIGNUP_HOSTS = cooknextdoor.ai,www.cooknextdoor.ai`. On **www.cooknextdoor.ai**, which is the primary URL and the Clerk domain, the site renders only the chef pre-registration form. Customer sign-in on www therefore never shows the Clerk UI. On CookNextDoor.replit.app, the pk_live key is restricted to cooknextdoor.ai domains and Clerk fails to load.

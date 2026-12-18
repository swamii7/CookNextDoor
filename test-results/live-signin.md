# Live sign-in — 15 December 2026, 10:35 UTC

Site: https://app.cooknextdoor.ai

- Main bundle `/assets/index-Bma00ud9.js`: HTTP 200. One distinct Clerk publishable key, first 30 characters `pk_live_Y2xlcmsud3d3LmNvb2tuZX`, for `clerk.www.cooknextdoor.ai`.
- Literal `sk_live`: not found in that bundle.
- `/sign-in`: HTTP 200. After 8 seconds on each of two signed-out browser loads, the page was blank. No Clerk form, inputs or phone option rendered.
- Console capture on the second load: `Clerk: Failed to load Clerk JS (code="failed_to_load_clerk_js")` (unhandled rejection). First-load console capture was unavailable. No login attempted.
- `GET /api/healthz`: HTTP 200, `{"status":"ok"}`.

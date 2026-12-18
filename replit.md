# [Project name]

_Replace the heading above with the project's name, and this line with one sentence describing what this app does for users._

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

_Populate as you build — short repo map plus pointers to the source-of-truth file for DB schema, API contracts, theme files, etc._

## Architecture decisions

_Populate as you build — non-obvious choices a reader couldn't infer from the code (3-5 bullets)._

## Product

_Describe the high-level user-facing capabilities of this app once they exist._

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Chef pre-registration (`/join-as-chef`, admin list + CSV on `/admin`): set the website env var `VITE_CHEF_SIGNUP_HOSTS` to a comma-separated list of hostnames (e.g. `chefs.example.com,www.chefs.example.com`). On those hosts the website renders ONLY the pre-registration form at every path (no customer header/cart/nav). Empty by default. It is a build-time Vite variable, so republish after changing it. Helper: `artifacts/cooknextdoor/src/lib/chef-signup-host.ts`.

- Chef registrations Google Sheet: when `CHEF_PREREG_SHEET_ID` is set (production env only), the API rewrites the "Registrations" tab of that spreadsheet from the `chef_preregistrations` table after every new registration, at startup, and every 5 min, via the Google Sheets connector. Keep it unset in development so test rows never overwrite the real sheet. The sheet is view-only output; edits there are overwritten. Code: `artifacts/api-server/src/lib/chefPreregSheet.ts`.

- DoorDash webhooks: `POST /api/doordash/webhook` needs `DOORDASH_WEBHOOK_SECRET` set (secret) and the same value configured as the Basic-auth password (or Bearer token) on the webhook subscription in the DoorDash Developer Portal. Without it, the route rejects everything with 401 and courier tracking falls back to 30s polling on the order page.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details

# Kitchen-unavailable UX — development sync

Workspace `main` at verification: `b88ed6a55ec2e42c995414c2cd608f285e07a57c` (GitHub `swamii7/CookNextDoor` main). Tracked files matched exactly before writing this report. No implementation changes or publication.

| Check | Result |
| --- | --- |
| Fetch and switch to GitHub main, verify SHA and tracked files | PASS |
| `pnpm install` | PASS |
| `pnpm --filter @workspace/db run push` | PASS — verified `public.kitchen_alerts` in development |
| API Server restart | PASS — `/api/healthz` HTTP 200 |
| Website restart | PASS — `/` HTTP 200 |
| `pnpm run typecheck:libs` | PASS |
| `pnpm --filter @workspace/cooknextdoor run typecheck` | PASS |
| `pnpm --filter @workspace/cooknextdoor-mobile run typecheck` | PASS |
| `pnpm --filter @workspace/api-server run typecheck` | PASS |
| `cd artifacts/api-server && npx vitest run src/lib/kitchen-alerts.test.ts` | PASS — 4/4 |

Before publishing: this GitHub snapshot lacks the prior workspace’s legal pages, production Clerk fallback, chef registration spreadsheet sync, production settings in `.replit` and Nominatim queue. The previous workspace is preserved on local branch `backup/pre-kitchen-sync-98d5797` (commit `98d5797da73284fbad68a4add804911ba15a8394`). No production database changes were made.

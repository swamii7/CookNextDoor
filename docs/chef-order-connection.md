# Shared chef order integration

This branch supplies the consumer/backend half of the Business mobile connection. It is stacked on the existing accept-only/preparation-message change. Review both; do not merge, publish or migrate automatically.

## Release prerequisites

1. Use the consumer project's existing Clerk tenant, environment and approved chef ownership mapping. Do not provision a second tenant or add a runtime test-login bypass.
2. Review and apply `lib/db/migrations/20261204-order-connection.sql` only to the approved development/staging environment first. No production migration has been run.
3. Regenerate via `pnpm --filter @workspace/api-spec run codegen`, then run focused checks below.
4. Configure exact HTTPS browser client origins through `MARKETPLACE_CLIENT_ORIGINS` when needed. Native bearer requests do not have browser Origin. Do not weaken `allowedTestOrigins()` or development test-auth safeguards.
5. Supply the Business app the same environment's public client configuration and marketplace origin (without `/api`). Follow managed Clerk's existing build/proxy forwarding; a copied production publishable key is not a substitute for development configuration.
6. Verify actual Clerk sign-in and approved kitchen access, then create a consumer test order and accept it in Business. The signed-in cross-app demonstration remains blocked until this staging environment is available. Nothing is live merely because this branch exists.

## Operations

The `chef-connection.yaml` overlay adds `/api/market/chef/connection`, paginated `/chef/orders`, `/test-orders/:id/accept`, versioned `/chef/delivery`, and `/order-events`. Routes are mounted inside existing authenticated `/market` handling. Chef IDs and event recipients come from verified identity, never imported selectors or arbitrary subscription rooms.

New order, update and acceptance transactions persist recipient-scoped events atomically. Sorted recipient-counter locks guarantee commit-safe cursor ordering without a global order lock. Repeated acceptance returns current authority without duplicating history, customer notifications or events. Delivery choices are separate from kitchen-hours JSON and require `expectedRevision`.

Event responses are long-polled for at most 25 seconds; idle indexed checks run at 500 ms intervals. Each response has at most 100 events. Replay keeps roughly 2,000–2,999 events per actor; retention gaps and impossible cursors request a snapshot. Boundaries are four waiters per actor, 256 per instance, and ten pooled DB connections per API instance. This is a modest initial setup, not million-request certification.

The consumer web/native order views invalidate authoritative queries on events. Native focus/app-state and browser visibility changes pause subscriptions and reconcile when resumed; existing periodic polling remains a fallback. There are no background push notifications.

Supported orders remain **test mode only**: no paid checkout, actual fulfilment, courier bookings, payouts, stock reservations or automatic completion. Customer-collection semantics of historical test orders are unchanged by the new chef partner-Pick-up preference.

## Verification

Run against development only:

```sh
pnpm --filter @workspace/api-spec run codegen
pnpm --filter @workspace/api-server run typecheck
RUN_ORDER_CONNECTION_TESTS=1 pnpm --filter @workspace/api-server exec vitest run \
  src/routes/order-connection.integration.test.ts src/lib/order-event-sync.test.ts
```

The ten API tests create/drop a uniquely named private PostgreSQL schema, never the existing public consumer schema. Test identity headers are mocked only within Vitest, not accepted by this feature at runtime. Seven transport tests check retry/cursor/deduplication/cancellation/protocol behaviour.

Observed in isolated development: **17/17 passed**, **438 ms** placement-to-chef-event latency with two simultaneous identical placement attempts (one order/event). This is not a production load benchmark. Both consumer clients and backend type-checked. Actual shared-Clerk signed-in UI is not yet verified.

The broader existing backend suite assumes the consumer public schema; do not run schema pushes against another app's database to make it pass.

## Before scaling

Define peak requests/second and active foreground sessions. Exercise multi-instance delivery and reconnect storms in staging, monitor p95 latency/errors/429s and budget aggregate DB pool capacity. Replace repeated per-waiter checks with broker/coalesced wakeups while keeping durable committed events and permission checks.

The event log is not a permanent audit log. Include recipient event/head records and chef delivery settings in the existing authorised account-deletion process. No new automatic deletion or production data changes are introduced here.

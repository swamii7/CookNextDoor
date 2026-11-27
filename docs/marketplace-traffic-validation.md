# Marketplace traffic protections

## Scope and limits

These changes bound the test-marketplace histories and reduce card traffic. They do
not establish launch capacity, concurrent-user throughput, or million-user readiness.
Real payments, stock, courier fulfilment, and mobile development are unchanged.

- Order, review, support and favourite histories return `{items,nextCursor}`.
  Default page size is 25; the maximum is 50. IDs are exclusive descending cursors,
  not authorization tokens. Every non-admin history also filters by current owner.
- Customer active/past and chef status tabs filter on the server before pagination.
  Text search is explicitly labelled as page-local. Older support orders can be
  linked by their number; order detail checks reviews by order ID, not the first page.
- Analytics aggregates in PostgreSQL by IST service date, independently of history
  pages. A request spans at most 366 days and returns at most 366 daily rows and five
  top dishes. CSV uses these same aggregates. All values remain explicitly test-only.
- Public kitchen cards coalesce requests over 20 ms, deduplicate kitchen IDs and
  split into groups of at most 50. Favourite membership checks also batch by user
  and by 50 dish IDs. Missing/failed kitchens remain explicit errors.
- Availability is fresh for 60 seconds and polls at most once per minute per
  subscribed query. React Query disables background polling in hidden tabs. History
  polls only its first page; older pages refresh on navigation/focus. No history
  automatically downloads every page.

## Shared write protection

PostgreSQL advisory transaction locks serialize each hashed user/action counter,
including requests handled by different servers. Database time defines fixed
minute/day windows; there is one row per user/action, not a new row per request.
No raw account IDs or message contents are included in quota-monitoring events.

| Operation | Per minute | Per UTC day |
| --- | ---: | ---: |
| All order/support/review write attempts (including invalid attempts) | 120 | 6,000 |
| New test order | 6 | 50 |
| New support case | 5 | 20 |
| Support reply | 15 | 150 |
| New review | 10 | 50 |
| Review reply/report | 15 | 150 |
| Order update | 60 | 1,000 |

Operation quotas commit atomically with successful writes; failed business
validation rolls them back. The broader attempt budget commits independently.
Order idempotency is checked before the new-order quota: retrying an already
created order still succeeds when that operation's quota is exhausted. It remains
subject to the generous attempt budget, so unlimited retry floods are not exempt.
Support message/review audit histories cap at 100 entries, with a clear instruction
to contact support or open a referenced case rather than silently truncating data.

Rejected requests return HTTP 429, `Retry-After` seconds, and a readable retry
message consumed by existing UI error/toast components. Structured warning events
use `event=market_write_limited`, `action`, hashed `actor`, `window`, `retryAfter`.
Operators can group these by action/window and compare HTTP 429 counts to successful
requests. Normal server request logs also retain status and response time. These
starting thresholds need adjustment from observed launch traffic; no external
alerting service or monitoring dashboard has been configured by this task.
Database failures fail closed through the standard error response.

## Reproducible verification

Run after applying the Drizzle schema (`pnpm --filter @workspace/db push`):

```sh
pnpm --filter @workspace/api-spec run codegen
pnpm --filter @workspace/api-server typecheck
pnpm --filter @workspace/cooknextdoor typecheck
pnpm --filter @workspace/api-server exec vitest run \
  src/routes/marketplace.integration.test.ts \
  src/routes/market-scale.integration.test.ts \
  src/lib/kitchen-batch.test.ts
```

The PostgreSQL integration fixture creates and cleans up 10,000 synthetic orders,
1,000 support cases, 1,000 reviews and 200 favourites, plus an unrelated customer's
order. Its checks include:

- 25-row pages, exclusive cursors, no overlap, owner/role isolation, malformed and
  overlarge page requests, and old review/favourite lookups.
- An exact full-ledger aggregate of 10,000 orders / 5,000 completed /
  5,000 cancelled, ₹1,250,000 food value and ₹10,000 customer fees.
- `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` for customer and chef order/review
  queries and customer support. Checks index-backed plans returning only 26 rows
  (the extra row determines next-page availability), with bounded filtered rows,
  and verifies the owner/cursor indexes exist. A dominant owner can reasonably use
  the primary-key index backwards; tests do not force a particular planner choice.
- Two independent HTTP listeners concurrently sharing the same database quota:
  eight support attempts yield five successes and three 429s. Another user is
  unaffected. Daily reset and exhausted-quota order retries are covered.
- Kitchen batching with 150 card lookups / 75 distinct IDs makes exactly two
  calls, containing 50 and 25 IDs, rather than 150 individual requests.

These are functional and query-bound checks on a local synthetic fixture, not
production load benchmarks. Larger multi-tenant datasets, production latency,
connection-pool saturation and sustained load require separate measurements.

## Sustained application-load benchmark

The separate harness in `artifacts/api-server/load/` measures real HTTP responses
from the marketplace and dish routers, backed by real PostgreSQL queries and
transactions. Run from the repository root:

```sh
bash scripts/market-load.sh
node scripts/summarize-market-load.mjs
```

Prerequisites: installed workspace dependencies and PostgreSQL 16's `initdb`,
`pg_ctl`, and `createdb` on PATH. Do not run as root. The runner **does not accept a
target URL**. It creates a fresh cluster in a private `/tmp/cnd-load.*` directory,
listens on a Unix socket only, pushes the current schema into that empty database,
and overrides the database URL only for its child processes. It never reads or
copies customer records. The HTTP server binds to loopback on an ephemeral port.
The cluster is stopped and removed on normal completion, failure, or handled
interrupt. An uncatchable machine/process kill may leave a temporary directory;
check that its PostgreSQL process has stopped before removing it.

`LOAD_SECONDS=10 bash scripts/market-load.sh` is a smoke run only. The default
uses **60 seconds per sustained stage**, at 30, 100, and 300 offered requests/sec,
for each of two distributions. Each distribution also gets a 10-second warmup at
20 requests/sec and a 15-second burst at 100 requests/sec. Full results including
warmups are written to `generated-artifacts/market-load/results.json` (overwritten
on each run and excluded from Git/deployment). A failed run may contain partial
results; require the final passing Vitest result and all ten phases.
The summary command writes `generated-artifacts/market-load/summary.md`, evaluates
the provisional gates below, and refuses incomplete reports. Smoke-duration
stages cannot receive a passing capacity gate even if their latency looks good.

### Workload and assumptions

- Fresh fixture per distribution: 100 approved kitchens, 1,000 published dishes,
  2,000 customer identities, 100,000 historical test orders over 90 service dates,
  10,000 reviews, 10,000 support cases, and 20,000 favourites. Order amounts and
  payloads are synthetic, not sampled customer data.
- Uniform: evenly spread historical orders and rotating customer/chef reads.
  Concentrated: 50% of historical orders at five kitchens; 80% of orders at
  400 customers. Reads similarly favour five kitchens and 400 customers.
  These are plausible planning scenarios, **not measured Mumbai demand**.
- Sustained mix: 20% dish catalogue (alternating all 1,000 dishes and a
  500-dish cuisine filter), 20% 20-kitchen availability batches, 40% histories
  (order/support/review/favourite, customer and some chef order reads, first
  and cursor pages), 15% 90-day chef aggregates, 5% new support writes.
- Write bursts: 80% support creation across four hot actors, 20% history reads.
  Both real attempt and successful-operation quotas run unchanged; 429s are
  expected here. Their exact count varies with the database minute boundary.
  This tests shared quota/transaction contention, **not all order/review write
  paths, checkout, stock contention, courier dispatch, or payment throughput**.
- Fixed deterministic scheduling makes the tenant mix repeatable. Arrivals are
  open-loop (not slowed to match responses), with at most 200 outstanding requests.
  Excess arrivals count as dropped, never disappear from the overload report.
  Ten-second request timeouts count as errors; no automatic retries.
- Response bodies are consumed and checked for the expected shape/bounds.
  HTTP/network/JSON/shape failures count separately from valid 429s, which must
  have a positive `Retry-After`. Latency includes body consumption and validation.
  Per-family p50/p95, successful-response p95, quota-response p95, status/error
  rates, achieved throughput, outstanding requests, dispatch lateness and
  event-loop delay are retained.
- The application pool keeps its default maximum of ten connections. Every
  20 ms the harness samples busy connections and queued waiters, reporting busy
  p95, waiter p95/max, and fraction of samples with all connections busy.
  These are sampled indicators, not precise per-query connection-wait times.
- PostgreSQL keeps durability enabled, 128 MB shared buffers, and 40 maximum
  connections. The application, load generator, and database share this development
  machine. Metadata records Node/PostgreSQL versions, visible CPU/memory and Linux
  cgroup ceilings; visible host resources are not necessarily reserved resources.

### Interpretation and provisional gates

Before interpreting results, use these **engineering test gates**, not contractual
SLAs: successful-response p95 ≤500 ms for browsing/writes, ≤250 ms for history,
≤1,000 ms for analytics; unexpected error rate <1%; normal-load quota rate <1%;
zero dropped arrivals; dispatch-lag p95 <100 ms; pool fully busy in <10% of samples.
Warmups and intentional abuse bursts are not eligible for a normal-traffic pass.
Use the lowest passing sustained rate across both distributions as a conservative
tested operating point, not the largest offered rate as an advertised capacity.
If no rate passes, report that explicitly; do not invent a safe capacity.

The harness bypasses Clerk token verification **inside Vitest only**. It does not
load the application startup jobs or production HTTP middleware, proxy, TLS,
browser assets, CDN, external APIs or multiple worker pools. Logging is suppressed
to avoid flooding the report with expected quota warnings. Consequently this is
an isolated application-route load measurement, not a production launch sign-off.
Successful requests/sec cannot be converted directly into concurrent users or
registered users. Longer soak tests and deployment-like staging measurements are
needed before adopting operational admission limits.

See [the measured benchmark report](marketplace-load-results.md) for the actual
run, limits and observed bottlenecks.

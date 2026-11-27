# Marketplace sustained-load results — 27 October 2026

## Decision

**30 requests/second is the conservative tested operating point for this local
workload; 100 requests/second is the highest tested rate that passed in both
tenant distributions. 300 requests/second failed.** No rates between 100 and 300
were measured. These are request rates, not concurrent-user counts or production
admission limits. This does not establish million-user capacity or authorize a
Mumbai launch.

The benchmark completed all ten phases in 415.58 seconds. Six sustained phases
ran for 60 seconds each, plus two 10-second warmups and two 15-second write bursts.
There were 55,000 offered requests, 49,718 dispatched responses, 5,282 dropped
arrivals at overload, 2,340 intentional quota rejections, and no unexpected
HTTP/network/response-validation failures among dispatched requests.

The measured workload, synthetic tenant distributions, explicit latency/error/
saturation gates, reproduction commands and safety boundaries are in
[marketplace-traffic-validation.md](marketplace-traffic-validation.md).

## Environment and reproducibility

- Started `2026-10-27T13:18:44.947Z`; Node v24.22.1; PostgreSQL 16.10, x86_64.
- Disposable local PostgreSQL cluster, no TCP listener; no production/customer
  database reads or writes. The cluster was removed after the run.
- Intel Xeon Platinum 8581C; cgroup CPU ceiling `800000 / 100000` (8 CPU-equivalents);
  cgroup memory ceiling 16 GiB. These ceilings are not dedicated resource guarantees.
- One Express route server, application pool maximum 10. PostgreSQL maximum 40
  connections, 128 MB shared buffers, normal durability enabled.
- Load generator and app share one Node process; database and other development
  tooling share the machine. A type-check and an unsuccessful preview screenshot
  attempt occurred during the run. This is not a clean dedicated-machine result.
- Each distribution starts with 100 kitchens, 1,000 dishes, 2,000 synthetic
  customer identities, 100,000 orders, 10,000 reviews, 10,000 support cases and
  20,000 favourites. The dataset is intentionally small enough for local caching.
- Authentication is synthetic inside Vitest; external auth, startup/background
  jobs, application-wide logging/middleware, proxy/TLS and external services are
  excluded. No app runtime code, quota thresholds or production settings changed.

Reproduce with `bash scripts/market-load.sh`, then
`node scripts/summarize-market-load.mjs`. Raw per-phase metrics and the generated
summary are in `generated-artifacts/market-load/`; those transient outputs are
excluded from Git and deployment. This document retains the measured results.

## Sustained traffic

Errors and quotas below use **dispatched requests** as the denominator. Drops are
separate offered arrivals that exceeded the 200-outstanding-request guard.
Completed throughput includes response body consumption. All normal-load
responses were successful; successful p95 therefore equals overall p95 here.

| Distribution | Offered req/s | Completed req/s | p50 ms | p95 ms | Errors | Quotas | Dropped / offered | Gate |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| Uniform | 30 | 30.01 | 1.69 | 24.35 | 0% | 0% | 0 / 1,800 | Pass |
| Uniform | 100 | 100.01 | 3.30 | 45.98 | 0% | 0% | 0 / 6,000 | Pass |
| Uniform | 300 | 252.04 | 623.13 | 1,302.23 | 0% | 0% | 2,731 / 18,000 (15.17%) | Fail |
| Concentrated | 30 | 30.02 | 1.37 | 25.91 | 0% | 0% | 0 / 1,800 | Pass |
| Concentrated | 100 | 99.98 | 2.56 | 42.55 | 0% | 0% | 0 / 6,000 | Pass |
| Concentrated | 300 | 254.84 | 615.96 | 1,296.82 | 0% | 0% | 2,551 / 18,000 (14.17%) | Fail |

### Per-family latency: p50 / p95 in milliseconds

Each family had 0% unexpected errors and 0% quota rejections in these sustained
phases. Browsing combines dish catalogues and kitchen batches; history combines
order, support, review and favourite histories. Writes are support-case creation,
not checkout or stock allocation.

| Distribution | Offered req/s | Browsing | History | Analytics | Support writes |
|---|---:|---:|---:|---:|---:|
| Uniform | 30 | 6.23 / 26.62 | 1.27 / 2.29 | 4.82 / 7.76 | 3.92 / 6.21 |
| Uniform | 100 | 13.68 / 54.54 | 0.98 / 5.83 | 4.29 / 7.69 | 3.30 / 5.13 |
| Uniform | 300 | 616.24 / 687.39 | 602.85 / 1,128.38 | 1,215.14 / 1,322.42 | 1,331.56 / 1,441.39 |
| Concentrated | 30 | 11.14 / 24.71 | 1.04 / 1.97 | 13.61 / 33.82 | 3.03 / 4.62 |
| Concentrated | 100 | 12.51 / 45.56 | 0.91 / 3.80 | 13.99 / 42.75 | 3.31 / 5.68 |
| Concentrated | 300 | 609.94 / 672.44 | 596.06 / 1,134.46 | 1,217.88 / 1,345.52 | 1,306.34 / 1,394.38 |

### Pool saturation and load-generator health

Pool observations were sampled every 20 ms; blocked event-loop time can delay
sampling, so fractions describe observed samples rather than exact wall time.

| Distribution | Offered req/s | Busy connections p95 / 10 | Waiters p95 / max | Fully busy samples | Dispatch lag p95 ms | Event-loop p95 ms | Peak outstanding |
|---|---:|---:|---:|---:|---:|---:|---:|
| Uniform | 30 | 0 | 0 / 0 | 0% | 0.49 | 29.74 | 2 |
| Uniform | 100 | 1 | 0 / 0 | 0% | 17.40 | 35.19 | 11 |
| Uniform | 300 | 10 | 181 / 189 | 99.46% | 57.72 | 85.13 | 200 |
| Concentrated | 30 | 1 | 0 / 0 | 0% | 0.47 | 29.82 | 2 |
| Concentrated | 100 | 2 | 0 / 0 | 0% | 14.71 | 32.83 | 10 |
| Concentrated | 300 | 10 | 182 / 188 | 99.24% | 56.74 | 82.25 | 200 |

## Write bursts and quota rejection

Each burst offered 100 requests/sec for 15 seconds: 1,200 support writes across
four actors and 300 history requests. No arrivals dropped, no unexpected errors
occurred, and all history requests succeeded. Every quota rejection had a valid
positive `Retry-After` and a readable error. No pool waiters were observed.

| Distribution | Writes accepted | HTTP 429s / writes | Write p50 / p95 ms | Successful-write p95 ms | Rejected-write p95 ms | History p95 ms |
|---|---:|---:|---:|---:|---:|---:|
| Uniform | 40 | 1,160 / 1,200 (96.67%) | 2.03 / 3.42 | 4.70 | 3.38 | 2.06 |
| Concentrated | 20 | 1,180 / 1,200 (98.33%) | 1.45 / 2.67 | 3.06 | 2.65 | 1.91 |

The uniform burst crossed a fixed-minute quota boundary, permitting two sets of
five support writes per actor; the concentrated burst did not. Exact rejection
counts are consequently timing-dependent. Fast rejected requests are **not**
evidence of successful-write capacity. This exercises the real shared PostgreSQL
attempt/operation quotas but does not establish multi-process scaling.

## Observed limits and bottleneck interpretation

1. **The ten-connection pool queues heavily at 300 offered req/s.** Approximately
   180 requests wait for a connection at p95 and the outstanding-work guard drops
   14–15% of offered traffic. All four request families fail their latency gates.
   The absence of HTTP 500s does not make this a passing stage.
2. **Concentrated analytics cost more even below overload.** At 100 req/s,
   analytics p95 rises from 7.69 ms to 42.75 ms with the same total order count.
   Per-chef ledger size matters; the prior one-owner functional fixture could not
   establish multi-tenant traffic limits.
3. **Catalogue reads remain unbounded.** The real `/dishes` handler returns all
   matching dishes: 1,000 or 500 in this fixture. It performs mapping/validation
   and JSON serialization for each row. This is a concrete scaling risk and a
   candidate contributor to event-loop and pool pressure, not a proven exclusive
   root cause. This run did not collect query-level wait times or CPU profiles.
4. **Shared-generator effects limit interpretation.** At overload, app plus
   generator consumed about 71–72 CPU seconds per 60-second phase, with event-loop
   p95 around 82–85 ms. A separate generator is needed to isolate server capacity.
   Do not increase the connection pool merely because the queue is long: doing so
   can move contention into PostgreSQL without improving response time.

## Operational recommendation and remaining evidence

Use 30 req/s only as a conservative starting workload for future staging runs.
The measured headroom to 100 req/s is encouraging but is not a capacity promise.
Avoid adopting 250 req/s from achieved overload throughput: it came with dropped
arrivals and unacceptable latency. No configuration changes were made to enforce
these rates.

Before converting this into a launch admission limit, repeat from a separate
generator against deployment-like **non-production** staging, with real auth
verification, logging/background jobs, larger tenant ledgers, longer soaks and
multiple runs. Include order creation/idempotent retries and same-kitchen
contention using the non-payment test marketplace only. Keep payments/couriers
disabled. This is application validation, not the separate AWS hosting/cost study.

## Verification

- Full isolated benchmark: passed capture/completion assertions, all ten phases.
  A passing harness means measurements completed; the two 300 req/s stages still
  failed the performance gates.
- Benchmark-specific TypeScript check:
  `pnpm --filter @workspace/api-server exec tsc -p load/tsconfig.json --noEmit` passed.
- Shell syntax and production-mode refusal checks passed; summary generation
  passed; no disposable PostgreSQL process remained.
- The existing broad `tsconfig.test.json` check still reports pre-existing
  unrelated errors; that repair belongs to the existing type-check task.
- The unchanged web preview could not be captured (HTTP response failure).
  This task changed no application UI or runtime route behavior; the benchmark
  verified the exercised routes through real loopback HTTP responses.

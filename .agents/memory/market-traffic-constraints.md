---
name: Marketplace traffic protection rationale
description: Why shared quotas use PostgreSQL and what synthetic validation can establish.
---
Keep marketplace write limits shared across workers, and keep a generous attempt
budget separate from successful-operation quotas. Successful idempotent order
retries must not consume new-order quota.

**Why:** Test-marketplace traffic needed abuse protection without adding a separate
infrastructure dependency; PostgreSQL already provides cross-worker atomicity.
A successful-operation-only limit would leave invalid-request floods unrestricted.

**How to apply:** Preserve this distinction if replacing the limiter backend.
Tune thresholds from real activity instead of treating initial thresholds as
business policy. Synthetic history/query-plan checks establish bounded requests,
not million-user capacity or production throughput.

Treat co-located load-generator saturation separately from application/database
capacity. Retain offered arrivals, dropped arrivals, dispatch lateness and
successful-response latency alongside quota rejection latency.

**Why:** Fast 429 responses and a generator that slows down under load can make an
overloaded service appear healthy. Local route tests deliberately omit external
authentication, network latency and production background work.

**How to apply:** Use isolated measurements as conservative test operating points;
require deployment-like staging evidence before turning them into launch limits.

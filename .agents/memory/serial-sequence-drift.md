---
name: Serial sequence drift from explicit-id seeds
description: Seeding rows with explicit ids leaves Postgres serial sequences stale, breaking the first runtime insert.
---

Rule: any script that inserts rows with explicit `id` values into a serial/identity column must resync the sequence afterward (`setval(pg_get_serial_sequence(...), MAX(id))`) for every affected table.

**Why:** The seed script inserted chefs/dishes with explicit ids after `TRUNCATE ... RESTART IDENTITY`, leaving sequences at 1. The first real user insert (chef application) failed with a PK collision — surfaced only during e2e testing, as a 500 on submit.

**How to apply:** When adding seed data or new tables with explicit-id inserts, add a matching setval. If a prod/dev DB was seeded before the fix, run setval manually there too.

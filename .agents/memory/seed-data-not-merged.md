---
name: Seed data does not merge from task agents
description: Why the app showed empty data after a task merge, and how seeding must be handled
---

Task agents run in isolated environments with their own database. When their work
merges, only code and schema changes come across — the post-merge step runs a schema
push but NOT any data. Any rows a task agent inserted into its local DB are lost.

**Symptom:** app builds and routes fine but shows empty states ("No dishes found"),
`/api/*` returns `200 []`, and the dev/prod DB is empty despite the feature being
"done".

**Why:** databases are per-environment; merges move files, not table rows.

**How to apply:** ship seed/demo data as a committed, idempotent script in the repo
(not just runtime inserts), so it survives merges and can re-seed prod. Watch for
app-level assumptions the seed must satisfy (e.g. a frontend hardcoding the
logged-in user/chef id — that record must exist with that id).

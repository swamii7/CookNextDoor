---
name: Chef registrations Google Sheet
description: Why the registrations sheet is a full rewrite mirror and production-only.
---
The Google Sheet of chef pre-registrations is a mirror of the database, rewritten whole on each sync; the DB stays the source of truth.
**Why:** a full rewrite is idempotent, so failed or missed syncs self-heal on the next one with no outbox column; dev and prod would otherwise overwrite each other's rows in one sheet.
**How to apply:** set the sheet ID env var only in production; to test in dev, point a one-off run at the sheet and resync afterwards. Share access by sharing the Google Sheet (Viewer), not admin credentials.

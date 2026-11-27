---
name: Monorepo lib rebuild
description: Why artifact typecheck shows phantom missing-export errors after editing a shared lib.
---

Rule: after adding/changing exports or schema in a `@workspace/*` lib (e.g. `lib/db`), run `pnpm -w run typecheck:libs` (tsc --build) BEFORE `pnpm --filter <artifact> run typecheck`.

**Why:** artifacts consume libs via built declaration files (project references). New exports (tables, types) are invisible until the lib's `.d.ts` is rebuilt, producing misleading TS2305 "has no exported member" errors even though the source is correct.

**How to apply:** whenever a downstream typecheck fails with TS2305 for a symbol you just added to a lib, rebuild libs first, then re-run the artifact typecheck.

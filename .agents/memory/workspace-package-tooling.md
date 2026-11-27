---
name: Workspace package tooling limitations
description: Package installation callback cannot target pnpm workspace packages.
---

The package installation callback rejects command flags and empty package lists; its root-level pnpm add also fails the workspace-root guard.

**Why:** Package updates in this monorepo must target the owning workspace, rather than accidentally installing a duplicate root dependency.

**How to apply:** Follow the package-management skill first. If its callback cannot perform a scoped install, use a targeted pnpm workspace command and inspect the manifest and lockfile diff. Do not disable the workspace-root guard globally.

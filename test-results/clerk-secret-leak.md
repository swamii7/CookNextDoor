# Clerk configuration and exposure check — 2026-12-15

- Removed VITE_CLERK_PUBLISHABLE_KEY from shared configuration. Verified the supplied CLERK_PUBLISHABLE_KEY is production-only; development test-login configuration was preserved. No sk_live marker remains in the current .replit. Restarted development services only.
- GitHub swamii7/CookNextDoor is **public**. Reviewed all 14 distinct commits reachable from 3 branches (0 tags). A single distinct .replit version was present, without the sk_live marker. No evidence the affected line reached those commits. Deleted or rewritten history and external copies cannot be ruled out.
- Local Git history **does** contain the affected line. Rotate the exposed Clerk secret immediately, store the replacement only as the server-side CLERK_SECRET_KEY secret, and revoke the old key. Do not push local history containing it. No history was rewritten.
- Local artifacts/cooknextdoor/dist: 39 files checked, 0 containing the literal sk_live marker. This does not cover previous builds or live assets.
- No GitHub push or publication performed. No secret values included in this report.

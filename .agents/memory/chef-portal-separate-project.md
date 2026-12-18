---
name: Chef portal as a separate project
description: User's decision on where the chef portal app lives and how it connects to this project.
---

**Rule:** The chef portal lives only in the separate Replit project "Cook Next Door Business" (decided 2026-11-30). On 2026-11-30 the user said "keep only customer portal": chef screens were removed from both the website and the phone app here. This project still owns the API server and database, including all chef API routes.

**Why:** The user said a separate project is easier for them as a developer. They also asked for a one-time chef data export file rather than a live sync.

**How to apply:**
- Do not re-add chef UI here.
- Keep chef API routes working and backward-compatible, because the Business project depends on them.
- The operator admin page stays on the website at /admin.
- Old chef notification links fall back to home (website) or the notifications list (app).
- Giving the Business project a website on its own address requires adding that address to CORS here.

**Rule:** Cook Next Door Business is also called Chef Connect. Keep customer and chef notification audiences separate even for the same Clerk account.

**Why:** The owner specified that one phone number can be both chef and customer. A Clerk ID alone does not identify the intended app.

**How to apply:** Preserve app-specific device routing and test both roles against a single identity when changing order notifications.

**Rule:** The owner identified `swamii7/CookNextDoorBusiness` as the Business repository and requires chef name, kitchen name, valid phone, pickup address and map location for profile saves.

**Why:** The Business repository's default branch has historically held an older preview, while `android-live-orders` contains the connected app.

**How to apply:** Verify the active branch before editing. Do not substitute a city centre for a missing pickup location.

# Mobile OTP — 0.0.7 (Android 7)

GitHub `swamii7/CookNextDoor` main verified: `b5035d7ae2523036322251eb088a413cf0e44bf8`.

Changed under `artifacts/cooknextdoor-mobile/`:
- `app.json`: version bump.
- `app/(auth)/sign-in.tsx`, `app/(auth)/verify-phone.tsx`, `lib/phoneAuth.ts`: +91 validation, Clerk phone_code sign-in and new-user signup, 6-digit verification, 30-second resend, errors and activation.
- `app/(auth)/email-sign-in.tsx`, `app/(auth)/sign-up.tsx`, `lib/auth.tsx`: retained email, hid Google, restricted test auth to development.

Mobile and API pnpm typechecks passed. Mocked Clerk flow checks passed for both branches, cooldown, resend, stale requests and errors. No live SMS or native session test. Production Clerk listed phone_code but reported native API off and email/password required. No website/API edits, native builds or deployment.

## Passwordless follow-up — 0.0.7 (Android 7) unchanged

Verified main: af944c0f5523f5adece7ad1c2ce1252660933381

- artifacts/cooknextdoor-mobile/app/(auth)/email-sign-in.tsx
- artifacts/cooknextdoor-mobile/app/(auth)/sign-in.tsx
- artifacts/cooknextdoor-mobile/app/(auth)/verify-phone.tsx
- artifacts/cooknextdoor-mobile/app/(auth)/sign-up.tsx
- artifacts/cooknextdoor-mobile/app/(tabs)/account.tsx
- artifacts/cooknextdoor-mobile/lib/phoneAuth.ts
- artifacts/cooknextdoor-mobile/lib/emailAuth.ts

Phone-only signup and phone sign-in; existing accounts can sign in with email_code. Old signup links redirect to phone. Google stays hidden. Missing signup requirements show a restart action.

Mobile and API typechecks passed. Mocked checks passed for email first factor, unknown email, missing phone signup requirements, and version. Production Clerk now reports required phone, optional email/password, both code methods enabled, native API off. No live OTP or native session test, build, or publish.

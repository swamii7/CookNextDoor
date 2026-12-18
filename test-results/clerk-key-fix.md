Production now sets `CLERK_LIVE_PUBLISHABLE_KEY` for `clerk.cooknextdoor.ai`; no `sk_` strings remain in `.replit`.
Vite and API Clerk middleware prefer the live key, then `CLERK_PUBLISHABLE_KEY`, then an empty string; development settings are unchanged.
Website and API typechecks passed, as did key priority and fallback checks. Not published; live sign-in remains unverified with the new configuration.

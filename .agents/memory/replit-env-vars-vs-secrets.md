---
name: Replit env vars vs secrets (.replit exposure)
description: setEnvVars writes plaintext into version-controlled .replit; sensitive values must use requestEnvVar instead.
---

# setEnvVars writes to version-controlled `.replit` — never use it for secrets

`setEnvVars({ environment: "shared" | ... })` in the code-execution sandbox writes the
key/value **in plaintext** into the `[userenv.*]` section of `.replit`, which is committed
to version control. Anything sensitive (signing secrets, passcodes, API keys) placed there
is leaked and will be flagged by security code review.

**Why:** `.replit` is a tracked project file. Env vars are for non-sensitive config only
(ports, feature flags, non-secret IDs like a fixed `CHEF_ID`). True secrets live in the
Replit Secrets store, which is *not* committed.

**How to apply:**
- For secrets, you cannot set the value programmatically. Use `requestEnvVar({ requestType: "secret", keys: [...] })`
  which pauses and asks the user to enter them in the Secrets panel.
- If you already leaked a value via `setEnvVars`, you must both `deleteEnvVars` it (removes
  it from `.replit`) **and** rotate the value (generate a fresh one) because the old one is
  compromised in git history.
- Server code should fail closed when a required secret is absent (return 503 / refuse to
  sign) rather than falling back to an insecure default.

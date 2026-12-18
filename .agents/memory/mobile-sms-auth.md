---
name: Mobile SMS authentication
description: Owner’s provider and sign-in preferences for mobile
---
Use the owner's external Clerk for phone OTP instead of a separate SMS provider. Use email codes only for existing accounts. Require phone signup, omit passwords, and defer Google.

**Why:** The owner superseded the SMS deferral with “create sign in with mobile otp for now later we will think of google sign”.

**How to apply:** Do not infer account ownership from unverified profile numbers. The owner specified required phone and optional email/password in production. Confirm native API access before assuming device sign-in works.

---
name: Deferred mobile SMS authentication
description: Mobile OTP preparation is authorized, but SMS provider and live authentication are deferred.
---
The user wants mobile SMS OTP sign-in, with the SMS provider integrated later.

**Why:** The user explicitly said to make the system change now and integrate the SMS provider later.

**How to apply:** Keep the prepared phone flow disabled until delivery, challenge validation, abuse controls, verified account linking, and session issuance are implemented together. Preserve existing login access in the meantime. Do not treat an unverified profile phone as proof of ownership, or use a fixed OTP to unblock native testing.

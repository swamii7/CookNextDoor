---
name: Nearby-chef notification scope
description: Delivery-channel and availability semantics for customer area alerts.
---

Keep automatic website alerts distinct from the existing email/mobile contact waitlist. The current delivery scope is a one-time in-app notification, not an email, SMS or browser push.

**Why:** There is no connected external notification provider. Saving a contact must not be presented as successfully sending an external alert.

**How to apply:** Define available as an approved nearby chef with published food in stock, using discovery’s 15 km radius and approximate chef coordinates. Empty search/cuisine results and failed availability requests are not evidence that all nearby kitchens are unavailable. Future external delivery needs explicit consent, delivery retries and an unsubscribe path.

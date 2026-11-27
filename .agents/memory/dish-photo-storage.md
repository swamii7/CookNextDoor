---
name: Dish photo storage trust boundary
description: Why verified dish photos must not retain a client-writable upload destination.
---

Validate chef uploads before exposing them, and publish an immutable copy rather than serving the signed upload destination.

**Why:** A signed PUT remains usable after verification. Publishing that same path lets a client replace a checked image with unchecked bytes. Pin validation and copying to the same storage generation.

**How to apply:** Require chef ownership when attaching uploads, keep source upload URLs private, and serve only verified final objects. Removing/replacing a photo changes the dish reference; cleanup must never delete an object still referenced by a dish or historical order.

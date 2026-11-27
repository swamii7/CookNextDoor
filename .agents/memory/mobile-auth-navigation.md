---
name: Mobile auth navigation lifecycle
description: Account isolation must not remount the Expo root navigator.
---
Keep the root navigator mounted while authentication and account-scoped cart storage resolve.

**Why:** Remounting an ancestor on identity changes, or replacing navigator children with a cart-loading spinner, reset signed-in deep links to the first declared screen instead of the requested chef/account route. Removing a key on the Stack alone was insufficient because the cart provider also remounted its children.

**How to apply:** Isolate cached data and cart state by owner without keying an ancestor of navigation. During asynchronous cart hydration expose an empty, non-writable cart until the matching owner loads; never persist a previous owner's state under a new owner's key.

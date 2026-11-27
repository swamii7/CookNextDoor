---
name: CookNextDoor
description: Full-stack home-chef marketplace app — durable conventions and decisions.
---

- Demo/no-auth by design: current chef and default customer identity are hardcoded in the frontend. A follow-up covers real accounts — don't treat the hardcoded identity as a bug.
- Order pricing is authoritative on the SERVER, computed from submitted items only; the client must not compute or trust its own totals for persistence. After creating an order, render the returned totals.
  **Why:** keeps pricing consistent and tamper-resistant across customer/chef views.
- Money amounts (fees, discounts) are stored/returned as POSITIVE numbers; the UI applies the minus sign. Don't gate a discount row on a negative value.
- Frontend uses generated react-query hooks. Always use the generated `getXQueryKey(...)` helpers for BOTH reads and invalidations — never hand-roll custom query keys, or mutation invalidations silently no-op and the UI won't refresh.
  **Why:** a review caught chef pages reading with custom keys while invalidating generated keys, so status/menu changes didn't refetch.

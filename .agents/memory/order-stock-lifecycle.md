---
name: Order stock lifecycle
description: How dish stock is reserved/released across payment, decline, and expiry — invariants any change must preserve.
---
Stock is decremented at order creation (payment still pending). It is returned by exactly one of:
- the abandoned-order sweep (pending >1h → paymentStatus "expired", restock, in one transaction), or
- a chef decline (guarded not-yet-declined update + restock in one transaction; skips restock if already "expired").

**Why:** double-restock or settle-after-expire corrupts inventory; a code review found race conditions when these were plain read-then-update.
**How to apply:** every payment/status transition must be a conditional DB update (`WHERE status = expected`) with side effects (restock, notifications) driven only by the winning update. Payment settlement only flips "pending" → "paid"; "expired" and "declined" are terminal.

## Courier delivery status
**Why:** DoorDash webhook events are not guaranteed in order and can race the dispatch API call's own response, so any unconditional courier-status write can move a delivery backwards or resurrect a terminal one.
**How to apply:** courier status writes must be guarded (monotonic lifecycle rank, terminal states final) — same principle as stock transitions.

## Cart availability is not a reservation
Cart availability checks must stay read-only and fail closed when the latest stock cannot be confirmed.

**Why:** Adding, refreshing or abandoning a cart must not consume portions or create stock-release side effects. Food can still sell out between a cart check and order submission.

**How to apply:** Recheck before checkout, but retain the final guarded stock claim in the order transaction. Do not enable real ordering as a side effect of improving the launch-preview cart.

---
name: Refund outbox pattern
description: How returned-delivery refunds stay durable and idempotent against Stripe failures.
---
Rule: a Stripe side effect triggered by a webhook must not be fire-and-forget. Persist paymentStatus "refund_due" in the same transaction as the triggering state change, attempt inline, and retry via a periodic sweep. Flip to "refunded" (and notify) only after a refund with live status "succeeded" — check via refunds.list, not the idempotent create replay (which returns the original, possibly stale, response). Key creates as `cnd-refund-<orderId>-<intentId>-<priorRefundCount>` so failed/canceled refunds get a fresh key while retries of the same attempt stay idempotent; reconcile charge_already_refunded to "refunded".
**Why:** completion review rejected a fire-and-forget version — a transient Stripe failure after the terminal delivery status landed would have stranded the order paid-but-unrefunded forever, and a create replay can misreport a pending refund as done.
**How to apply:** any future money-moving automation (courier-cancelled refunds, payouts) should reuse processDueRefund/sweep in the order-refunds module rather than calling Stripe inline.

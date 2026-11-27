---
name: Non-payment order isolation
description: Why marketplace completion uses explicit test ordering instead of unpaid live orders.
---
Keep non-payment order testing isolated from real inventory, earnings, public ratings and fulfilment. Real unpaid ordering has not been authorized.

**Why:** The user excluded payment integration while requesting a complete customer/chef experience. Treating simulated orders as real would create obligations for chefs and customers and could trigger existing refund or courier workers.

**How to apply:** Preserve explicit test disclosure before checkout and throughout both portals. Do not remove the real-order preview guard or route test records through payment, refund or courier processing when extending the workflow. Moving to real ordering requires a deliberate launch decision, not merely a working checkout screen.

Pickup availability must come from a cook-saved schedule, never from default form values. Test dish stock is a shared service-date allowance, not a separate inventory pool for every pickup time.

**Why:** Default hours are not evidence of the cook's availability, and showing kitchen capacity as dish stock misleads customers about what can be ordered.

**How to apply:** Show no pickup slots until the cook saves availability. Keep daily dish stock distinct from slot/daily kitchen capacity, revalidate both on submission, and retain test-only wording.

Never interpret a legacy paid-order notification ID as a test-order ID, even when the native detail route uses the same URL shape.

**Why:** The two order stores have independent numeric IDs. Reusing an ID can open an unrelated test order rather than the intended legacy purchase.

**How to apply:** Translate notification destinations by their source order namespace. Keep historical receipts read-only and preserve their original currency and totals; payment deferral must not remove access to earlier purchases.

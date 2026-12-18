---
name: Cash pickup and historical order isolation
description: Why real cash orders need a new confirmation even when cash was already a payment preference.
---
The owner authorized real cash-at-pickup orders only, not online payments or delivery.

**Why:** Earlier website and app versions sent a cash preference while explicitly promising customers that no money would be collected. Stored preferences and old requests are not consent to pay.

**How to apply:** Require explicit confirmation in a checkout that states the cash amount. Keep archived practice purchases out of live fulfillment and do not treat cash already collected directly by cooks as owed to them by the platform.

Pickup availability must come from a cook-saved schedule, never from default form values. Dish stock is a shared service-date allowance, not a separate inventory pool for every pickup time.

**Why:** Default hours are not evidence of the cook's availability, and showing kitchen capacity as dish stock misleads customers about what can be ordered.

**How to apply:** Show no pickup slots until the cook saves availability. Keep daily dish stock distinct from slot/daily kitchen capacity, revalidate both on submission.

Never interpret a legacy paid-order notification ID as a marketplace order ID, even when the native detail route uses the same URL shape.

**Why:** The two order stores have independent numeric IDs. Reusing an ID can open an unrelated pickup order rather than the intended legacy purchase.

**How to apply:** Translate notification destinations by their source order namespace. Keep historical receipts read-only and preserve their original currency and totals; payment deferral must not remove access to earlier purchases.

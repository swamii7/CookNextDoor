---
name: Kitchen pickup hours
description: Why kitchens without a saved schedule show "hours not set" and cannot take pickups.
---
**Rule:** A kitchen with no saved pickup schedule has no pickup windows and cannot take orders. The kitchen status API must not present the default 09:00–21:00 hours for it; it reports "This cook hasn't set pickup hours yet."
**Why:** On 2026-12-05 customers saw "pickups daily 09:00–21:00" next to "No pickup window can take this cart", because status used default hours while slots and order placement require a saved schedule. Most dev kitchens had no saved schedule.
**How to apply:** Chefs set hours in the separate Cook Next Door Business app. Keep the status, slots and order endpoints in agreement; don't invent hours for kitchens.

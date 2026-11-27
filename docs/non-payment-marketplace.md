# Cook Next Door: non-payment marketplace

## Current operating boundary

The website supports a customer-to-chef **test pickup workflow**, not live food fulfilment. Customers explicitly confirm test mode before submitting. No food is reserved from live inventory, no money is collected, and no courier is booked. Historical real orders remain separate.

New test totals use INR food prices plus **₹2 per order**. Chef commission is zero. Customer fees are not chef income. Tax treatment is not configured; this does not imply a legal exemption. Daily settlement is a future Asia/Kolkata target, not a connected bank payout.

## Completion checklist

| Area | Implemented behavior |
| --- | --- |
| Account | Authenticated contact profile and create/edit/delete Home, Work and Other addresses; search and confirm map location; use saved place for discovery and checkout |
| Discovery | Existing category/cuisine, Veg/Non-Veg, prep/rating/price/name/FSSAI filters preserved; filters persist in the tab; favourites persist to the signed-in account |
| Kitchen availability | Public open/closed/paused display; chef operating days/hours, holidays, pickup-slot capacity and daily portion limit |
| Menu | Existing photo uploads, INR price editing, allergen/portion/preparation/spice information; publish/unpublish; quick sold-out/restock controls |
| Cart | Same-chef and currency constraints; quantities/removal; current availability; chef and kitchen identification; ₹2 fee once; explicit price-change acceptance |
| Test checkout | Sign-in, contact/location validation, future pickup slots, instructions, explicit test confirmation, idempotent submission, server price and capacity checks |
| Test orders | Persistent customer history/details, chef acceptance/preparation/ready/completion, cancellation and decline reasons, preparation estimates, status timeline and in-app notifications |
| Reorder | Fresh menu checks, changed price/unavailable item explanation and confirmation before replacing an existing cart |
| Maps | Existing kitchen/discovery/community maps; test pickup address and map revealed after chef acceptance; no simulated live rider tracking |
| Reviews | One review per completed customer test order; chef reply/report; admin moderation and visible audit history; test reviews excluded from public ratings |
| Support | Customer and chef case creation, own-case replies and status history; admin response and resolution |
| Analytics | Separate test ledger on dashboard and earnings; India-time date range; completed food value, customer fees, cancellation counts, top dishes and matching CSV |
| Cashout | Visible but disabled; no bank/payment method setup and no claim of withdrawable test funds |
| Existing community | Sharing, allergens, pickup countdowns, list/map and owner availability changes preserved |
| Licensing | FSSAI review remains admin-only; chef auto-acceptance is not safety or identity verification |

## Integrity and privacy

- Test orders, test reviews and their capacity accounting are separate from live order/payment records. Existing payment, refund and courier workers do not process them.
- Database transaction locks coordinate simultaneous requests across API instances. Test reservations consume only that kitchen's test capacity for the scheduled India service date; cancelled/declined records stop counting once.
- A signed-in customer's idempotency key is tied to its request body. Identical retries return the original order; reusing a key with different input is rejected.
- Profile, address, favourites, support and order reads/writes enforce ownership. Only the relevant customer and approved chef can view test-order contact details.
- New private queries are user-scoped and caches are cleared on identity changes. New API responses are not publicly cached.
- Orders use server prices and fees; modified client totals cannot change charges or accounting.

## Verification

- Both API and website TypeScript checks pass.
- Website production build and API bundle build pass. Vite reports an existing large-chunk advisory; it is not a build failure.
- Full backend test suite passed: 115 tests across 21 files, including the new PostgreSQL integration tests.
- Integration tests cover ownership, address/favourites persistence, pause/serviceability/price guards, competing requests for the final test portion, idempotency, cancellation, complete lifecycle, isolated reviews, moderation and support.
- Two additional admin-session tests pass, including fallback to the existing session signing secret and rejection of tampered tokens.
- Browser verification exercised two distinct signed-in customer/chef identities, contact/address saving, favourites, ₹127 test checkout, reload persistence, pickup-address privacy, all fulfilment transitions, test review/reply, support creation, ₹125 chef earnings/₹2 customer-fee reporting, CSV download and disabled cashout. Community map rendered without page-level horizontal overflow at mobile width.
- Browser coverage was partial rather than an exact fixture pass: geocoding selected a different valid Mumbai pin, and the optional second-order cancellation was not repeated in-browser. Database integration tests cover cancellation and capacity release. A non-fatal empty-image-source warning was observed.
- Real ordering endpoint remains blocked by the Mumbai launch-preview guard; unauthenticated new account API requests return 401.

## Before a real launch

Connect and validate an Indian payment/settlement provider, confirm tax treatment and operational cancellation/refund policies, explicitly authorize live ordering, establish legal food-selling/serviceability requirements, and complete delivery-provider integration if delivery is offered. Perform production security, load, backup/restore and abuse-prevention checks before materially increasing traffic. This implementation is not a claim of complete Zomato/Swiggy feature parity or million-user readiness.

Native mobile, AWS migration and publishing were not part of this change.

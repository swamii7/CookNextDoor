# Batch 4 — Order step tracker, loading skeletons, "Help with this order" (14 Dec 2026)

No GitHub push, no publish, no EAS/native builds. No backend or database schema changes. Chef pre-registration work was not touched. Two temporary test orders were created for the checks and deleted afterwards.

## What changed
**Order step tracker** (website order pages and the phone order screen)
- A vertical, labelled tracker replaces the old dot/bar track: Placed → Accepted → Preparing → Ready for pickup → Picked up (delivery orders on the older order page say "On its way" and "Delivered").
- Each step maps to a real order status (new, accepted, cooking, ready, completed).
- Done steps show a check and the real time from the order's status history (IST). Steps with no recorded event show no time; nothing is invented. Older non-test orders only record when they were placed, so only "Placed" has a time there.
- The current step is highlighted and shows one line of real info:
  - Placed: waiting for the kitchen, pickup window, pickup area.
  - Accepted: pickup window and pickup place.
  - Preparing: the cook's prep estimate and pickup window.
  - Ready: where to collect and the pickup window.
- Cancelled and declined orders show only the steps the history proves were reached, then a red terminal step with its time and the real reason (e.g. "Plans changed"). Boilerplate notes ("Status updated") are hidden.
- The status pill uses the same labels (e.g. "Preparing").
- Phone: the separate "Timeline" card was merged into the tracker. The 15 s polling (phone) and 20 s / 5 s polling (website) are unchanged.

**Loading skeletons**
- Layout-shaped skeletons replace "Loading..." text, plain pulse blocks and spinners on: order detail (both website pages and phone), orders list (website orders page and test-orders section, phone Orders tab), kitchen page and dish page (website and phone).
- Phone kitchen and dish screens now show "Kitchen not found" / "Dish not found" with a Go back link when loading finished with no data (previously the spinner stayed forever).

**"Help with this order"** (every order page, website and phone)
- A card with four topics: "Order not ready at pickup time", "Wrong or missing item", "Food quality issue", "Something else", plus an email link to customer care.
- Test orders (website and phone): a topic opens the existing support form with the order selected and the subject prefilled as "Order #ID - topic". Nothing is submitted automatically.
- Older non-test orders (website): a topic opens an email to customer care with the subject "Order #ID - topic".
- The website "Get help" button now scrolls to the card. No refund is promised anywhere.

## Files
Website (`artifacts/cooknextdoor/src`)
- `lib/order-tracker.ts` (new): step model, labels, help topics
- `components/market/order-step-tracker.tsx` (new)
- `components/market/order-help.tsx` (new)
- `components/skeletons.tsx` (new)
- `pages/customer/test-order-detail.tsx`, `pages/customer/order-detail.tsx`: tracker, help card, skeleton
- `pages/customer/support.tsx`, `components/market/support-panel.tsx`: `topic` query parameter prefills the subject
- `pages/customer/orders.tsx`, `components/market/test-orders-section.tsx`, `pages/customer/chef-profile.tsx`, `pages/customer/dish-detail.tsx`: skeletons

Phone app (`artifacts/cooknextdoor-mobile`)
- `lib/order-tracker.ts` (new, mirrors the website model)
- `components/OrderTracker.tsx` (new): tracker and help card
- `components/Skeletons.tsx` (new)
- `app/order/[id].tsx`: tracker, help card, skeleton; old bar and Timeline card removed
- `app/support.tsx`: `subject` param prefills the subject; the email link includes the order number
- `app/(tabs)/orders.tsx`, `app/chef/[id].tsx`, `app/dish/[id].tsx`: skeletons, not-found state
- `components/kit.tsx`: `StatusPill` accepts an optional label

## Automated checks
| Check | Result |
|---|---|
| typecheck @workspace/cooknextdoor | pass |
| typecheck @workspace/cooknextdoor-mobile | pass |
| typecheck @workspace/api-server | pass |
| api-server vitest | 32 files, 179 tests passed |

## Browser checks (test orders #110117 Preparing and #110118 Cancelled, customer2)
Website (402×874 and 1280×800):
- PASS: #110117 shows Placed and Accepted with checks and IST times, Preparing current with its time and "Cook's prep estimate: 30 min. Pickup window … IST.", Ready for pickup and Picked up greyed with no time. Pill says Preparing. No overflow (387/387 and 1265/1265).
- PASS: The help card lists the 4 topics and the email. Get help scrolls to it. "Wrong or missing item" opens support with order 110117 selected and subject "Order #110117 - Wrong or missing item" (not submitted).
- PASS: #110118 shows Placed (time) then red Cancelled with time and "Plans changed"; no later steps.
- PASS: Orders list, kitchen and dish pages load normally with no "Loading..." text.

Expo web (direct `…expo.riker.replit.dev` origin, 5 tabs confirmed, 402×874):
- PASS: Orders tab lists #110117 with a Preparing pill. The order screen shows the same tracker and info line; no separate Timeline card; scrollWidth 402.
- PASS: The help card lists the 4 topics and "Or email …". "Food quality issue" opens Customer care with order 110117 and subject "Order #110117 - Food quality issue" (not submitted).
- PASS: #110118 shows Placed then red Cancelled with "Plans changed".
- PASS: Kitchen and dish screens load with no spinner or "Loading" text.

## Cleanup
- Both temporary test orders were deleted. No support cases, reviews or cart items were created.

## Known notes
- Skeleton frames load too fast on the dev server for the browser check to capture; they were verified by code and typecheck only.
- On the phone kitchen page, a kitchen without a cover photo shows an empty bordered banner area. This predates Batch 4.

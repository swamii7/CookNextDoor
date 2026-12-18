# Batch 2 — Reviews, orders-list actions and reorder (14 Dec 2026)

No GitHub push, no publish, no EAS/native builds. No real orders placed; temporary test data was deleted and carts were emptied.

## What changed
**Public reviews API** (spec-first, codegen)
- `GET /api/market/public-reviews?kitchenId=…|dishId=…&cursor=…&limit=…` (operationId `listPublicReviews`). No sign-in needed. Exactly one of kitchenId/dishId is required (400 otherwise). Paginated by cursor.
- Returns only real, visible reviews: the order must be a real (non-test) completed order. Hidden reviews, reported reviews (including pending reports), empty comments and out-of-range ratings are excluded.
- Fields: id, rating, comment, date, reviewer name (first name + last initial only), dish names, cook reply. No email, phone or full surname.
- All current orders are test orders, so the public list is empty today. This is correct.

**"Ratings & reviews" section**: on the website (kitchen and dish pages) and the phone app (kitchen and dish screens)
- Shows the existing average and count, then the latest 3 written reviews (stars, name, date, comment, "Reply from the cook"). "See all reviews" loads 10 more at a time.
- With no ratings: "Be the first to rate this kitchen/dish". With ratings but no written reviews: "No written reviews yet." The section never shows "Be the first…" next to a list of reviews. No invented reviews.
- Kitchen reviews also show "Ordered: <dishes>".

**Orders list**: completed test orders
- Not reviewed: "Rate order" opens the order page at the existing review form. Reviewed: "You rated" with the customer's stars.
- "Reorder" uses the existing reorder logic, which checks live stock and price and now also checks whether the kitchen is taking orders (paused or no saved hours → "This kitchen isn't taking orders right now"). It asks before replacing the cart, with a specific message when the cart is from another kitchen.
- Website: Reorder runs directly from the list. Phone app: Reorder opens the order page with the reorder check already running at the top.
- Website "Historical records" (legacy orders) stay read-only and have no review flow, so these buttons only appear on test-order cards.

## Files
API / spec
- `lib/api-spec/marketplace.json`, `lib/api-spec/openapi.yaml` (+ regenerated client/zod)
- `artifacts/api-server/src/routes/market-public-reviews.ts` (new)
- `artifacts/api-server/src/routes/market-public-reviews.test.ts` (new)
- `artifacts/api-server/src/routes/marketplace.ts`

Website (`artifacts/cooknextdoor/src`)
- `components/market/reviews-section.tsx` (new)
- `pages/customer/chef-profile.tsx`, `pages/customer/dish-detail.tsx`
- `lib/reorder.ts`, `hooks/use-test-orders.ts`, `components/market/test-orders-section.tsx`
- test order detail page (shared `useReorder`, `?action=review` scroll)

Phone app (`artifacts/cooknextdoor-mobile`)
- `components/ReviewsSection.tsx` (new)
- `components/Reorder.tsx` (kitchen-status check, auto-start, other-kitchen message)
- `app/chef/[id].tsx`, `app/dish/[id].tsx`
- `app/(tabs)/orders.tsx`, `app/order/[id].tsx` (`?action=review|reorder` puts that card at the top)

## Automated checks
| Check | Result |
|---|---|
| typecheck @workspace/cooknextdoor | pass |
| typecheck @workspace/cooknextdoor-mobile | pass |
| typecheck @workspace/api-server | pass |
| api-server vitest | 32 files, 179 tests passed (new file, 7 tests: works without sign-in; test-order, hidden, pending-report and empty reviews excluded; dish filter; cursor pagination with no overlap or gaps; no contact details, full surnames, IDs or moderation fields; first name + initial; missing, double or invalid filters → 400) |

## Browser checks
Temporary data: 5 non-test fixture reviews on Asha's kitchen / dish 22 (to see a filled list), and 2 completed test orders for test account customer2 (one with a 4★ test review). All of it was deleted afterwards; the public API returns an empty list again.

Website (402×874 and 1280×800):
- PASS: /dish/22 lists 3 reviews with stars, "Fixture R.", date, comment and cook reply. "See all reviews" loads all 5 and the button disappears.
- PASS: /chef/23 shows the section above the menu, including "Ordered: Test Mumbai Misal Pav".
- PASS: /chef/17 shows "Be the first to rate this kitchen" and no list.
- PASS: Orders → Past: #90083 shows "You rated" ★★★★ + Reorder, and #90082 shows "Rate order" + Reorder.
- PASS: Rate order → /test-orders/90082?action=review with the review form in view (not submitted).
- PASS: Reorder with an empty cart → /cart with 2 × dish (₹250). Reorder with items in the cart → confirm dialog; Cancel → "Cart unchanged", cart kept.
- PASS: no horizontal overflow (scrollWidth 387/402 and 1265/1280).

Expo web (direct `…expo.riker.replit.dev` origin, 5 tabs confirmed, 402×874):
- PASS: dish and kitchen reviews, See all reviews (5 total), empty state on /chef/17.
- PASS: Orders → Past shows "You rated 4 out of 5" + Reorder, and Rate order + Reorder.
- PASS: Rate order → order page with "Rate this kitchen" directly under the test banner (not submitted).
- PASS: Reorder → order page with the reorder card at the top showing "2 × Test Mumbai Misal Pav · ₹250"; Add to cart → Cart tab with the dish.
- PASS: scrollWidth 402 on every page. Cart emptied and still empty after a reload.

## Fixed during checks
- When fixture reviews existed but the kitchen/dish rating count was 0, the section showed "Be the first to rate…" above the review list. The section now hides that line whenever reviews are listed. The fix was confirmed on screen.

## Known notes
- The rating count shown under the dish title and in the kitchen stats comes from the saved kitchen/dish totals. The temporary fixtures did not update those totals, which is why the page still said "Be the first…" there during the check. Real reviews update both.

# Batch 1 — Zomato-style ordering polish (14 Dec 2026)

No GitHub push, no publish, no EAS/native builds. No API or OpenAPI changes were needed.

## What changed
**Kitchen page as a menu** (website + phone app)
- Dishes are grouped by category in the order Breakfast, Fast Food, Snacks, Salads, Desserts, Meals, then Other. Empty groups are hidden. Dishes with no category or an unknown category go under Other.
- Sticky category tabs: tapping a tab scrolls to its section, and the highlighted tab follows the scroll position. The last section is tall enough to reach the top of the screen, so every tab can be selected.
- "Search this menu" filters by name and description. The Veg/Non-Veg filter and the kitchen status box are kept.
- Each row shows the photo, name, Veg/Non-Veg tag (only when the chef declared it), spice level, price, portions left, short description, allergens in bold red, and the add control. Tapping the row opens the dish page.

**Shared quantity stepper** (one per app), used on home kitchen cards, the kitchen page and the dish page
- Shows ADD, then "− qty +". Minus at 1 removes the dish. Plus stops at the portions available.
- When the dish can't be added, the control is disabled and shows the reason: "Not taking orders", "Sold out" or "Checking…".
- Adding from a different kitchen still asks "Start a new cart?". The phone app uses `window.confirm` on web, where Alert doesn't work.
- Dish page: when the dish is in the cart, it shows "In your cart" with the stepper. Otherwise it keeps "Add N to Cart · ₹X". The phone app no longer jumps to the cart after adding.

**Floating cart bar**
- Phone app: appears on home, kitchen and dish screens. It shows "N items · ₹total", "From {kitchen}" and "View cart" (opens the Cart tab). It sits above the tab bar or the dish footer, respects the safe area, and lists get extra bottom padding.
- Website: the cart summary bar now also appears on the kitchen page (floating) and the dish page (inline).

## Files
Website (`artifacts/cooknextdoor/src`)
- `components/market/dish-stepper.tsx` (new)
- `components/discovery/kitchen-cards.tsx`
- `components/discovery/quick-access.tsx`
- `pages/customer/chef-profile.tsx`
- `pages/customer/dish-detail.tsx`

Phone app (`artifacts/cooknextdoor-mobile`)
- `components/DishStepper.tsx` (new)
- `components/CartBar.tsx` (new)
- `components/FoodTypeTag.tsx` (new; Veg/Non-Veg and spice tags shared between screens)
- `app/(tabs)/index.tsx`
- `app/chef/[id].tsx`
- `app/dish/[id].tsx`

## Automated checks
| Check | Result |
|---|---|
| typecheck @workspace/cooknextdoor | pass |
| typecheck @workspace/cooknextdoor-mobile | pass |
| typecheck @workspace/api-server | pass |
| api-server vitest | 30 files, 156 tests passed |

## Browser checks (no orders placed; cart emptied afterwards)
Website, at 1280×800 and 402×874:
- PASS: location set to Panvel. Panvel has no kitchens within 15 km, so the home card check used Dadar.
- PASS: /chef/23 shows the menu, search, Veg filter, "Meals (1)" tab, and the dish row (Veg, Spice level: Medium, ₹125, 8 portions left).
- PASS: ADD → − 1 + → 3. The cart bar showed "3 items · ₹375 / From Asha's Mumbai Kitchen / View cart". Going back to 0 restored ADD and hid the bar.
- PASS: searching "zzz" shows "No dishes match"; clearing the search restores the dish.
- PASS: /dish/22 shows the inline cart bar and "In your cart" with the stepper. After removing the dish, "Add 1 to Cart · ₹125" came back.
- PASS (after fix): on /chef/17, the Fast Food and Breakfast tabs scroll to their sections and become highlighted. The tab row stays stuck under the header, and the highlight follows manual scrolling. Add is disabled with "Not taking orders" (no hours set).
- PASS: no horizontal overflow at 402 px (scrollWidth 387). The cart bar stays above the bottom navigation and doesn't cover the last dish.

Expo web app at 402×874 (origin `…expo.riker.replit.dev`, 5 tabs confirmed):
- PASS: home ADD → stepper. The floating bar shows "1 item · ₹125 / From Asha's Mumbai Kitchen / View cart" above the tab bar and doesn't cover the last item. "View cart" opens the Cart tab.
- PASS: /chef/23 shows the menu, search, chips, "Meals (1)", and the dish row with Veg, "Spice: Medium" and "8 portions left". The stepper and bar update, and search works.
- PASS: /dish/22 shows "In your cart" with − 2 +. The bar sits above the footer without overlapping it. Adding stays on the page.
- PASS (after fixes): /chef/17 tabs stay stuck at the top. Tapping a tab scrolls to its section and highlights it. The highlight follows manual scrolling, switching to Fast Food at scroll 700 and back to Breakfast when scrolling up. Controls show "Not taking orders" and are disabled.
- PASS: scrollWidth is 402 on the home, kitchen and dish pages.

## Known notes
- Like Zomato's bar, the floating cart bar can briefly cover a row's stepper mid-scroll. Scrolling slightly reveals it, and the last item is never covered.
- On a very short page, tapping the last tab leaves its heading about 27 px below the tab row at the end of the page.

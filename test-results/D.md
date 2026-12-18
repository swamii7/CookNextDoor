# D checks: website

- Date: 14 Dec 2026
- Site: https://7dfabbd9-4d12-4dc7-ab09-baf98495c0ce-00-3sszxvstfzntl.riker.replit.dev/
- Viewports: desktop 1280x800 and 402x874.
- No code or data was changed. The only action was pressing + on dish 22; nothing was added to the cart.
- These screen results come from the browser run earlier today. The website code has not changed since then.

| Item | Desktop | 402x874 | What was seen |
|---|---|---|---|
| D1 chef 23 dish (/dish/22, "Test Mumbai Misal Pav") | PASS | PASS | One + press set the quantity to 2. The button reads "Add 2 to Cart · ₹250". Allergens read "Contains: Peanuts, Gluten / wheat, Mustard" in bold red (font weight 600, red). The rating area reads "Be the first to rate this dish". |
| D2 chef 17 page (/chef/17) | PASS | PASS | "Not taking orders", "Pickup hours not set yet", "This cook hasn't set pickup hours yet", "Be the first to rate this kitchen". 09:00–21:00 does not appear. |
| D2 chef 1 page (/chef/1) | PASS | PASS | "Not taking orders", "Pickup hours not set yet". 09:00–21:00 does not appear. Chef 1 is rated 4.9 (128 ratings), so the empty-rating text does not apply. |
| D2 disabled Add buttons (/dish/15, a chef 17 dish) | PASS | PASS (see note) | The button reads "Kitchen not taking orders" and is disabled. |
| D3 Community (/community) | N/A | N/A | There are no posts: "Nothing on the shelf right now. Cooked too much tonight? Be the first to share!" With no posts, the allergen style can't be checked. |

## Notes
- **Chef pages:** the chef pages list dishes as links and have no Add buttons. Disabled buttons were therefore checked on a dish page (dish 15).
- **Blank page once:** at 402 width, the first load of /dish/15 showed a blank white page once. It loaded correctly after a reload and did not happen again.
- **Chef 1 is not a dish-page test case:** its dishes (ids 1 and 2) are priced in USD and located in the USA.

## D4: "11 nearby kitchens" vs 6 listed at Dadar (explained from the code)
The three summary numbers come from different sources.

- **"Nearby kitchens" = 11.** In `components/discovery/nearby-summary.tsx`, this number is `useNearbyChefs().nearby.length`.
  - `hooks/use-nearby-chefs.ts` takes **every chef** from `GET /api/chefs` that has a location within 15 km. It does not check whether the chef has any listed dishes.
  - At Dadar these are chefs 17, 18, 19, 20, 21 and 23, plus **"Test Kitchen 1" to "Test Kitchen 5" (chefs 24–28)**. That makes 11.
- **Listed kitchens = 6.** In `pages/customer/discover.tsx`, the kitchen list is built from `GET /api/dishes`, filtered to 15 km.
  - Only chefs 17–21 and 23 have dishes there. Chefs 24–28 have **no dishes**, so they can never appear in the list.
  - Of the 6 shown, chef 23 is taking orders (`kitchens`) and chefs 17–21 appear under "not taking orders" (`closedKitchens`).
- **"Matching kitchens taking orders" = 1** is `kitchens.length`.
- **"Matching dishes you can order" = 1** is the number of in-stock dishes from kitchens taking orders.

**Conclusion:** the 5 hidden kitchens are the test kitchens with no dishes. The "Nearby kitchens" number counts every chef within 15 km, not just kitchens with food.

## Screenshots (attached_assets/testing_screenshot/)
- 3ffj4n.jpg: desktop dish 22 with quantity 2 and "Add 2 to Cart · ₹250"
- 7kax7s.jpg: desktop dish 22 allergen line
- 56mqi8.jpg: 402x874 dish 22 with quantity 2 and "Add 2 to Cart · ₹250"
- cj166j.jpg: 402x874 dish 22 allergens in red
- plkgpy.jpg: desktop chef 17 page
- 61n7k4.jpg: 402x874 chef 17 page
- mi0dy6.jpg: desktop chef 1 page
- u46jl7.jpg: 402x874 chef 1 page
- wcis18.jpg: desktop dish 15 with the disabled "Kitchen not taking orders" button
- 5quyot.jpg: 402x874 dish 15 on first load, blank (did not happen again)
- wv8o1p.jpg: 402x874 dish 15 after reload, with the disabled button
- j9f2s7.jpg: desktop Community page, empty
- m55n7z.jpg: 402x874 Community page, empty

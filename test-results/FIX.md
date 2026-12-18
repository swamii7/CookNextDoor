# Fixes for the failures from today's test run

- **Date:** 14 Dec 2026
- **Checked on:**
  - Website: https://7dfabbd9-4d12-4dc7-ab09-baf98495c0ce-00-3sszxvstfzntl.riker.replit.dev/ at 1280x800 and 402x874
  - Expo web: https://7dfabbd9-4d12-4dc7-ab09-baf98495c0ce-00-3sszxvstfzntl.expo.riker.replit.dev/ at 402x874; the tester confirmed this exact address and the 5 tabs
- **Not done:** not published, not pushed to GitHub, and no EAS or native build. No orders or data were changed during the checks.

## Results

| # | Item | Result | What was seen |
|---|---|---|---|
| 1 | Website heading follows the location | PASS | See item 1 details below |
| 2 | Phone app: Veg/Non-Veg tag on kitchen-card dishes | PASS | "Test Mumbai Misal Pav" row shows a green "Veg" tag beside the name |
| 3 | Phone app at 402 wide: chef strip and category chips | PASS | See item 3 details below |
| 4 | Phone app: allergens bold and red | PASS | See item 4 details below |
| 5 | Phone app: chef page for kitchens without pickup hours | PASS | See item 5 details below |
| 6 | app.json version | PASS | `version` "0.0.5", `android.versionCode` 5. No build was run. |

### Item 1: website heading
- **Before any location is set:** the heading reads "Find home cooks near you" and names no city.
- **Dadar West:** chip "Dadar West, G/N Ward", heading "COOKING NEAR YOU IN DADAR WEST".
- **Switched to Panvel:** the heading updated immediately to "COOKING NEAR YOU IN PANVEL", with chip "Panvel, Panvel Subdistrict".
- **After reload:** the heading still matches the chip.
- **Andheri quick pick:** heading "COOKING NEAR YOU IN ANDHERI".
- **At 402x874:** this heading is hidden by design, and no "Panvel" text appears.

### Item 3: chef strip and category chips at 402 wide
- **Chef names:** "Meet your chefs" names now wrap to 2 lines inside their own card, with "…" when longer ("Demo · Meera's Breakfast Kitchen"). Names no longer overlap.
- **Category chips:** they now wrap onto extra lines, so every chip is fully visible: All categories, Breakfast, Fast Food, Snacks, Salads, Desserts, Meals.
- **Page width:** stays at 402 px.
- **Expected behaviour:** the chef strip still scrolls sideways, so the next card peeks in at the edge.

### Item 4: bold red allergens
- **Dish 22 chips:** "Contains Peanuts / Gluten / wheat / Mustard" are red and use the Inter_700Bold font.
- **Community:** the allergen line also uses Inter_700Bold. The page has no posts, so this could not be seen on screen.
- **Checkout:** the phone app has no checkout suggestions, so there is nothing to change there.
- **Font weight reading:** the browser reports weight 400 because the bold comes from the font file itself, not a weight setting.

### Item 5: chef page for kitchens without pickup hours
- **Chef 17:** a new status box reads "Not taking orders" and "This cook hasn't set pickup hours yet." No 09:00 or 21:00 appears. The demo notice "A fictional kitchen for the Mumbai launch preview… Ordering is not open." is kept.
- **Chef 23:** the box reads "Taking pickups now" and "Pickups 09:00–21:00". Chef 23 actually saved these hours.
- **Dish 15:** the button reads "Kitchen not taking orders", and pressing it does nothing.

## Location detection (owner decision: "map should detect user location")
- **New API endpoint `GET /api/geo/reverse?lat&lng`:** names the area at a point. It was added to openapi.yaml, and the client code was regenerated. Checked with curl:
  - Dadar → "Matunga East, Mumbai" (the nearest locality name returned; ward names such as "F/N Ward" are skipped)
  - New Panvel → "New Panvel, Panvel"
  - Andheri → "Andheri West, Mumbai"
  - Invalid coordinates → 400
- **Website:** "Use my current location" now saves the named area, so the chip and the heading show the real area.
  - When no location is saved, Discover asks the browser for the location once per session.
  - If naming the area fails, the chip shows "Current location" and the heading says "Cooking near you", with no invented city.
  - **Not verified on screen:** the test browser had no location permission, so automatic detection itself was not tried. Manual choices were verified.

## Typecheck and tests
- `@workspace/cooknextdoor`: 0 errors
- `@workspace/cooknextdoor-mobile`: 0 errors
- `@workspace/api-server`: 0 errors
- API tests (`cd artifacts/api-server && npx vitest run`): 30 files passed, 155 tests passed, 0 failed.
  - This includes a new test file for area naming.
  - One run done while typechecks ran at the same time had a 5-second timeout in `market-scale.integration.test.ts`. It passed when run on its own and in the full run.

## Files changed
**API and generated client**
- `lib/api-spec/openapi.yaml`: new `/geo/reverse`
- `lib/api-client-react/src/generated/api.ts`, `api.schemas.ts`: regenerated
- `lib/api-zod/src/generated/api.ts`, `types/index.ts`, `types/reverseGeocodeParams.ts`: regenerated
- `artifacts/api-server/src/lib/geocode.ts`: reverse lookup and area naming
- `artifacts/api-server/src/lib/geocode.test.ts`: new
- `artifacts/api-server/src/routes/geo.ts`: new route; chef routes untouched

**Website**
- `artifacts/cooknextdoor/src/lib/location.ts`: heading area, location detection, one-time automatic detection
- `artifacts/cooknextdoor/src/components/location-bar.tsx`: "Use my current location" names the area
- `artifacts/cooknextdoor/src/pages/customer/discover.tsx`: heading follows the location; neutral heading before a location is set

**Phone app**
- `artifacts/cooknextdoor-mobile/app/(tabs)/index.tsx`: Veg/Non-Veg tag; category chips wrap
- `artifacts/cooknextdoor-mobile/components/HomePromos.tsx`: chef names stay inside their cards
- `artifacts/cooknextdoor-mobile/app/dish/[id].tsx`: allergens Inter_700Bold
- `artifacts/cooknextdoor-mobile/app/(tabs)/community.tsx`: allergens Inter_700Bold
- `artifacts/cooknextdoor-mobile/app/chef/[id].tsx`: new pickup-hours status box
- `artifacts/cooknextdoor-mobile/app.json`: 0.0.5, versionCode 5

## Screenshots (attached_assets/testing_screenshot/)
**Website**
- ol57ce.jpg, xgb3pd.jpg: before a location is set
- 5fxdx2.jpg: Dadar West
- ul7mjc.jpg: Panvel
- asegmf.jpg: after reload
- 1ffbs6.jpg, 85ane2.jpg: Andheri

**Expo**
- 4hxzov.jpg: Veg tag
- snvczo.jpg: chef strip and chips
- ddla2d.jpg: allergens
- ynpad1.jpg: Community
- xz9pd8.jpg: chef 17
- gjyna5.jpg: chef 23
- 9drmij.jpg, smormx.jpg: dish 15 button

## Remaining notes
- On the website, location suggestions appear only after pressing Search, not while typing.
- The phone app's home screen does not detect location automatically; it already has its own "use my location" option. Only the website was changed.

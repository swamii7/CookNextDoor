# Publish check: Batch 1–4 push and live-site check (14 Dec 2026)

No republish, and no EAS or native builds. The website had already been published by the owner.

## 1. Version bump
- `artifacts/cooknextdoor-mobile/app.json`: `version` changed from 0.0.5 to **0.0.6**, and `android.versionCode` from 5 to **6**.
- The `ios` section has no `buildNumber`, so nothing changed there.

## 2. Typecheck
- `pnpm --filter @workspace/cooknextdoor-mobile run typecheck` passed (exit 0).

## 3. GitHub push
The push used the same method as the previous push (49cbd27): the GitHub connector's REST API (blobs → tree → commit → fast-forward `main`, no force).

- Repo/branch: `swamii7/CookNextDoor` on `main`
- Parent commit: `49cbd2743d9d260ef3143a14cee66ec0b491d75a`
- **New commit: `1dd7cc3cf1c46394faaefab8c18f369f5993bcfb`**. `main` now points to it.
- 88 files were added or updated, and 1 file was deleted.

**Not included:**
- `test-results/*.md`
- `exports/flyer/*` (the flyers are not part of the batches)
- `.replit`, which holds the env var settings
- `.agents/*`
- any `.env` files

A scan of the pushed files for API-key patterns found no matches.

**Chef pre-registration is included.** It is not part of Batch 1–4, but it shares files with the batches: `App.tsx`, `admin-page.tsx`, the OpenAPI spec, generated clients, the DB schema index and the API route index. The batches would not build without it.

### Files
Updated:
```
artifacts/api-server/src/routes/index.ts
artifacts/api-server/src/routes/marketplace.ts
artifacts/cooknextdoor-mobile/app.json
artifacts/cooknextdoor-mobile/app/(tabs)/index.tsx
artifacts/cooknextdoor-mobile/app/(tabs)/orders.tsx
artifacts/cooknextdoor-mobile/app/_layout.tsx
artifacts/cooknextdoor-mobile/app/chef/[id].tsx
artifacts/cooknextdoor-mobile/app/dish/[id].tsx
artifacts/cooknextdoor-mobile/app/order/[id].tsx
artifacts/cooknextdoor-mobile/app/support.tsx
artifacts/cooknextdoor-mobile/components/Reorder.tsx
artifacts/cooknextdoor-mobile/components/kit.tsx
artifacts/cooknextdoor/src/App.tsx
artifacts/cooknextdoor/src/admin/admin-page.tsx
artifacts/cooknextdoor/src/components/discovery/kitchen-cards.tsx
artifacts/cooknextdoor/src/components/discovery/quick-access.tsx
artifacts/cooknextdoor/src/components/layout.tsx
artifacts/cooknextdoor/src/components/market/support-panel.tsx
artifacts/cooknextdoor/src/components/market/test-orders-section.tsx
artifacts/cooknextdoor/src/hooks/use-test-orders.ts
artifacts/cooknextdoor/src/lib/reorder.ts
artifacts/cooknextdoor/src/pages/customer/chef-profile.tsx
artifacts/cooknextdoor/src/pages/customer/discover.tsx
artifacts/cooknextdoor/src/pages/customer/dish-detail.tsx
artifacts/cooknextdoor/src/pages/customer/order-detail.tsx
artifacts/cooknextdoor/src/pages/customer/orders.tsx
artifacts/cooknextdoor/src/pages/customer/support.tsx
artifacts/cooknextdoor/src/pages/customer/test-order-detail.tsx
lib/api-client-react/src/generated/api.schemas.ts
lib/api-client-react/src/generated/api.ts
lib/api-spec/marketplace.json
lib/api-spec/openapi.yaml
lib/api-zod/src/generated/api.ts
lib/api-zod/src/generated/types/index.ts
lib/db/src/schema/index.ts
replit.md
```
New:
```
artifacts/api-server/src/lib/chefPreregistration.ts
artifacts/api-server/src/routes/chef-preregistrations.ts (+ .test.ts)
artifacts/api-server/src/routes/market-public-reviews.ts (+ .test.ts)
artifacts/cooknextdoor-mobile/app/search.tsx
artifacts/cooknextdoor-mobile/components/{CartBar,DishStepper,FoodTypeTag,HomeDiscovery,OrderTracker,ReviewsSection,Skeletons}.tsx
artifacts/cooknextdoor-mobile/lib/{discovery,order-tracker}.ts
artifacts/cooknextdoor/src/admin/chef-preregistrations-admin.tsx
artifacts/cooknextdoor/src/components/discovery/{category-row,quick-filter-chips,search-box}.tsx
artifacts/cooknextdoor/src/components/market/{dish-stepper,order-help,order-step-tracker,reviews-section}.tsx
artifacts/cooknextdoor/src/components/skeletons.tsx
artifacts/cooknextdoor/src/lib/{chef-signup-host,order-tracker,search-suggestions}.ts
artifacts/cooknextdoor/src/pages/chef-preregister.tsx
lib/api-zod/src/generated/types/chefPreregistration*.ts (20 files), listPublicReviewsParams.ts, publicReview.ts, publicReviewPage.ts
lib/db/src/schema/chef-preregistrations.ts
```
Deleted:
```
artifacts/cooknextdoor/src/components/discovery/shortcuts.tsx   (replaced by the new discovery components; no remaining imports)
```

## 4. Live-site check: https://CookNextDoor.replit.app (402×874, production data; nothing ordered or submitted)
The live JS bundle (`assets/index-Bn497TJO.js`) contains these Batch 1–4 strings:
- menu category tabs
- "Search suggestions"
- "Quick filters"
- the stepper's "quantity in cart"
- "Help with this order"
- "Ready for pickup"

It also contains `VITE_CHEF_SIGNUP_HOSTS = "cooknextdoor.ai,www.cooknextdoor.ai"`, so the production env var made it into the build.

| Feature | Result |
|---|---|
| Search suggestions | **PASS**. After a location is picked, typing "pa" shows the "Search suggestions" dropdown with "Mumbai Pav Bhaji … Asha's Marathi Kitchen, ₹140". |
| Quick filter chips | **PASS**. The chips are "Veg only", "Rating 4+", "Under ₹150", "Quick prep (≤30 min)" and "FSSAI licensed", each with a count (all 0 right now). "Veg only" toggles on (Active filters: Veg) and off. |
| Kitchen menu category tabs | **PASS**. /chef/10 and /chef/12 show the Menu section with category tabs (Breakfast, Fast Food, Snacks). |
| ADD stepper | **Not verifiable live.** All 5 nearby kitchens are "Not taking orders", so the button reads "NOT TAKING ORDERS" instead of ADD. The stepper is in the live bundle and was browser-verified in the Batch 1 dev checks. |
| Order tracker | **Not reachable.** /orders loads but has no orders on a fresh device. The tracker is in the live bundle and was browser-verified in the Batch 4 dev checks. |

Notes from the live check:
- **Clerk does not load on CookNextDoor.replit.app** (`failed_to_load_clerk_js`). Pages still render, but sign-in will not work on that host. This predates these batches: Clerk production keys only work on the configured custom domain.
- After "Clear search", the suggestions panel stays open and shows the idle hint ("Search dishes, kitchens and cuisines within 15 km"). This is by design, not an error.
- **cooknextdoor.ai and www.cooknextdoor.ai now show only the chef pre-registration form**, because the published build includes `VITE_CHEF_SIGNUP_HOSTS`. The customer site and /admin are reachable on CookNextDoor.replit.app.

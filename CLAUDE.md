# Cook Next Door — Handoff for Claude

## What this app is
Cook Next Door is a marketplace for homemade food in India, launching first in Mumbai and Panvel.
- **Customers** find home cooks within 15 km, browse dishes, and order food to **pick up** from the cook's kitchen.
- **Home chefs** list dishes, set pickup hours, and accept orders. They use a **separate Replit project, "Cook Next Door Business"**. This project only keeps the chef API routes that the separate app calls. Do not remove them.
- **Community Shelf:** neighbours share surplus food. Posts include pickup windows and allergen information.
- **Tiffin plans:** recurring meal subscriptions, currently in test mode. The API exists; the website screen for them is not built yet.

**Current mode:** ordering is live with cash at pickup. Customers pay the cook directly when collecting their food.
- No online payments, Stripe checkout, delivery or couriers for these orders.
- Keep the existing `/market/test-orders` routes and `market_test_orders` table. Require explicit cash confirmation. New rows use `isTest: false`; old practice records are read-only and excluded from capacity, sales and reviews.
- Completed cash sales count in earnings, not platform payout balances. Tiffin subscriptions remain in test mode.

## Project layout (pnpm monorepo)
| Path | What it is |
|---|---|
| `artifacts/cooknextdoor` | Customer website (React + Vite, wouter routing, TanStack Query) |
| `artifacts/cooknextdoor-mobile` | Android/iPhone app (Expo SDK 54, expo-router) |
| `artifacts/api-server` | Shared backend (Express 5, Drizzle ORM, PostgreSQL) |
| `artifacts/cooknextdoor-investor` | Investor slide deck |
| `lib/api-spec` | OpenAPI spec, the source of truth for the API |
| `lib/api-client-react`, `lib/api-zod` | Generated React Query hooks and Zod schemas. Do not edit by hand; run codegen. |
| `lib/db` | Database schema (Drizzle) |

Website routes: `/` (Discover/home), `/dish/:id`, `/chef/:id`, `/cart`, `/checkout`, `/orders`, `/order/:id`, `/test-orders/:id`, `/community`, `/favorites`, `/account`, `/support`, `/admin`.

Phone app screens: the tabs are home, community, cart, orders and account. Other screens: `dish/[id]`, `chef/[id]`, `checkout`, `addresses`, `tiffin`, `support` and `notifications`.

## Commands
- `pnpm run typecheck`: type checks all packages.
- `pnpm --filter @workspace/cooknextdoor run typecheck` (or `cooknextdoor-mobile`, or `api-server`): type checks one package.
- `cd artifacts/api-server && npx vitest run`: runs the API tests. Last run: 29 files and 152 tests, all passing.
- `pnpm --filter @workspace/api-spec run codegen`: run after any change to `openapi.yaml`.
- `pnpm --filter @workspace/db run push`: applies database schema changes (development only).
- `pnpm --filter @workspace/api-server run seed`: re-runs the committed Indian seed data.

Dev servers run as Replit workflows. Restart the **API Server** workflow after backend changes.


## Rules: do not break these
1. **Never show invented data.**
   - Kitchens without saved pickup hours show "Pickup hours not set" and cannot take orders.
   - Never show the default 09:00–21:00 hours as real.
   - Never invent food expiry times or FSSAI licence status.
2. **Kitchen order status:** a kitchen "accepts orders" when it has saved pickup days and isn't paused (`acceptsOrders()` on the website and in mobile `hooks/useKitchenOrdering.ts`).
   - A kitchen that is closed right now can still take orders for a later pickup window.
   - Kitchens that don't accept orders are kept out of the matching list, and their Add buttons are disabled.
3. **Stock and order status:** stock and courier status only change through guarded conditional updates. Never write status unconditionally.
4. **Refunds:** money-moving side effects use the outbox pattern. Save a "due" state in the same transaction, then retry it in a sweep.
5. **Veg / Non-Veg:** comes only from the chef's explicit declaration. A dish that isn't vegan is not automatically Non-Veg.
6. **API changes:** change `lib/api-spec/openapi.yaml` first, then run codegen.
7. **Mobile builds:**
   - Android `.aab` files are built on Expo's cloud from GitHub `swamii7/CookNextDoor` (branch `main`, base directory `artifacts/cooknextdoor-mobile`, profile `production`).
   - Raise `android.versionCode` and `version` in `app.json` for every store upload. The current version is 0.0.4, version code 4.
   - Never run EAS or native builds locally.
   - Each build needs the owner's approval because it costs build credits.
8. **Sign-in:** Clerk keys are not set in production, so sign-in only works in development (test login).
9. **Brand colours:** olive, ivory, clay, cocoa, pistachio and sand.
10. **Communication:** the owner wants short replies with no long explanations.

## Recent changes: written and type-checked, but not yet seen on screen
Test these first. Each applies to both the website and the phone app unless noted.
1. **Pickup hours:** kitchens with no saved schedule show "This cook hasn't set pickup hours yet" instead of "daily 09:00–21:00". Checkout shows the real reason instead of "No pickup window … next 7 days".
2. **Kitchen cards on the home page:** each card shows:
   - the price range;
   - the chef's name and badges;
   - whether the kitchen is taking orders now;
   - Preparation, Pickup and Delivery on separate lines;
   - distance;
   - up to 3 dishes, each with price, Veg/Non-Veg label, portions left and an **Add to cart** button *below* the dish;
   - a "See all N dishes" link.
3. **Kitchens not taking orders:** they are hidden from the matching list and named in a separate "not taking orders" section. The website summary shows real counts.
4. **Counts:** "X kitchens available · Y dishes available" appears above the list.
5. **Disabled buttons:** Add buttons are disabled when a kitchen isn't taking orders.
6. **Dish page button:** reads "Add 2 to Cart · ₹200".
7. **Empty ratings:** "Be the first to rate this kitchen" or "Be the first to rate this dish".
8. **Allergens:** shown in bold red on the dish page, Community posts and checkout suggestions.
9. **Website cart:** a missing kitchen name falls back to "<Chef first name>'s Home Kitchen".
10. **Website sort control:** no longer shows "Sort" twice.
11. **Carts:** each line shows "₹100 × 2 = ₹200".

## Test plan
**Setup**
- Choose a location on Discover: search "Panvel" or a 6-digit PIN code. Nothing is listed until a location is set.
- For the phone app in a browser, use the direct Expo dev domain, not the shared preview path.

**A. Kitchen status (most important)**
1. In the dev database, only chef 23 has saved pickup hours (`kitchen_settings`).
2. Confirm that chef 23 appears in the matching list, its Add buttons work, and checkout offers pickup windows.
3. Confirm that other chefs (for example 1 and 17) are hidden from the list, appear in the "not taking orders" section, and have disabled Add buttons on their dish pages.
4. Pause chef 23's kitchen (`PUT /api/market/kitchens/23` with `paused: true`, using chef authentication), or edit its row. It should disappear from the list.
5. API checks:
   - `GET /api/market/kitchens/1` should return `available:false` with the reason "hasn't set pickup hours".
   - `GET /api/market/kitchens/1/slots` should return `[]`.

**B. Home kitchen cards:** check every item in "Recent changes" 2–4 on a desktop and a phone-sized screen (402×874). Make sure nothing overflows.

**C. Cart and checkout**
1. Add 2 portions of a dish, then confirm the totals.
2. Add a dish from a second kitchen. A "start a new cart" prompt should appear.
3. Use an isolated development fixture for cash checkout. Never place a live order for testing.
4. Confirm the order appears in Orders.

**D. Other checks:** rating text, red allergens, the "Add N to Cart" wording, the sort control and the counts.

**E. Regression checks:** run the API tests and typecheck all three apps. All must pass before handing work back.

## Open items and questions for the owner
- Should "Cooking near you in Panvel" use the customer's chosen area instead of a fixed city?
- What is the link to the chef app, so the "Become a home chef" banner can be built?
- Should the website get a screen for tiffin plans?
- The phone app changes listed above are **not on GitHub yet**. The next Android build needs version 0.0.5 (version code 5).
- The website changes need to be **published** to go live.
- Delivery: enable it only once a courier provider is connected, then show the delivery time instead of "not available".

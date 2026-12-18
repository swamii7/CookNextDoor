# Batch 3 — Search suggestions, quick filters, category row (14 Dec 2026)

No GitHub push, no publish, no EAS/native builds. No backend or database changes. No test data was created.

## What changed
**Search with suggestions** (website dropdown, phone full-screen search)
- Suggestions come only from published dishes within 15 km of the chosen location. They update as you type, with a 250 ms pause.
- Grouped results:
  - **Dishes:** photo (or an icon when there's no real photo), name, kitchen, ₹ price, and the Veg/Non-Veg tag only when the chef declared it.
  - **Kitchens:** name, area, distance.
  - **Cuisines.**
- Kitchens that aren't taking orders still appear but are marked "Not taking orders". Sold-out dishes are marked "Sold out".
- A dish opens the dish page, a kitchen opens the kitchen page, and a cuisine applies the cuisine filter and clears the search text.
- When the field is empty, up to 8 "Recent searches" show with a Clear button. They're stored on the device only (localStorage on the website, AsyncStorage on the phone).
- Pressing Enter or Search still filters the main list by the typed text, as before.

**Quick filter chips:** "Veg only", "Rating 4+", "Under ₹150", "Quick prep (≤30 min)", "FSSAI licensed"
- The chips sit in a scrolling row under search. Each chip shows a live count and has a visible on state (dark fill and a check mark).
- They change the same filters as the Filters panel, so the panel, the active-filter chips and the Filters count always agree.
- Real data only:
  - Unrated dishes never pass Rating 4+.
  - Veg only uses the chef's explicit label.
  - FSSAI licensed only counts licences that were reviewed and are still valid.
  - Quick prep needs a prep time the chef entered.
- On the website these chips replace the previous shortcut cards.

**"What's on your mind?" row**
- One round tile per category that has at least one orderable nearby dish (in stock, from a kitchen taking orders). Other categories are hidden.
- Each tile shows a real photo of one of those dishes. The placeholder image is never used; a tile with no real photo shows an icon. No stock images.
- Tapping a tile selects that category, and tapping it again clears it.

**Phone home**
- The 5-kitchen limit is removed, so all matching kitchens that are taking orders are listed.
- New subtitle: "All home kitchens within 15 km that are taking orders, nearest first. Pickup only."
- The diet and category chips moved into the Filters panel, which now also has Food preference and Category.
- A cuisine picked in search shows as a "Cuisine: … ✕" chip.
- The home screen and the search screen now share the same filter state.

## Files
Website (`artifacts/cooknextdoor/src`)
- `lib/search-suggestions.ts` (new): suggestion grouping and ranking, recent searches, debounce, real-photo check
- `components/discovery/search-box.tsx` (new)
- `components/discovery/quick-filter-chips.tsx` (renamed from `shortcuts.tsx`, rewritten)
- `components/discovery/category-row.tsx` (new)
- `pages/customer/discover.tsx`: wiring, an unfiltered nearby list, status checks for every nearby kitchen, and the picked cuisine kept in the Filters panel

Phone app (`artifacts/cooknextdoor-mobile`)
- `lib/discovery.ts` (new): shared filter state, nearby dishes and kitchen status, suggestions, recent searches
- `components/HomeDiscovery.tsx` (new): QuickChips and CategoryRow
- `app/search.tsx` (new), registered in `app/_layout.tsx`
- `app/(tabs)/index.tsx`: shared state, chips, tiles, cuisine filter, `MAX_KITCHENS` removed

## Automated checks
| Check | Result |
|---|---|
| typecheck @workspace/cooknextdoor | pass |
| typecheck @workspace/cooknextdoor-mobile | pass |
| typecheck @workspace/api-server | pass |
| api-server vitest | 32 files, 179 tests passed |

## Browser checks (location: Dadar, Mumbai)
Website (402×874 and 1280×800):
- PASS: The chip row shows counts (Veg only 1, Rating 4+ 0, Under ₹150 1, Quick prep 1, FSSAI 0). There is no horizontal overflow (scrollWidth 387/402 and 1265/1280).
- PASS: Under ₹150 turns on and off, the Filters count follows it, and the Filters panel shows max price 150.
- PASS: Rating 4+ empties the list, because no dishes are rated yet. This is correct.
- PASS: The Meals tile selects and clears. Only Meals appears because only one nearby kitchen is taking orders and its dish is a Meal.
- PASS: "pa" shows grouped dishes with prices, Veg tags and "Not taking orders" on closed kitchens. Choosing one opens /dish/22.
- PASS: Recent searches lists the picked term, and Clear empties it.
- PASS: "maha" → Maharashtrian applies the cuisine filter and clears the field.
- PASS: The 1280 dropdown is 448 px wide and shows Dishes, Kitchens and Cuisines.

Expo web (direct `…expo.riker.replit.dev` origin, 5 tabs confirmed, 402×874):
- PASS: The new subtitle shows and "Up to 5" is gone. The chips and the Meals tile show, and scrollWidth is 402.
- PASS: The Under ₹150 chip and the Filters panel stay in sync (Max price 150). The Meals tile selects and clears.
- PASS: The full-screen search opens with the input focused. "pa" shows grouped dishes with "Not taking orders" where needed. Choosing one opens /dish/22.
- PASS: Recent searches and Clear work.
- PASS: Maharashtrian returns home with the cuisine chip and a filtered list, and the chip clears.

## Fixed during checks
- At 402 px the website search field was squeezed next to the Filters and Sort controls, so the suggestions dropdown was only about 36 px wide. On narrow screens the search field now takes its own full-width row, with Filters and Sort on the next line. Rechecked: the dropdown is 347 px wide and there is no overflow.

## Known notes
- The open dropdown covers the content below it, including the Filters and Sort row on phones, until it closes. This is normal overlay behaviour.
- Text typed in the website search still filters the list, and it persists for the browser session like the other filters.

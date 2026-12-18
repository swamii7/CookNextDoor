# B checks — Website Discover at Dadar West, Mumbai

- Date: 14 Dec 2026
- Site: https://7dfabbd9-4d12-4dc7-ab09-baf98495c0ce-00-3sszxvstfzntl.riker.replit.dev/
- Location set to: "Dadar West, G/N Ward"
- Widths: desktop 1280x800 and phone 402x874
- No code or data was changed.

| Item | Desktop | 402x874 | What was seen |
|---|---|---|---|
| B1 counts line | PASS | PASS | "1 kitchen available · 1 dish available · Nearest first" |
| B2 chef 23 card | PASS | PASS | See details below |
| B3 not-taking-orders section | PASS | PASS | Heading "Nearby kitchens not taking orders right now", listing 5 kitchens (below) |
| B4 sort control | PASS | PASS | "Sort: Nearest first", shown once |

## B2 details: "Asha's Mumbai Kitchen" (chef 23)
- **Price:** "₹125". The kitchen has only 1 dish, so a single price shows instead of a range.
- **Chef:** "Chef Asha Kulkarni" with the AK avatar.
- **Badges:** none. Chef 23 has no Verified or FSSAI badge.
- **Status:** "Taking pickups now".
- **Service lines**, each on its own line:
  - "Preparation: about 30 min"
  - "Pickup: available"
  - "Delivery: not available"
- **Distance:** "10 km" on desktop, "9.7 km" in an earlier phone run.
- **Dish:** "Test Mumbai Misal Pav", ₹125, "Veg", "8 portions left", with the "Add to cart" button below the dish.
- **"See all N dishes" link:** not testable, because the kitchen has only 1 dish.
- **Overflow at 402:** none. The card fits on screen, and nothing is cut off or scrolls sideways.

## B3 details
The not-taking-orders section lists these 5 kitchens:
- "Demo · Asha's Marathi Kitchen" (chef 17)
- "Demo · Meera's Breakfast Kitchen"
- "Demo · Arjun's Punjabi Kitchen"
- "Demo · Hetal's Home Kitchen"
- "Demo · Ayesha's Biryani Kitchen"

## Issues found (outside B1–B4)
1. **FAIL, heading:** after the location is changed from Panvel to Dadar, the desktop heading still reads "COOKING NEAR YOU IN PANVEL" while the location chip shows "Dadar West, G/N Ward". In an earlier run, this also stayed after a reload and also appeared at 402 width.
2. **Count mismatch:** the summary says 11 nearby kitchens, but only 6 are listed (1 taking orders and 5 not). The other 5 probably have no dishes in stock; this has not been confirmed.

## Screenshots (in attached_assets/testing_screenshot/)
- c5g3o0.jpg: desktop counts and sort, showing the stale Panvel heading
- wqq4f4.jpg: desktop chef 23 card and the not-taking-orders section
- 3gi4op.jpg: 402x874 counts and sort
- y1et4u.jpg: 402x874 chef 23 card and the not-taking-orders section

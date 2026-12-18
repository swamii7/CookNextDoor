# M checks: phone app (Expo web) at 402x874

- Date: 14 Dec 2026
- URL: https://7dfabbd9-4d12-4dc7-ab09-baf98495c0ce-00-3sszxvstfzntl.expo.riker.replit.dev/
  - The tester confirmed this exact address and the five tabs (Discover, Community, Cart, Orders, Account).
- Location: "Dadar, Ranade Road Extension, Dadar West … 400014".
- No code was changed and no order was placed. The tester's own browser cart now holds 2 × Test Mumbai Misal Pav.

| Item | Result | What was seen |
|---|---|---|
| M1 counts line | PASS | "1 kitchen available · 1 dish available" |
| M2 chef 23 card | **FAIL (partly)** | Shows "Asha's Mumbai Kitchen · ₹125 · 9.8 km", "Chef Asha Kulkarni" and "Taking pickups now". Separate lines: "Preparation: About 30 min", "Pickup: Available", "Delivery: Not available". The dish row reads "Test Mumbai Misal Pav ₹125 · 8 portions left", with the Add button below it. **No Veg/Non-Veg label on the dish row** (it appears only on the dish page). **Overflow:** the card itself fits, but elsewhere on the home screen the "Meet your chefs" names overlap and are cut off, and the category chips run past the right edge ("Sna…"). The page does not scroll sideways. |
| M3 not-taking-orders section | PASS | "Nearby kitchens not taking orders right now": Demo · Asha's Marathi Kitchen (chef 17), Demo · Meera's Breakfast Kitchen, Demo · Arjun's Punjabi Kitchen, Demo · Hetal's Home Kitchen, Demo · Ayesha's Biryani Kitchen. Chef 1 is not listed. |
| M4 dish 22 | **FAIL (partly)** | With quantity 2, the button reads "Add 2 to Cart · ₹250": PASS. The rating reads "Be the first to rate this dish": PASS. The allergen chips ("Contains Peanuts", "Contains Gluten / wheat", "Contains Mustard") are red, rgb(192, 57, 43): PASS. **Bold: FAIL** — the text does not look bold. The code uses the Inter_600SemiBold font, which is only semi-bold, and the browser reports a normal weight (400). |
| M5 chef 17 | **FAIL (partly)** | The page reads "A fictional kitchen for the Mumbai launch preview. Not a real seller. Ordering is not open." Menu rows read "10 left · Ordering opens soon". **"This cook hasn't set pickup hours yet" does not appear:** FAIL. No 09:00 or 21:00 appears: PASS. Dish 15's button reads "Kitchen not taking orders" and is greyed out; clicking it added nothing: PASS. |
| M6 cart line | PASS | "Test Mumbai Misal Pav", "₹125 × 2 = ₹250", kitchen Asha's Mumbai Kitchen, Food subtotal ₹250, Platform fee ₹0, "Continue to test checkout · ₹250" |
| M7 home heading | PASS | No Panvel. The top shows "Cook Next Door" and the chosen area: "Dadar, Ranade Road Extension, Dadar We…" (shortened to fit). The "What's cooking in your neighbourhood?" heading appears only before a place is chosen. The Panvel bug affects the website only. |

## Problems to fix (phone app)
1. The kitchen-card dish row has no Veg/Non-Veg label.
2. At 402 width, "Meet your chefs" names overlap and are cut off, and the category chips are cut off at the right edge.
3. Allergen text is red but not bold. It needs a bolder font (Inter_700Bold).
4. The chef 17 page shows "Ordering is not open" instead of "This cook hasn't set pickup hours yet".

## Screenshots (attached_assets/testing_screenshot/)
- 033q3f.jpg: address check and tabs
- 22w7ta.jpg: Dadar search
- 2sll1u.jpg: counts line and overlapping chef names
- 1c8tnl.jpg: chef 23 card and cut-off category chips
- byc21b.jpg: home top showing Dadar, no Veg label on the card
- lqsrzk.jpg: dish 22, quantity 2, "Add 2 to Cart · ₹250"
- gv8vt1.jpg: dish 22 allergen chips
- 19c40i.jpg: chef 17 page
- z7uzfm.jpg: dish 15 greyed-out button, nothing added
- 1ep16n.jpg: cart line "₹125 × 2 = ₹250"

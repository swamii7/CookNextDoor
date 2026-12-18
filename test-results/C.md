# C checks: website cart and checkout (development)

- **Date:** 14 Dec 2026
- **Site:** https://7dfabbd9-4d12-4dc7-ab09-baf98495c0ce-00-3sszxvstfzntl.riker.replit.dev/
- **Signed in as:** dev test login `customer1`
- **Viewport:** 1280x800
- **Location:** "Dadar West, G/N Ward"
- **Changes:** no code was changed. One test order was created (#20036), as expected; nothing was charged.

| Item | Result | What was seen |
|---|---|---|
| C1 add 2 of dish 22 | PASS | The button read "Add 2 to Cart · ₹250". A toast said "Added to cart – Test Mumbai Misal Pav × 2". The cart has one line: "Test Mumbai Misal Pav", "Chef: Asha Kulkarni", "Kitchen: Asha's Mumbai Kitchen", "Available · 8 portions left", "₹125 × 2 = ₹250". Totals: Subtotal ₹250, Estimated total ₹250 (taxes and delivery not configured), "Checkout ₹250". |
| Cart kitchen name | PASS | "Asha's Mumbai Kitchen" (not "Kitchen name not provided") |
| C2 second kitchen | Not testable on screen; PASS by code | All other nearby kitchens are not taking orders. Dish 15 "Kanda Poha" (chef 17), dish 17 "Idli Sambar" (chef 18) and dish 18 "Khaman Dhokla" (chef 19) show "Not taking orders" and "Pickup hours not set yet". Their Add buttons are disabled and read "Kitchen not taking orders". The second-kitchen prompt can't be triggered from the screen. See the code check below. |
| C3 checkout, Cash at Pickup | PASS | The notice reads "TEST CHECKOUT · NOT A REAL ORDER" and Pickup is selected by default. 14 windows were offered for Mon 14 Dec: 2:00 pm, 2:30 pm, 3:00 pm … 8:30 pm, each "Kitchen capacity: 20 portions". Chose 2:00 pm, then "Cash at Pickup" (UPI is also offered), then ticked the test acknowledgement and clicked "Place test order". The confirmation page at /test-orders/20036 shows "Order #20036", "ORDER PLACED", "Asha's Mumbai Kitchen", "2 × Test Mumbai Misal Pav", food ₹250, platform fee ₹0, test total ₹250, "Test only, nothing charged". A notification said "Test order received – Test #20036 is waiting for the chef. No payment collected." |
| C4 order in Orders | PASS | /orders → "Test orders" shows "Asha's Mumbai Kitchen #20036 · pickup Mon, 14 Dec, 2:00 pm", status "REQUESTED", "2× Test Mumbai Misal Pav", "TEST ORDER", "₹250 not charged", with a Cancel Order link. |

## C2 code check (the "start a new cart" prompt)
- **Where:** `artifacts/cooknextdoor/src/hooks/use-cart.tsx`, in `addItem`.
- **When it fires:** the cart already has items, and the new item is from a different chef (`items[0].chefId !== item.chefId`) or in a different currency.
- **What it does:** shows the browser prompt "Your cart contains items from another chef or in a different currency. Clear cart and add this item?"
  - OK clears the cart and adds the new item.
  - Cancel adds nothing.
- **Why it can't be reached today:** only chef 23 is taking orders, and every other kitchen's Add button is disabled. To test it, a second kitchen must have saved pickup hours.

## Observations
1. **Status wording differs:** the confirmation page shows "ORDER PLACED", while the Orders list shows "REQUESTED" for the same order.
2. **Stale heading (same bug as in B.md):** the home page heading still reads "COOKING NEAR YOU IN PANVEL" after the location is set to Dadar West.
3. **Checkout shows 09:00–21:00 for chef 23:** this is correct, because those are chef 23's saved hours, every day.

## Screenshots (attached_assets/testing_screenshot/)
- 4pcclg.jpg: sign-in page
- 6u57af.jpg: home page after sign-in
- w6tuoc.jpg: cart empty before the test
- a6krvj.jpg: location picker
- 1wonna.jpg: home page at Dadar West, with the heading still showing Panvel
- j227fo.jpg: dish 22, quantity 2, "Add 2 to Cart · ₹250"
- nshquu.jpg: Added to cart toast, cart badge 2
- bs3th4.jpg: cart line "₹125 × 2 = ₹250", kitchen name and totals
- 4cqqqq.jpg: dish 15, disabled button
- hbey1k.jpg: dish 17, disabled button
- k2yw05.jpg: dish 18, disabled button
- 5bc5fr.jpg: checkout pickup windows
- ltym7l.jpg: 2:00 pm window selected
- 1b4ph4.jpg: contact details filled
- 8nbyv4.jpg: Cash at Pickup selected
- lt6514.jpg: test acknowledgement ticked
- 7b9wi8.jpg: confirmation for test order #20036
- vwp2hi.jpg: Orders list showing #20036

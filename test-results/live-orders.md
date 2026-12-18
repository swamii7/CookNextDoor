# Can a customer order on the live site? No.

Checked 15 December 2026, around 10:31 UTC (16:01 IST). Both https://app.cooknextdoor.ai and https://CookNextDoor.replit.app gave the same results. Production database SELECTs only. No login, order submission or payment attempted.

**There are no pickup windows, even for test orders.** None of the six approved kitchens has saved pickup hours. Sign-in also appears broken on both domains. The published checkout offers test orders only.

## 1–3. Live kitchens, production schedules and pickup windows

On both hosts, `GET /api/market/kitchens` returned HTTP 400, “Choose between 1 and 50 kitchen IDs.” Using all approved production IDs, `GET /api/market/kitchens?ids=10,11,12,13,14,15` returned HTTP 200 and six kitchens. `GET /api/market/kitchens/<id>/slots` returned HTTP 200 `[]` for every ID on both hosts.

| ID | Production pickup area | Available | Live reason | Stocked dishes | Panvel km | Dadar km | Windows |
|---:|---|---|---|---:|---:|---:|---:|
| 10 | Dadar West, Mumbai | false | This cook hasn't set pickup hours yet. | 2 | 29.52 | 0.06 | 0 |
| 11 | Matunga, Mumbai | false | This cook hasn't set pickup hours yet. | 1 | 28.40 | 1.56 | 0 |
| 12 | Ghatkopar, Mumbai | false | This cook hasn't set pickup hours yet. | 1 | 24.84 | 10.22 | 0 |
| 13 | Bandra West, Mumbai | false | This cook hasn't set pickup hours yet. | 1 | 31.09 | 4.74 | 0 |
| 14 | Andheri West, Mumbai | false | This cook hasn't set pickup hours yet. | 1 | 34.85 | 13.21 | 0 |
| 15 | Not recorded | false | This cook hasn't set pickup hours yet. | 1 | 0.98 | 28.52 | 0 |

Production `kitchen_settings`: **0 rows**. No chef has saved hours; none has a saved pause flag. All seven stocked dishes are published, priced in INR and have `quantity_available > 0`. Stock alone does not enable checkout.

Within 15 km: **Panvel #15; Dadar #10–14. None accepts orders.** Approximate straight-line distances use the kitchen's approximate coordinates where available, otherwise its saved coordinates, measured from Panvel (18.9895249, 73.1221935) and Dadar (19.0180, 72.8436). A customer's exact location may differ.

## 4. Sign-in and checkout

Both `/sign-in` pages returned HTTP 200 HTML but rendered blank with no Clerk form. Both served `/assets/index-Bma00ud9.js`. Its only `pk_live_` key decodes to **`clerk.www.cooknextdoor.ai`**, not the requested `clerk.cooknextdoor.ai`. The configured host failed TLS negotiation for the Clerk browser script and `/v1/environment`. The intended host's `/v1/environment` returned HTTP 200. Successful login was not verified.

**Sign-in is required.** The live bundle says “Sign in to place a test order”. Anonymous `GET /api/market/test-orders` returned HTTP 401 “Please sign in.” on both hosts. `/api/auth/test/session` reported test login disabled on both. Test login and test ordering are separate settings.

## 5. Checkout and production order counts

The deployed checkout says “Only test orders are currently available. You won't be charged online or at pickup.” Cash at Pickup and UPI are test preferences. The button says “Place test order”; this flow uses `/api/market/test-orders`, not Stripe payment collection.

- `market_test_orders`: **1 completed**, explicitly `isTest=true`; **0 non-test** marketplace orders.
- Legacy `orders`: **18** separate records. **14** marked paid with no Stripe payment intent ID and **4** expired with a payment intent ID. This table has no test flag. Neither a paid label nor an intent ID proves a real charge.
- **19 records across both tables.** There are 18 records outside the test-order table, but the database alone cannot establish how many, if any, were genuine non-test purchases.

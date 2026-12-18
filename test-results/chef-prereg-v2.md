# Chef pre-registration v2 — owner's field list (14 Dec 2026)

No GitHub push, no publish. Only chef pre-registration files were changed; no Batch 1–4 files were touched. The table had 0 rows before the change and has 0 rows after the checks.

## What changed
**Form (`/join-as-chef`)** — six headed sections in the owner's order, then consent and submit. Choices use compact pills or segmented buttons, not dropdowns (City keeps its existing select).
- **Personal details:** Full name*, Mobile number (WhatsApp number)* (+91, still unique), Email address (optional), Age* (18–100, "You must be 18 or older"), Residential area / locality*, PIN code*, City*.
- **Kitchen and cooking details:** What type of food do you specialise in?* (placeholder "e.g. Maharashtrian thali, Gujarati snacks, biryani"), Veg / Non-Veg / Both*, Do you currently prepare homemade food for selling?* Yes / No.
- **Menu and pricing:** food items to sell* (textarea, 500 max, with counter); price range per meal* (Below ₹100 | ₹100–₹150 | ₹150–₹200 | ₹200–₹300 | Above ₹300).
- **Availability:** orders per day* (1–5 | 6–10 | 11–20 | More than 20); preferred working hours* (multi-select, at least one: Morning 7–11 AM, Afternoon 11 AM–3 PM, Evening 3–7 PM, Night 7–11 PM).
- **Delivery and food safety:** FSSAI registration/licence* (Yes / No / Applied, awaiting). The 14-digit number field appears only for Yes and is required then. The delivery question is Customer pickup / Self-delivery / Both.
- **Regarding Cook Next Door:** previously sold online* (Yes / No). "Platform name"* (max 100) appears only for Yes. Interest* (Yes, definitely / Interested, would like to know more / Maybe, need more details). Onboarding discussion* (Yes / No).
- Consent checkbox, hidden honeypot, and the success, already-registered and error screens are kept.
- Errors show inline. On submit, the page scrolls to the first invalid field in page order and focuses it. This works for both form-side errors and errors sent back by the server.
- Switching FSSAI away from Yes, or previously-sold to No, clears the hidden number or platform name.

**Server**
- OpenAPI updated first, then codegen.
- DB columns were added via the schema and `db push`: age, sells_homemade_food, menu_items, price_range, daily_orders, working_hours (text[]), fssai_status, fssai_number, delivery_preference, sold_online_before, previous_platform, interest, onboarding_call.
- Enums are stored as codes: below_100…above_300, 1_5…20_plus, morning/afternoon/evening/night, yes/no/applied, pickup/self_delivery/both, yes/interested/maybe.
- Validation follows the same rules as the form:
  - Age must be a whole number from 18 to 100.
  - Every enum is checked.
  - Working hours must have at least one valid value. They are de-duplicated and stored in day order.
  - Food items: 2–500 characters.
- Conditional rules are checked even when other fields are also wrong:
  - FSSAI = Yes requires exactly 14 digits.
  - FSSAI = No or Applied with a number is rejected.
  - Previously sold = Yes requires a platform name.
  - Previously sold = No with a platform name is rejected.
- The FSSAI number is stored as the chef typed it and is not verified.

**Admin (`/admin` → Chef pre-registrations)**
- Main columns: Name, Mobile, Age, Locality / PIN (with city), Specialities (with Veg/Non-Veg), Price / meal, Orders / day, Interest, Onboarding call, Registered (IST).
- A chevron on each row expands the details: email, currently prepares food for selling, food items, working hours, FSSAI status, FSSAI number with a "self-declared, not verified" badge, delivery preference, previously sold online with the platform name, and source.
- Search still works by name, mobile or PIN.
- The CSV has every field with readable headers and values (e.g. "₹100–₹150", "Morning (7–11 AM); Evening (3–7 PM)", "Yes, definitely"). The FSSAI column is headed "FSSAI number (self-declared, unverified)". The formula-injection guard is kept.

## Files changed
- `lib/api-spec/openapi.yaml` (ChefPreregistrationInput, ChefPreregistration) and the regenerated client/zod files
- `lib/db/src/schema/chef-preregistrations.ts`
- `artifacts/api-server/src/lib/chefPreregistration.ts`: enums, labels, schema, `validatePreregistration` conditional rules
- `artifacts/api-server/src/routes/chef-preregistrations.ts`: insert, list, CSV
- `artifacts/api-server/src/routes/chef-preregistrations.test.ts`
- `artifacts/cooknextdoor/src/pages/chef-preregister.tsx`
- `artifacts/cooknextdoor/src/admin/chef-preregistrations-admin.tsx`

## Automated checks
| Check | Result |
|---|---|
| codegen @workspace/api-spec | ok |
| db push | changes applied (0 rows) |
| typecheck @workspace/cooknextdoor | pass |
| typecheck @workspace/cooknextdoor-mobile | pass |
| typecheck @workspace/api-server | pass |
| api-server vitest | 32 files, 198 tests passed (was 179; 19 new) |

New tests:
- A full valid submission stores every new field: FSSAI number, trimmed platform, and working hours de-duplicated and ordered.
- These are rejected:
  - age 17, with the exact message
  - FSSAI Yes with no number, 13 digits, or a non-digit
  - FSSAI No or Applied with a number
  - previously sold Yes with a blank platform
  - previously sold No with a platform
  - empty working hours, or an unknown working-hours value
  - invalid price range, orders per day, FSSAI status, delivery or interest values
  - a non-boolean Yes/No answer, a missing onboarding answer, food items over 500 characters
- The admin list returns the new fields.
- The CSV has the new headers and readable values.
- All existing tests still pass.

API Server and website workflows were restarted.

## Browser checks
- PASS at 402×874: sections and headings appear in order, with no overflow (scrollWidth 387/402). No overflow at 360×800 either (345/360).
- PASS: submitting the empty form shows inline errors and focuses Full name.
- PASS: FSSAI Yes with "12345" scrolls to the FSSAI number field and shows the 14-digit error.
- PASS after fix: Age 17 shows "You must be 18 or older" and the page scrolls to Age.
- PASS: a full entry was submitted (Age 35, FSSAI Yes + 12345678901234, previously sold Yes + "Test Platform", Morning + Evening, and the other answers). It showed "Thank you, Prereg!".
- PASS at 1280×800 on /admin:
  - The row shows all main columns.
  - The expanded row shows working hours, the FSSAI number with the "self-declared, not verified" badge, and "Yes — Test Platform".
  - Searching by PIN finds the row.
- PASS at 1280×800: the form on /join-as-chef has no overflow.
- PASS: the CSV (downloaded with the admin session) contains the entry with all 23 columns and readable values.

## Fixed during checks
- On the form, the age check was missing because an edit had not applied, so Age 17 got no message in the browser. The server already rejected it. The form check was added and rechecked in the browser.

## Cleanup
- The test entry was deleted, and `chef_preregistrations` has 0 rows. Rows created by the automated tests are removed when the tests finish.
- The temporary admin session cookie file was removed.

## Not done / notes
- FSSAI numbers are not verified against FSSAI. The admin page and CSV label them as self-declared.
- When the CSV is opened in Excel, the 14-digit FSSAI number may be shown in scientific notation, because Excel treats it as a number. The value in the file is correct.
- City stays a small select, as in the current form. All new choices use pills.

---
name: Website and mobile development scope
description: User-approved Android and iPhone development, shared website behavior, and deferred payment collection.
---

Mobile development has resumed for Android and iPhone alongside the website.

**Why:** The user superseded the previous website-only hold by asking to turn the website into an app and selecting “Android and iPhone.”

**How to apply:** Reuse the existing Expo app and shared backend, preserving the website. Bring customer and chef flows to mobile; payment collection and payouts remain deferred.

The user requested a separate chef website and removal of chef-management sections from the customer website. Public customer-facing chef profiles remain part of food discovery.

The user changed direction after removing the separate chef artifact: add Chef Portal as a tab inside the customer website, not an external link opening a new browser tab.

**Why:** The user repeatedly clarified “chef portal add to customer side, add it as a tab.”

**How to apply:** Integrate the chef workspace into customer-site navigation while retaining role and ownership protections. This supersedes the earlier request for a separate chef website.

Registered chefs must be visible to customers even before publishing dishes.

**Why:** The user said “when a chef is registered it should be visible to user side.”

**How to apply:** Keep public chef discovery separate from chef-management access; a missing menu must not hide a registered, accepted chef.

The user temporarily requested automatic acceptance of all new and pending chef applications, without manual approval.

**Why:** The user said “for now … remove application approval accept all applications.”

**How to apply:** Keep sign-in and input validation; automatic acceptance grants chef access but must not imply identity, kitchen, or food-safety verification. Restore manual review only when requested.

Cashout should have a visible feature page, but payment methods and payouts remain deferred.

**Why:** The user explicitly deferred that setup until later.

**How to apply:** Keep cashout unavailable in the integrated chef portal until setup is requested.

Cash on delivery is an option only for now; payment-system implementation is deferred.

**Why:** The user said “Cash on delivery add option just option will add payment system later.”

**How to apply:** Show the option as coming soon without enabling cash order placement or changing existing payment processing.

Customers should choose a location first so they can see whether chefs are available nearby.

**Why:** The user asked for a “location first option” to determine chef availability.

**How to apply:** Keep location-first discovery and distinguish nearby registered chefs from published meal availability and courier delivery eligibility.

Chilli/spice-level options apply to chef menus only, not community food.

**Why:** The user explicitly chose “Chef menus only” when asked about the scope.

**How to apply:** Keep chef dish spice controls and customer menu labels consistent; do not extend them to Community Shelf without a new request.

India is the first launch market.

**Why:** The user said “we are working to launch in india first” and requested transforming the existing website to Indian food.

**How to apply:** Prioritize India-first content and localisation. U.S. assumptions and integrations must not be treated as launch-ready for India; preserve historical transaction currency when localising prices.

Mumbai is the first launch city, and the user approved replacing demo chefs and menus with Indian demo content.

**Why:** The user answered “Mumbai first” and chose “Replace with Indian demo content.”

**How to apply:** Preserve real accounts and historical orders. Archive unowned original demos rather than reusing their identities for Mumbai kitchens. Keep new demo kitchens clearly labelled and unverified.

INR is the website and chef portal's primary currency, including earnings and cashout summaries.

**Why:** The user explicitly requested “change currency to INR”. Relabelling historical USD amounts would misrepresent money.

**How to apply:** Show INR-only aggregates; preserve historical transaction currency in storage. The user approved estimated INR equivalents and then requested “remove usd from everywhere”. Both customer and chef website displays use rupees, with historical estimates labelled and dated. Do not expose a dollar currency choice in menu editing. Saving a legacy menu price as INR still requires explicit repricing confirmation; display conversion must not change historical transactions or cashout balances.

Adding an item must keep the customer on their current page; never automatically redirect to the cart.

**Why:** The user repeated this navigation requirement.

**How to apply:** Show an add confirmation and let customers open the cart themselves.

Food categories must be separate from cuisines: Breakfast, Fast Food, Snacks, Desserts and Meals, available across all cuisines.

**Why:** The user repeated this browsing requirement.

**How to apply:** Keep category and cuisine filters independent and combinable; chefs assign a food category to their dishes.

Customer-side “Notify Me” must store contact details for future notifications and explicitly confirm successful registration.

**Why:** The user repeated this requirement and specified the customer side.

**How to apply:** Confirm only after a successful database save, on both discovery and checkout. Do not imply a notification has already been sent.

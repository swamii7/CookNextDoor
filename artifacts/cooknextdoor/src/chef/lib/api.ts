// The shared API service is mounted at /api on the domain root (not under
// the /chef-portal route), so raw fetches must not prefix this app's BASE_URL.
export const API_BASE = "";

/** Customer site root. The portal is a nested wouter route at /chef-portal,
 * so "~" escapes the nest back to the app root (same browser tab). */
export const CUSTOMER_SITE_URL = "~/";

import { formatMoney } from "@/lib/money";
export { INR_REFERENCE as CHEF_USD_INR_REFERENCE } from "@/lib/money";

/** Dated display-only reference, not a live quote or a settlement rate. */

/** Portal aggregates are INR only; legacy USD records get a labelled estimate. */
export function money(n: number | null | undefined, currency: string = "INR") {
  return formatMoney(n, currency);
}

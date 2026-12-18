import type { ChefPreregistrationRow } from "@workspace/db";
import { PREREG_LABELS } from "./chefPreregistration";

/** Shared by the admin CSV export and the Google Sheet mirror so both read the same. */
export const PREREG_TABLE_HEADER = [
  "Registered (IST)", "Full name", "Mobile (WhatsApp)", "Email", "Age", "Residential area / locality", "PIN code", "City",
  "Food speciality", "Veg / Non-Veg", "Currently prepares homemade food for selling", "Food items to sell", "Price range per meal",
  "Orders per day", "Preferred working hours", "FSSAI registration/licence", "FSSAI number (self-declared, unverified)",
  "How customers receive orders", "Previously sold online", "Previous platform", "Interest in joining",
  "Available for onboarding discussion", "Source host",
];

const IST = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short", hour12: false });

export function preregTableRow(r: ChefPreregistrationRow): (string | number | null)[] {
  const L = PREREG_LABELS;
  const label = (map: Record<string, string>, v: string) => map[v] ?? v;
  const yn = (v: boolean) => (v ? "Yes" : "No");
  return [IST.format(r.createdAt), r.fullName, r.mobile, r.email, r.age, r.locality, r.pincode, r.city,
    r.cuisines, label(L.foodType, r.foodType), yn(r.sellsHomemadeFood), r.menuItems, label(L.priceRange, r.priceRange),
    label(L.dailyOrders, r.dailyOrders), r.workingHours.map(h => label(L.workingHours, h)).join("; "), label(L.fssaiStatus, r.fssaiStatus),
    r.fssaiNumber, label(L.deliveryPreference, r.deliveryPreference), yn(r.soldOnlineBefore), r.previousPlatform,
    label(L.interest, r.interest), yn(r.onboardingCall), r.sourceHost];
}

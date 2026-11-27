import { INR_REFERENCE } from "./money";

export const CUSTOMER_PLATFORM_FEE_INR = 0;

/** Display-only preview. Never changes stored legacy prices or transaction currencies. */
export function previewOrderTotal(subtotal: number, currency: string, itemCount: number) {
  const code = currency.toUpperCase();
  const platformFee = itemCount > 0 ? CUSTOMER_PLATFORM_FEE_INR : 0;
  if (!Number.isFinite(subtotal) || subtotal < 0 || !["INR", "USD"].includes(code)) {
    return { platformFee, total: null, estimated: false };
  }
  const foodInr = Math.round(subtotal * (code === "USD" ? INR_REFERENCE.rate : 1) * 100) / 100;
  return { platformFee, total: Math.round((foodInr + platformFee) * 100) / 100, estimated: code === "USD" };
}

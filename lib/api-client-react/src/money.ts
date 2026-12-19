/**
 * Currency-aware money formatting.
 * Records carry their own currency. Legacy rows without one are USD
 * (backend default) and must never be relabelled as INR.
 */
export type CurrencyCode = "INR" | "USD" | (string & {});

export const LEGACY_CURRENCY = "USD";
export const DEFAULT_NEW_CURRENCY = "INR";
export const INR_REFERENCE = {
  rate: 95.78,
  date: "12 October 2026",
  source: "https://api.frankfurter.dev/v1/2026-10-12?base=USD&symbols=INR",
};

export interface HasCurrency { currency?: string | null }

export function currencyOf(record: HasCurrency | null | undefined): string {
  const c = record?.currency;
  return typeof c === "string" && c.trim() ? c.trim().toUpperCase() : LEGACY_CURRENCY;
}

export function formatMoney(amount: number | null | undefined, currency: string = DEFAULT_NEW_CURRENCY): string {
  const originalCode = (currency || LEGACY_CURRENCY).toUpperCase();
  const estimated = originalCode === LEGACY_CURRENCY;
  if (!estimated && originalCode !== "INR") return "Rupee value unavailable";
  const code = "INR";
  const n = (amount ?? 0) * (estimated ? INR_REFERENCE.rate : 1);
  try {
    return `${estimated ? "≈ " : ""}${new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: code,
      minimumFractionDigits: code === "INR" && Number.isInteger(n) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(n)}`;
  } catch {
    return `${code} ${n.toFixed(2)}`;
  }
}

/** Format a value taken from a record that carries (or lacks) a currency. */
export function priceOf(record: HasCurrency | null | undefined, amount: number | null | undefined): string {
  return formatMoney(amount, currencyOf(record));
}

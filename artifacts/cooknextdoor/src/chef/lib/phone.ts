/**
 * Phone normalization to E.164 (what our courier partner requires,
 * e.g. +919820012345). Mirrors the server-side rules in
 * artifacts/api-server/src/lib/phone.ts — keep the two in sync.
 *
 * Returns:
 *  - "" for empty/blank input (no phone on file)
 *  - the E.164 string when the input can be parsed
 *  - null when the input cannot be parsed into a valid number
 */
export function normalizePhoneE164(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return "";

  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");

  if (hasPlus) {
    if (/^[1-9]\d{7,14}$/.test(digits)) return `+${digits}`;
    return null;
  }

  // Indian mobile: 10 digits starting 6-9, optionally prefixed 0 or 91.
  const local = digits.replace(/^(?:91|0)(?=[6-9]\d{9}$)/, "");
  if (/^[6-9]\d{9}$/.test(local)) return `+91${local}`;
  return null;
}

export const PHONE_ERROR_MESSAGE =
  "Enter a valid phone number, e.g. 98200 12345 or +91 98200 12345";

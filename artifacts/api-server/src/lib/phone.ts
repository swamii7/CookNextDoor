/**
 * Phone normalization to E.164 (what DoorDash requires, e.g. +15551234567).
 *
 * Accepts common US formats — "(555) 123-4567", "555.123.4567",
 * "1-555-123-4567", "+1 555 123 4567" — and international numbers already in
 * +country-code form. Returns:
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
    // International: E.164 is 8-15 digits, first digit non-zero.
    if (/^[1-9]\d{7,14}$/.test(digits)) return `+${digits}`;
    return null;
  }

  // Assume US/Canada for bare numbers.
  if (/^\d{10}$/.test(digits) && digits[0] !== "0" && digits[0] !== "1") {
    return `+1${digits}`;
  }
  if (/^1\d{10}$/.test(digits) && digits[1] !== "0" && digits[1] !== "1") {
    return `+${digits}`;
  }
  return null;
}

/** True when the string is already a valid E.164 number. */
export function isE164(phone: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(phone);
}

/**
 * Sandbox fallback when no valid phone is on file. DoorDash requires a
 * phone on every call; this is DoorDash's documented test number.
 */
export const DEFAULT_PICKUP_PHONE = "+16505555555";

/**
 * Resolves a stored phone value to a guaranteed-valid E.164 dispatch phone.
 * `fellBack` is true when a non-empty stored value could not be parsed.
 * Used for every DoorDash call (quotes and delivery creation) so a legacy
 * malformed phone can never reach the API raw.
 */
export function toDispatchPhone(raw: string | null | undefined): {
  phone: string;
  fellBack: boolean;
} {
  if (!raw) return { phone: DEFAULT_PICKUP_PHONE, fellBack: false };
  const normalized = normalizePhoneE164(raw);
  if (normalized && isE164(normalized)) {
    return { phone: normalized, fellBack: false };
  }
  return { phone: DEFAULT_PICKUP_PHONE, fellBack: true };
}

export const PHONE_ERROR_MESSAGE =
  "Enter a valid phone number, e.g. (555) 123-4567 or +15551234567";

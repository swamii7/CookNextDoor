/** India-first chef contact input; legacy courier normalization stays unchanged. */
export function normalizeIndiaPhone(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return "";
  const digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) {
    return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
  }
  const local = digits.replace(/^(?:91|0)(?=[6-9]\d{9}$)/, "");
  return /^[6-9]\d{9}$/.test(local) ? `+91${local}` : null;
}
export const INDIA_PHONE_ERROR = "Enter a valid mobile number, e.g. 98200 12345 or +91 98200 12345.";

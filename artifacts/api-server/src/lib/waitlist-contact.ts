import { z } from "zod";
import { normalizeIndiaPhone } from "./indiaPhone";

/** Store one canonical contact form for future notifications. */
export function normalizeWaitlistContact(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.includes("@")) {
    const result = z.string().email().max(254).safeParse(trimmed);
    return result.success ? trimmed.toLowerCase() : null;
  }
  if (!/^\+?[\d\s().-]+$/.test(trimmed)) return null;
  return normalizeIndiaPhone(trimmed) || null;
}

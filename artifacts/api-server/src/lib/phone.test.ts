import { describe, it, expect } from "vitest";
import {
  normalizePhoneE164,
  isE164,
  toDispatchPhone,
  DEFAULT_PICKUP_PHONE,
} from "./phone.ts";

describe("normalizePhoneE164", () => {
  it("parses common US formats to E.164", () => {
    expect(normalizePhoneE164("(555) 123-4567")).toBe("+15551234567");
    expect(normalizePhoneE164("555.123.4567")).toBe("+15551234567");
    expect(normalizePhoneE164("1-555-123-4567")).toBe("+15551234567");
    expect(normalizePhoneE164("+1 555 123 4567")).toBe("+15551234567");
    expect(normalizePhoneE164("+447911123456")).toBe("+447911123456");
  });

  it("returns empty string for blank input", () => {
    expect(normalizePhoneE164("")).toBe("");
    expect(normalizePhoneE164("   ")).toBe("");
  });

  it("rejects unparseable input", () => {
    expect(normalizePhoneE164("abc")).toBeNull();
    expect(normalizePhoneE164("123")).toBeNull();
    expect(normalizePhoneE164("012-345-6789")).toBeNull();
    expect(normalizePhoneE164("+0123456789")).toBeNull();
    expect(normalizePhoneE164("call me maybe")).toBeNull();
  });
});

describe("isE164", () => {
  it("detects valid E.164", () => {
    expect(isE164("+15551234567")).toBe(true);
    expect(isE164("5551234567")).toBe(false);
    expect(isE164("")).toBe(false);
  });
});

describe("toDispatchPhone", () => {
  it("always yields a valid E.164 phone for DoorDash", () => {
    // Legacy malformed value: explicit fallback, flagged for logging.
    expect(toDispatchPhone("front door, ask for Sam")).toEqual({
      phone: DEFAULT_PICKUP_PHONE,
      fellBack: true,
    });
    // Legacy un-normalized but parseable value: normalized, no fallback.
    expect(toDispatchPhone("(555) 123-4567")).toEqual({
      phone: "+15551234567",
      fellBack: false,
    });
    // No phone on file: fallback without a warning.
    expect(toDispatchPhone(null)).toEqual({
      phone: DEFAULT_PICKUP_PHONE,
      fellBack: false,
    });
    expect(toDispatchPhone("")).toEqual({
      phone: DEFAULT_PICKUP_PHONE,
      fellBack: false,
    });
    // Every possible output is valid E.164.
    for (const raw of ["garbage", null, "555-123-4567", "+15551234567"]) {
      expect(isE164(toDispatchPhone(raw).phone)).toBe(true);
    }
  });
});

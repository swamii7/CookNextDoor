import { describe, expect, it } from "vitest";
import { normalizeWaitlistContact } from "./waitlist-contact";

describe("notification signup contacts", () => {
  it("normalizes email and Indian mobile contacts", () => {
    expect(normalizeWaitlistContact(" Chef@Example.com ")).toBe("chef@example.com");
    expect(normalizeWaitlistContact("98200 12345")).toBe("+919820012345");
    expect(normalizeWaitlistContact("+91 98200 12345")).toBe("+919820012345");
  });
  it("rejects blanks, malformed email and arbitrary text", () => {
    for (const value of ["", "abc", "a@", "foo@bar", "call 9820012345", "123"]) {
      expect(normalizeWaitlistContact(value)).toBeNull();
    }
  });
});

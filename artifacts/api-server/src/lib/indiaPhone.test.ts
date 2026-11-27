import { describe, expect, it } from "vitest";
import { normalizeIndiaPhone } from "./indiaPhone";
describe("India chef contact numbers", () => {
  it.each(["9820012345", "09820012345", "919820012345", "+91 98200 12345"])("normalizes %s", phone => {
    expect(normalizeIndiaPhone(phone)).toBe("+919820012345");
  });
  it("preserves explicit international historic contacts", () => expect(normalizeIndiaPhone("+1 555 123 4567")).toBe("+15551234567"));
  it("rejects ambiguous or short local numbers", () => {
    expect(normalizeIndiaPhone("5551234567")).toBeNull();
    expect(normalizeIndiaPhone("982001")).toBeNull();
  });
});

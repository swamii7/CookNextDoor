import { describe, expect, it } from "vitest";
import { communityTiming } from "./communityTiming";

const now = Date.parse("2026-10-10T12:00:00Z");
describe("community pickup windows", () => {
  it("preserves untimed legacy posts", () => {
    expect(communityTiming({}, now)).toEqual({ readyAt: null, endsAt: null });
  });
  it("accepts food ready now and normalizes timezone offsets", () => {
    const result = communityTiming({ endsAt: "2026-10-10T19:30:00+05:30" }, now);
    expect(result.endsAt?.toISOString()).toBe("2026-10-10T14:00:00.000Z");
  });
  it("accepts a scheduled pickup window", () => {
    expect(communityTiming({ readyAt: "2026-10-10T13:00:00Z", endsAt: "2026-10-10T14:00:00Z" }, now).readyAt).toBeInstanceOf(Date);
  });
  it.each([
    { endsAt: "invalid" },
    { readyAt: "invalid", endsAt: "2026-10-10T14:00:00Z" },
    { endsAt: "2026-10-10T12:00:00Z" },
    { endsAt: "2026-10-10T11:00:00Z" },
    { readyAt: "2026-10-10T14:00:00Z" },
    { readyAt: "2026-10-10T14:00:00Z", endsAt: "2026-10-10T14:00:00Z" },
    { readyAt: "2026-10-10T15:00:00Z", endsAt: "2026-10-10T14:00:00Z" },
  ])("rejects invalid pickup window %j", input => {
    expect(() => communityTiming(input, now)).toThrow();
  });
});

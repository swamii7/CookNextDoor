import { describe, it, expect } from "vitest";
import { areaLabelFromAddress } from "./geocode";

describe("areaLabelFromAddress", () => {
  it("joins area and city", () => {
    expect(areaLabelFromAddress({ suburb: "Dadar West", city: "Mumbai" })).toBe("Dadar West, Mumbai");
  });
  it("falls back through area fields and drops duplicates", () => {
    expect(areaLabelFromAddress({ town: "Panvel", county: "Raigad" })).toBe("Panvel, Raigad");
    expect(areaLabelFromAddress({ city: "Mumbai" })).toBe("Mumbai");
    expect(areaLabelFromAddress({ town: "Panvel" })).toBe("Panvel");
  });
  it("prefers a locality over a municipal ward", () => {
    expect(areaLabelFromAddress({ suburb: "F/N Ward", residential: "Dadar Parsi Colony", city: "Mumbai" })).toBe("Dadar Parsi Colony, Mumbai");
    expect(areaLabelFromAddress({ suburb: "F/N Ward", city: "Mumbai" })).toBe("F/N Ward, Mumbai");
  });
  it("returns null when nothing usable is named", () => {
    expect(areaLabelFromAddress(undefined)).toBeNull();
    expect(areaLabelFromAddress({})).toBeNull();
  });
});

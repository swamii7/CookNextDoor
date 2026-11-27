import { describe, expect, it } from "vitest";
import { DEFAULT_DISCOVERY_FILTERS as defaults, filterAndSortDishes, inrPrice } from "../../../cooknextdoor/src/lib/discovery-filters";
import { isFssaiLicensed, validLicenseDate } from "./fssai";

const dish = (id: number, overrides = {}) => ({
  id, chefName: "Asha", chefKitchenName: "Mumbai Tiffins", price: 100, currency: "INR",
  preparationMinutes: 30 as number | null, rating: 4.5, ratingCount: 5, chefFssaiLicensed: false,
  ...overrides,
});

describe("discovery filters and sorting", () => {
  it("combines kitchen search, price, preparation, reviews and FSSAI", () => {
    const dishes = [dish(1, { chefFssaiLicensed: true }), dish(2), dish(3, { preparationMinutes: null }),
      dish(4, { chefFssaiLicensed: true, ratingCount: 0 }), dish(5, { chefFssaiLicensed: true, price: 300 })];
    const filters = { ...defaults, chef: " MUMBAI ", minPrice: "80", maxPrice: "200", maxPrep: "30", minRating: "4", fssaiOnly: true };
    expect(filterAndSortDishes(dishes, filters).map(d => d.id)).toEqual([1]);
    expect(filterAndSortDishes(dishes, { ...defaults, chef: "asha" })).toHaveLength(5);
  });
  it("excludes unknown prep and unreviewed dishes when constrained, sorts them last otherwise", () => {
    const dishes = [dish(1, { preparationMinutes: null, ratingCount: 0 }), dish(2, { preparationMinutes: 20 }), dish(3)];
    expect(filterAndSortDishes(dishes, { ...defaults, sort: "fastest" }).map(d => d.id)).toEqual([2, 3, 1]);
    expect(filterAndSortDishes(dishes, { ...defaults, sort: "rating" }).map(d => d.id)).toEqual([2, 3, 1]);
    expect(filterAndSortDishes(dishes, { ...defaults, maxPrep: "15" })).toEqual([]);
  });
  it("compares INR equivalents instead of raw legacy dollar amounts", () => {
    const dishes = [dish(1, { price: 2, currency: "USD" }), dish(2, { price: 150 })];
    expect(inrPrice(dishes[0])).toBe(191.56);
    expect(filterAndSortDishes(dishes, { ...defaults, maxPrice: "170" }).map(d => d.id)).toEqual([2]);
    expect(filterAndSortDishes(dishes, { ...defaults, sort: "price-low" }).map(d => d.id)).toEqual([2, 1]);
    expect(filterAndSortDishes(dishes, { ...defaults, sort: "price-high" }).map(d => d.id)).toEqual([1, 2]);
  });
  it("rejects invalid price ranges and preserves nearest order and input", () => {
    const dishes = [dish(2), dish(1)];
    expect(filterAndSortDishes(dishes, defaults).map(d => d.id)).toEqual([2, 1]);
    for (const filters of [{ minPrice: "200", maxPrice: "100" }, { minPrice: "-1" }, { maxPrice: "invalid" }]) {
      expect(filterAndSortDishes(dishes, { ...defaults, ...filters })).toEqual([]);
    }
    expect(dishes.map(d => d.id)).toEqual([2, 1]);
  });
  it("sorts by kitchen name with chef-name fallback", () => {
    expect(filterAndSortDishes([dish(1, { chefKitchenName: "Z Kitchen" }), dish(2, { chefKitchenName: "", chefName: "A Chef" })],
      { ...defaults, sort: "chef" }).map(d => d.id)).toEqual([2, 1]);
  });
});

describe("FSSAI licence eligibility", () => {
  const record = { fssaiVerified: true, fssaiLicenseNumber: "12345678901234", fssaiValidUntil: "2026-10-13" };
  it("requires a separately verified record, not a generic badge or training claim", () => {
    const now = new Date("2026-10-13T10:00:00Z");
    expect(isFssaiLicensed(record, now)).toBe(true);
    expect(isFssaiLicensed({ ...record, fssaiVerified: false }, now)).toBe(false);
    expect(isFssaiLicensed({}, now)).toBe(false);
    expect(isFssaiLicensed({ ...record, fssaiLicenseNumber: "123" }, now)).toBe(false);
  });
  it("expires at the end of the stated date in India, not UTC", () => {
    expect(isFssaiLicensed(record, new Date("2026-10-13T18:29:59Z"))).toBe(true);
    expect(isFssaiLicensed(record, new Date("2026-10-13T18:30:00Z"))).toBe(false);
  });
  it("rejects impossible or incomplete dates", () => {
    for (const date of ["", "2026-02-30", "2026-13-01", "2026-1-1"]) expect(validLicenseDate(date)).toBe(false);
    expect(validLicenseDate("2028-02-29")).toBe(true);
  });
});

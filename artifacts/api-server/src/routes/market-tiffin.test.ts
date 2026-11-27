import { describe, it, expect } from "vitest";
import { servingDates, platesByDate, validPlan, addDays } from "./market-tiffin";

const plan = { title: "Daily dal-roti", meal: "lunch" as const, description: "", pricePerMeal: 90, days: [1,2,3,4,5], pickupFrom: "12:30", pickupTo: "14:00", maxPlates: 10, isVeg: true };

describe("tiffin plan helpers", () => {
  it("books only serving weekdays and skips kitchen holidays", () => {
    // 2026-11-30 is a Monday.
    const dates = servingDates([1,2,3,4,5], ["2026-12-02"], "2026-11-28", 5);
    expect(dates).toEqual(["2026-11-30","2026-12-01","2026-12-03","2026-12-04","2026-12-07"]);
  });
  it("never counts cancelled dates toward plates to cook", () => {
    const sub = (plates: number, dates: string[], cancelledDates: string[] = []) => ({ data: { plates, dates, cancelledDates } }) as never;
    const m = platesByDate([sub(2, ["2026-12-01","2026-12-02"]), sub(1, ["2026-12-01","2026-12-02"], ["2026-12-02"])]);
    expect(m.get("2026-12-01")).toBe(3);
    expect(m.get("2026-12-02")).toBe(2);
  });
  it("rejects plans with an inverted pickup window or no serving days", () => {
    expect(validPlan(plan)).toBe(true);
    expect(validPlan({ ...plan, pickupTo: "12:00" })).toBe(false);
    expect(validPlan({ ...plan, days: [] })).toBe(false);
    expect(validPlan({ ...plan, maxPlates: 0 })).toBe(false);
  });
  it("adds calendar days across month ends", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
  });
});

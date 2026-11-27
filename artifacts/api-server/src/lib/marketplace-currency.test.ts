import { describe, expect, it } from "vitest";
import { buildEarnings, buildSummary } from "./marketplace";

describe("INR portal balances", () => {
  it("counts placed orders but recognizes earnings only on completion", () => {
    const chef = {} as Parameters<typeof buildSummary>[0];
    const orders = ["new","ready","completed","cancelled","declined"].map(status=>({
      currency:"INR", status, placedAt:new Date(), subtotal:100, tip:0, chefCommissionPct:0,
    })) as Parameters<typeof buildSummary>[2];
    const result = buildSummary(chef, [], orders);
    expect(result).toMatchObject({ordersToday:5, actionNeeded:1, revenueToday:100, availablePayout:100, weeklyTotal:100});
    expect(buildEarnings(chef, orders).availableBalance).toBe(100);
  });
  it("keeps recorded sold quantities independent from edited menu stock", () => {
    const chef = {} as Parameters<typeof buildSummary>[0];
    const dishes = [
      { published: true, quantityTotal: 20, quantityAvailable: 12 },
      { published: true, quantityTotal: 10, quantityAvailable: 6 },
      { published: false, quantityTotal: 50, quantityAvailable: 50 },
    ] as Parameters<typeof buildSummary>[1];
    expect(buildSummary(chef, dishes, [], 7)).toMatchObject({ mealsSold: 7, mealsLeft: 18 });
    dishes[0].quantityAvailable = 20;
    expect(buildSummary(chef, dishes, [], 7)).toMatchObject({ mealsSold: 7, mealsLeft: 26 });
    expect(buildSummary(chef, [], [])).toMatchObject({ mealsSold: 0, mealsLeft: 0 });
  });
  it("excludes legacy USD orders without changing order counts or records", () => {
    const chef = {} as Parameters<typeof buildEarnings>[0];
    const orders = [{
      currency: "USD", status: "completed", placedAt: new Date(),
      total: 100, subtotal: 100, tip: 0,
    }] as Parameters<typeof buildEarnings>[1];
    const earnings = buildEarnings(chef, orders);
    expect(earnings.availableBalance).toBe(0);
    expect(earnings.weeklyTotal).toBe(0);
    expect(earnings.monthlyTotal).toBe(0);
    expect(earnings.recentPayouts).toEqual([]);
    const summary = buildSummary(chef, [], orders);
    expect(summary.revenueToday).toBe(0);
    expect(summary.availablePayout).toBe(0);
    expect(summary.weeklyTotal).toBe(0);
    expect(summary.ordersToday).toBe(1);
    expect(orders[0].currency).toBe("USD");
    expect(orders[0].total).toBe(100);
  });
});

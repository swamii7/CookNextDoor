import { describe, expect, it } from "vitest";
import { chefNet, PLATFORM_FEE, PLATFORM_FEE_PCT } from "./marketplace";
import { previewOrderTotal, CUSTOMER_PLATFORM_FEE_INR } from "../../../cooknextdoor/src/lib/order-fees";

describe("zero customer fee and zero chef commission", () => {
  it("uses zero fee in the server and customer preview", () => {
    expect(PLATFORM_FEE).toBe(0);
    expect(PLATFORM_FEE).toBe(CUSTOMER_PLATFORM_FEE_INR);
    expect(PLATFORM_FEE_PCT).toBe(0);
  });
  it("adds no fees for empty, single-item or multi-item carts", () => {
    expect(previewOrderTotal(0, "INR", 0)).toMatchObject({ platformFee: 0, total: 0 });
    expect(previewOrderTotal(300, "INR", 1)).toMatchObject({ platformFee: 0, total: 300 });
    expect(previewOrderTotal(900, "INR", 3)).toMatchObject({ platformFee: 0, total: 900 });
  });
  it("does not multiply the INR fee by the legacy exchange rate", () => {
    expect(previewOrderTotal(10, "USD", 2)).toEqual({ platformFee: 0, total: 957.8, estimated: true });
    expect(previewOrderTotal(100, "EUR", 1).total).toBeNull();
  });
  it("leaves legacy chef deductions intact while new orders have zero deduction", () => {
    const old = { subtotal: 300, tip: 10, status: "completed", chefCommissionPct: null } as Parameters<typeof chefNet>[0];
    const fresh = { ...old, chefCommissionPct: 0 };
    expect(chefNet(old)).toBe(265);
    expect(chefNet(fresh)).toBe(310);
    expect(old.chefCommissionPct).toBeNull();
    expect(chefNet({ ...fresh, status: "declined" })).toBe(0);
  });
});

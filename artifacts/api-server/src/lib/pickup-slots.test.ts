import { describe, expect, it } from "vitest";
import { checkSlot, groupByIstDate } from "../../../cooknextdoor/src/lib/pickup-slots";

const now = Date.parse("2026-10-30T05:00:00Z");
const lines = [{ dishId: 1, quantity: 2, name: "Poha" }];
const slot = { at: "2026-10-30T06:00:00Z", remaining: 5, stock: [{ dishId: 1, remaining: 3, preparationMinutes: 30 }] };
describe("pickup selection", () => {
  it("allows enough stock and kitchen capacity", () => {
    expect(checkSlot(slot, lines, now).ok).toBe(true);
  });
  it("checks cart quantity, not just positive capacity", () => {
    expect(checkSlot({ ...slot, remaining: 1 }, lines, now).ok).toBe(false);
    expect(checkSlot({ ...slot, stock: [{ ...slot.stock[0], remaining: 1 }] }, lines, now).ok).toBe(false);
    expect(checkSlot({ ...slot, stock: [] }, lines, now).ok).toBe(false);
  });
  it("expires selected windows and honors longer preparation", () => {
    expect(checkSlot(slot, lines, now + 31 * 60_000).ok).toBe(false);
    expect(checkSlot({ ...slot, stock: [{ ...slot.stock[0], preparationMinutes: 90 }] }, lines, now).ok).toBe(false);
    expect(checkSlot(undefined, lines, now).ok).toBe(false);
  });
  it("groups and orders dates in IST rather than UTC", () => {
    const days = groupByIstDate([{ ...slot, at: "2026-10-30T19:00:00Z" }, slot]);
    expect(days.map(d => d.date)).toEqual(["2026-10-30", "2026-10-31"]);
  });
});

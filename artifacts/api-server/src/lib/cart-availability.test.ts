import { describe, expect, it } from "vitest";
import { itemAvailability } from "../../../cooknextdoor/src/lib/cart-availability";

const item = { dishId: 1, chefId: 2, quantity: 2 };
const dish = { id: 1, chefId: 2, published: true, quantityAvailable: 3 };

describe("cart portion availability", () => {
  it("accepts only quantities covered by current stock, including the exact limit", () => {
    expect(itemAvailability(item, [dish]).available).toBe(true);
    expect(itemAvailability({ ...item, quantity: 3 }, [dish]).available).toBe(true);
    expect(itemAvailability({ ...item, quantity: 4 }, [dish])).toMatchObject({ available: false, remaining: 3 });
  });
  it("blocks sold-out and invalid stock", () => {
    for (const quantityAvailable of [0, -1]) {
      expect(itemAvailability(item, [{ ...dish, quantityAvailable }])).toMatchObject({ available: false, remaining: 0 });
    }
  });
  it("blocks missing, unpublished and different-chef dishes", () => {
    expect(itemAvailability(item, []).available).toBe(false);
    expect(itemAvailability(item, [{ ...dish, published: false }]).available).toBe(false);
    expect(itemAvailability(item, [{ ...dish, chefId: 3 }]).available).toBe(false);
  });
  it("rejects invalid saved cart quantities", () => {
    for (const quantity of [0, -1, 1.5, NaN, Infinity]) {
      expect(itemAvailability({ ...item, quantity }, [dish]).available).toBe(false);
    }
  });
  it("reflects stock loss and restocking instead of trusting saved cart data", () => {
    expect(itemAvailability(item, [dish]).available).toBe(true);
    expect(itemAvailability(item, [{ ...dish, quantityAvailable: 1 }]).available).toBe(false);
    expect(itemAvailability(item, [{ ...dish, quantityAvailable: 2 }]).available).toBe(true);
  });
});

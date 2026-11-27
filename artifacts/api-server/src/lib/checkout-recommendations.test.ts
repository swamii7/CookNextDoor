import { describe, expect, it } from "vitest";
import { recommendCheckoutDishes } from "../../../cooknextdoor/src/lib/checkout-recommendations";

type Candidate = Parameters<typeof recommendCheckoutDishes>[0][number];
const dish = (id: number, overrides: Partial<Candidate> = {}): Candidate => ({
  id, chefId: 1, currency: "INR", published: true,
  quantityAvailable: 2, category: "Meals", cuisine: "Indian", ...overrides,
});
const basket = [{ dishId: 1, chefId: 1, currency: "INR" }];

describe("checkout recommendations", () => {
  it("excludes cart items, other chefs/currencies, sold out and unpublished dishes", () => {
    const dishes = [
      dish(1), dish(2), dish(3, { chefId: 2 }), dish(4, { currency: "USD" }),
      dish(5, { quantityAvailable: 0 }), dish(6, { published: false }),
    ];
    expect(recommendCheckoutDishes(dishes, basket).map(d => d.id)).toEqual([2]);
  });
  it("prioritizes complementary categories and matching cuisine", () => {
    const dishes = [
      dish(1), dish(2), dish(3, { category: "Snacks", cuisine: "Italian" }),
      dish(4, { category: "Desserts" }),
    ];
    expect(recommendCheckoutDishes(dishes, basket).map(d => d.id)).toEqual([4, 3, 2]);
  });
  it("caps suggestions at four without mutating source order", () => {
    const dishes = [7, 6, 5, 4, 3, 2, 1].map(id => dish(id));
    expect(recommendCheckoutDishes(dishes, basket).map(d => d.id)).toEqual([2, 3, 4, 5]);
    expect(dishes.map(d => d.id)).toEqual([7, 6, 5, 4, 3, 2, 1]);
  });
  it("handles empty carts, no extras and previously added suggestions", () => {
    expect(recommendCheckoutDishes([dish(1)], [])).toEqual([]);
    expect(recommendCheckoutDishes([dish(1)], basket)).toEqual([]);
    expect(recommendCheckoutDishes([dish(1), dish(2)], [...basket, { ...basket[0], dishId: 2 }])).toEqual([]);
  });
  it("preserves the currency of legacy carts rather than mixing in INR prices", () => {
    expect(recommendCheckoutDishes([dish(2), dish(3, { currency: "USD" })],
      [{ dishId: 1, chefId: 1 }]).map(d => d.id)).toEqual([3]);
  });
});

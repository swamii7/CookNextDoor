import { describe, expect, it } from "vitest";
import { foodTypeOf, foodTypeFields, matchesFoodFilter } from "../../../cooknextdoor/src/lib/food-preference";
import { recommendCheckoutDishes } from "../../../cooknextdoor/src/lib/checkout-recommendations";

describe("food preferences", () => {
  it("recognizes vegetarian and vegan declarations", () => {
    for (const label of ["Veg", "Vegetarian", "vegan", " VEGETARIAN "]) {
      expect(foodTypeOf({ dietaryLabels: [label] })).toBe("veg");
    }
    expect(foodTypeOf({ isVegan: true })).toBe("veg");
  });
  it("recognizes explicit non-vegetarian labels", () => {
    for (const label of ["Non-vegetarian", "Non Veg", "non_veg"]) {
      expect(foodTypeOf({ dietaryLabels: [label] })).toBe("non-veg");
    }
  });
  it("does not mistake missing or conflicting information for a declaration", () => {
    for (const food of [{}, { isVegan: false }, { dietaryLabels: ["Gluten-free"] },
      { dietaryLabels: ["Vegetarian", "Non-vegetarian"] },
      { isVegan: true, dietaryLabels: ["Non-vegetarian"] }]) {
      expect(foodTypeOf(food)).toBe("unspecified");
      expect(matchesFoodFilter(food, "all")).toBe(true);
      expect(matchesFoodFilter(food, "veg")).toBe(false);
      expect(matchesFoodFilter(food, "non-veg")).toBe(false);
    }
  });
  it("preserves other dietary labels and clears conflicting vegan flags when editing", () => {
    expect(foodTypeFields("non-veg", ["Vegan", "Vegetarian", "Gluten-free"], true))
      .toEqual({ isVegan: false, dietaryLabels: ["Gluten-free", "Non-vegetarian"] });
    expect(foodTypeFields("veg", ["Gluten-free"], true))
      .toEqual({ isVegan: true, dietaryLabels: ["Gluten-free", "Vegan"] });
    expect(foodTypeFields("unspecified", ["Non-vegetarian", "Gluten-free"], false))
      .toEqual({ isVegan: false, dietaryLabels: ["Gluten-free"] });
  });
  it("filters checkout suggestions before taking the first four", () => {
    const dishes = [1, 2, 3, 4, 5, 6].map(id => ({
      id, chefId: 1, currency: "INR", published: true, quantityAvailable: 1,
      category: "Meals" as const, cuisine: "Indian",
      dietaryLabels: [id === 6 ? "Non-vegetarian" : "Vegetarian"],
    }));
    expect(recommendCheckoutDishes(dishes, [{ dishId: 1, chefId: 1, currency: "INR" }], "non-veg")
      .map(d => d.id)).toEqual([6]);
  });
});

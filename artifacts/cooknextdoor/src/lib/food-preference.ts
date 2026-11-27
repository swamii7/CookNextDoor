export type FoodType = "veg" | "non-veg" | "unspecified";
export type FoodFilter = "all" | "veg" | "non-veg";
type Food = { dietaryLabels?: string[]; isVegan?: boolean };
const normalized = (label: string) => label.toLowerCase().replace(/[\s_-]/g, "");
const vegLabels = new Set(["veg", "vegetarian", "vegan"]);
const nonVegLabels = new Set(["nonveg", "nonvegetarian"]);

export function foodTypeOf(food: Food): FoodType {
  const labels = (food.dietaryLabels ?? []).map(normalized);
  const veg = !!food.isVegan || labels.some(label => vegLabels.has(label));
  const nonVeg = labels.some(label => nonVegLabels.has(label));
  if (veg && nonVeg) return "unspecified";
  return nonVeg ? "non-veg" : veg ? "veg" : "unspecified";
}

export function matchesFoodFilter(food: Food, filter: FoodFilter) {
  return filter === "all" || foodTypeOf(food) === filter;
}

export function foodTypeFields(type: FoodType, labels: string[], wasVegan: boolean) {
  const otherLabels = labels.filter(label => !vegLabels.has(normalized(label)) && !nonVegLabels.has(normalized(label)));
  const isVegan = type === "veg" && wasVegan;
  return {
    isVegan,
    dietaryLabels: [...otherLabels, ...(type === "veg" ? [isVegan ? "Vegan" : "Vegetarian"] : type === "non-veg" ? ["Non-vegetarian"] : [])],
  };
}

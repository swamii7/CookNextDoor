export const DISH_CATEGORIES = ["Breakfast", "Fast Food", "Snacks", "Salads", "Desserts", "Meals"] as const;
export type DishCategoryValue = (typeof DISH_CATEGORIES)[number];

/** Legacy dishes without a category are treated as Meals. */
export function dishCategoryOf(dish: { category?: string | null }): DishCategoryValue {
  const c = dish.category;
  return (DISH_CATEGORIES as readonly string[]).includes(c ?? "") ? (c as DishCategoryValue) : "Meals";
}

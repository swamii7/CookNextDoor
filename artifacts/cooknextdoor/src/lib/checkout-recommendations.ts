import type { Dish } from "@workspace/api-client-react";
import { currencyOf } from "./money";
import { matchesFoodFilter, type FoodFilter } from "./food-preference";

type BasketItem = { dishId: number; chefId: number; currency?: string };
type Candidate = Pick<Dish, "id" | "chefId" | "currency" | "published" | "quantityAvailable" | "category" | "cuisine"> & { dietaryLabels?: string[]; isVegan?: boolean };

export function recommendCheckoutDishes<T extends Candidate>(dishes: T[], items: BasketItem[], preference: FoodFilter = "all"): T[] {
  if (!items.length) return [];
  const existingIds = new Set(items.map(item => item.dishId));
  const inBasket = dishes.filter(dish => existingIds.has(dish.id));
  const categories = new Set(inBasket.map(dish => dish.category));
  const cuisines = new Set(inBasket.map(dish => dish.cuisine));
  const score = (dish: Candidate) =>
    (dish.category && !categories.has(dish.category) ? 2 : 0) +
    (cuisines.has(dish.cuisine) ? 1 : 0);
  return dishes
    .filter(dish => dish.chefId === items[0].chefId &&
      currencyOf(dish) === currencyOf(items[0]) &&
      dish.published && dish.quantityAvailable > 0 && !existingIds.has(dish.id) && matchesFoodFilter(dish, preference))
    .sort((a, b) => score(b) - score(a) || a.id - b.id)
    .slice(0, 4);
}

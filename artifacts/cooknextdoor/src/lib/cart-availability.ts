export type StockItem = { dishId: number; chefId: number; quantity: number };
export type LiveDishStock = { id: number; chefId: number; quantityAvailable: number; published: boolean };
export type ItemAvailability = { available: boolean; remaining: number; message: string };

export function itemAvailability(item: StockItem, dishes: LiveDishStock[]): ItemAvailability {
  const dish = dishes.find(d => d.id === item.dishId && d.chefId === item.chefId && d.published);
  if (!dish) return { available: false, remaining: 0, message: "Currently unavailable — remove this item" };
  const remaining = Math.max(0, dish.quantityAvailable);
  if (remaining === 0) return { available: false, remaining, message: "Sold out — remove this item" };
  if (!Number.isSafeInteger(item.quantity) || item.quantity < 1) {
    return { available: false, remaining, message: "Choose a valid number of portions" };
  }
  if (item.quantity > remaining) return {
    available: false, remaining,
    message: `Only ${remaining} ${remaining === 1 ? "portion" : "portions"} available — reduce quantity`,
  };
  return { available: true, remaining, message: `Available · ${remaining} ${remaining === 1 ? "portion" : "portions"} left` };
}

import { currencyOf, INR_REFERENCE } from "./money";
export type DiscoveryFilters = {
  chef: string; maxPrep: string; minRating: string;
  minPrice: string; maxPrice: string; fssaiOnly: boolean;
  sort: "nearest" | "fastest" | "rating" | "price-low" | "price-high" | "chef";
};
export const DEFAULT_DISCOVERY_FILTERS: DiscoveryFilters = {
  chef: "", maxPrep: "", minRating: "", minPrice: "", maxPrice: "", fssaiOnly: false, sort: "nearest",
};
export const SORT_LABELS = { nearest: "Nearest first", fastest: "Fastest preparation", rating: "Highest rated", "price-low": "Price: low to high", "price-high": "Price: high to low", chef: "Chef / kitchen: A–Z" };
type SearchableDish = {
  price: number; currency?: string; chefName: string; chefKitchenName?: string;
  rating: number; ratingCount: number; preparationMinutes?: number | null; chefFssaiLicensed?: boolean;
};
export function inrPrice(dish: Pick<SearchableDish, "price" | "currency">) {
  if (!Number.isFinite(dish.price) || dish.price < 0) return null;
  const currency = currencyOf(dish);
  return currency === "INR" ? dish.price : currency === "USD" ? dish.price * INR_REFERENCE.rate : null;
}
export function invalidPriceRange(filters: DiscoveryFilters) {
  return [filters.minPrice, filters.maxPrice].some(value => value !== "" && (!Number.isFinite(Number(value)) || Number(value) < 0)) ||
    (filters.minPrice !== "" && filters.maxPrice !== "" && Number(filters.minPrice) > Number(filters.maxPrice));
}
export function filterAndSortDishes<T extends SearchableDish>(dishes: T[], filters: DiscoveryFilters): T[] {
  if (invalidPriceRange(filters)) return [];
  const query = filters.chef.trim().toLocaleLowerCase();
  const prep = (d: T) => d.preparationMinutes != null && d.preparationMinutes > 0 ? d.preparationMinutes : null;
  const rating = (d: T) => d.ratingCount > 0 ? d.rating : null;
  const nullableCompare = (a: number | null, b: number | null, descending = false) =>
    a === null ? (b === null ? 0 : 1) : b === null ? -1 : descending ? b - a : a - b;
  return dishes.filter(dish => {
    const price = inrPrice(dish);
    return (!query || `${dish.chefName} ${dish.chefKitchenName ?? ""}`.toLocaleLowerCase().includes(query)) &&
      (!filters.maxPrep || (prep(dish) !== null && prep(dish)! <= Number(filters.maxPrep))) &&
      (!filters.minRating || (rating(dish) !== null && rating(dish)! >= Number(filters.minRating))) &&
      (filters.minPrice === "" || (price !== null && price >= Number(filters.minPrice))) &&
      (filters.maxPrice === "" || (price !== null && price <= Number(filters.maxPrice))) &&
      (!filters.fssaiOnly || dish.chefFssaiLicensed === true);
  }).sort((a, b) => {
    switch (filters.sort) {
      case "fastest": return nullableCompare(prep(a), prep(b));
      case "rating": return nullableCompare(rating(a), rating(b), true);
      case "price-low": return nullableCompare(inrPrice(a), inrPrice(b));
      case "price-high": return nullableCompare(inrPrice(a), inrPrice(b), true);
      case "chef": return (a.chefKitchenName || a.chefName).localeCompare(b.chefKitchenName || b.chefName, "en-IN");
      default: return 0; // Preserve the incoming distance order.
    }
  });
}

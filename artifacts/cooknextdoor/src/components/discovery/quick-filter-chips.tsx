import { Check } from "lucide-react";
import type { DiscoveryFilters } from "@/lib/discovery-filters";
import type { FoodFilter } from "@/lib/food-preference";

type Chip = { id: string; label: string; title: string; active: boolean; count: number; toggle: () => void };

/**
 * Quick filter chips under the home search. They edit the same filter state as the Filters panel, so
 * the panel, the active-filter chips and the Filters badge always agree. `countWith` returns how many
 * orderable nearby dishes would show with that chip switched on alongside every other current filter.
 */
export function QuickFilterChips({ filters, setFilters, foodFilter, setFoodFilter, countWith }: {
  filters: DiscoveryFilters; setFilters: (f: DiscoveryFilters) => void;
  foodFilter: FoodFilter; setFoodFilter: (f: FoodFilter) => void;
  countWith: (patch: Partial<DiscoveryFilters>, food?: FoodFilter) => number | null;
}) {
  const set = (p: Partial<DiscoveryFilters>) => setFilters({ ...filters, ...p });
  const under = filters.maxPrice === "150" && filters.minPrice === "";
  const chips: Chip[] = [
    { id: "veg", label: "Veg only", title: "Dishes the chef declared Veg", active: foodFilter === "veg", count: countWith({}, "veg") ?? 0,
      toggle: () => setFoodFilter(foodFilter === "veg" ? "all" : "veg") },
    { id: "rating-4", label: "Rating 4+", title: "Rated dishes with 4 stars or more", active: filters.minRating === "4", count: countWith({ minRating: "4" }) ?? 0,
      toggle: () => set({ minRating: filters.minRating === "4" ? "" : "4" }) },
    { id: "under-150", label: "Under ₹150", title: "Food price ₹150 or less, before fees", active: under, count: countWith({ maxPrice: "150", minPrice: "" }) ?? 0,
      toggle: () => set(under ? { maxPrice: "" } : { maxPrice: "150", minPrice: "" }) },
    { id: "prep-30", label: "Quick prep (≤30 min)", title: "Chef's preparation estimate, not delivery time", active: filters.maxPrep === "30", count: countWith({ maxPrep: "30" }) ?? 0,
      toggle: () => set({ maxPrep: filters.maxPrep === "30" ? "" : "30" }) },
    { id: "fssai", label: "FSSAI licensed", title: "Kitchens with a reviewed, unexpired FSSAI licence", active: filters.fssaiOnly, count: countWith({ fssaiOnly: true }) ?? 0,
      toggle: () => set({ fssaiOnly: !filters.fssaiOnly }) },
  ];
  return (
    <div role="group" aria-label="Quick filters" data-testid="quick-filter-chips"
      className="flex gap-2 overflow-x-auto cnd-scroll pb-2 mb-3 -mx-5 px-5 md:mx-0 md:px-0">
      {chips.map(c => (
        <button key={c.id} type="button" onClick={c.toggle} aria-pressed={c.active} title={c.title} data-testid={`quick-chip-${c.id}`}
          className={`shrink-0 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
            c.active ? "bg-cnd-olive border-cnd-olive text-cnd-cream" : "bg-card border-border hover:border-cnd-gold hover:bg-cnd-pistachio/40"}`}>
          {c.active && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
          {c.label}
          <span className={`text-xs tabular-nums ${c.active ? "text-cnd-gold" : "text-muted-foreground"}`} aria-label={`${c.count} dishes`}>{c.count}</span>
        </button>
      ))}
    </div>
  );
}

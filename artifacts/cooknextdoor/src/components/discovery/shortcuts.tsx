import type { Dish } from "@workspace/api-client-react";
import { filterAndSortDishes, type DiscoveryFilters } from "@/lib/discovery-filters";
import { foodTypeOf, type FoodFilter } from "@/lib/food-preference";

type Shortcut = { id: string; label: string; hint: string; active: boolean; count: number; toggle: () => void };

export function DiscoveryShortcuts({ dishes, filters, setFilters, foodFilter, setFoodFilter }: {
  dishes: Dish[]; filters: DiscoveryFilters; setFilters: (f: DiscoveryFilters) => void; foodFilter: FoodFilter; setFoodFilter: (f: FoodFilter) => void;
}) {
  const base = { ...filters, chef: "", maxPrep: "", minRating: "", minPrice: "", maxPrice: "", fssaiOnly: false };
  const count = (patch: Partial<DiscoveryFilters>) => filterAndSortDishes(dishes, { ...base, ...patch }).length;
  const flip = (patch: Partial<DiscoveryFilters>, on: boolean, off: Partial<DiscoveryFilters>) => setFilters({ ...filters, ...(on ? off : patch) });
  const under = filters.maxPrice === "200" && filters.minPrice === "";
  const quick = filters.maxPrep === "30";
  const rated = filters.minRating === "4";
  const shortcuts: Shortcut[] = [
    { id: "under-200", label: "₹200 or less", hint: "Food price, before fees", active: under, count: count({ maxPrice: "200" }), toggle: () => flip({ maxPrice: "200", minPrice: "" }, under, { maxPrice: "" }) },
    { id: "prep-30", label: "Prep within 30 min", hint: "Chef's estimate, not delivery time", active: quick, count: count({ maxPrep: "30" }), toggle: () => flip({ maxPrep: "30" }, quick, { maxPrep: "" }) },
    { id: "veg", label: "Declared Veg", hint: "Chef-labelled only", active: foodFilter === "veg", count: dishes.filter(d => foodTypeOf(d) === "veg").length, toggle: () => setFoodFilter(foodFilter === "veg" ? "all" : "veg") },
    { id: "fssai", label: "FSSAI-licensed kitchens", hint: "Verified, unexpired licence", active: filters.fssaiOnly, count: count({ fssaiOnly: true }), toggle: () => flip({ fssaiOnly: true }, filters.fssaiOnly, { fssaiOnly: false }) },
    { id: "rated-4", label: "Rated 4 and up", hint: "Reviewed dishes only", active: rated, count: count({ minRating: "4" }), toggle: () => flip({ minRating: "4" }, rated, { minRating: "" }) },
  ];
  return (
    <section aria-label="Quick discovery shortcuts" className="mb-5">
      <div className="flex gap-2.5 overflow-x-auto cnd-scroll pb-2 -mx-5 px-5 md:mx-0 md:px-0 md:flex-wrap">
        {shortcuts.map(s => (
          <button key={s.id} type="button" onClick={s.toggle} aria-pressed={s.active} data-testid={`shortcut-${s.id}`}
            className={`shrink-0 text-left rounded-2xl border px-4 py-2.5 transition-colors min-w-[150px] ${s.active ? "bg-cnd-olive border-cnd-olive text-cnd-cream" : "bg-card border-border hover:border-cnd-gold hover:bg-cnd-pistachio/40"}`}>
            <span className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-bold">{s.label}</span>
              <span className={`text-xs font-bold tabular-nums ${s.active ? "text-cnd-gold" : "text-primary"}`}>{s.count}</span>
            </span>
            <span className={`block text-[11px] ${s.active ? "text-cnd-cream/80" : "text-muted-foreground"}`}>{s.hint}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

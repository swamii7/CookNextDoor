import { X } from "lucide-react";
import { DEFAULT_DISCOVERY_FILTERS, SORT_LABELS, type DiscoveryFilters } from "@/lib/discovery-filters";
import type { FoodFilter } from "@/lib/food-preference";

export function ActiveFilters({ search, cuisine, category, foodFilter, filters, onSearch, onCuisine, onCategory, onFood, onFilters, onReset }: {
  search: string; cuisine: string; category: string; foodFilter: FoodFilter; filters: DiscoveryFilters;
  onSearch: (v: string) => void; onCuisine: (v: string) => void; onCategory: (v: string) => void; onFood: (v: FoodFilter) => void;
  onFilters: (f: DiscoveryFilters) => void; onReset: () => void;
}) {
  const chips: { key: string; label: string; clear: () => void }[] = [];
  const patch = (p: Partial<DiscoveryFilters>) => () => onFilters({ ...filters, ...p });
  if (search) chips.push({ key: "search", label: `"${search}"`, clear: () => onSearch("") });
  if (cuisine) chips.push({ key: "cuisine", label: cuisine, clear: () => onCuisine("") });
  if (category) chips.push({ key: "category", label: category, clear: () => onCategory("") });
  if (foodFilter !== "all") chips.push({ key: "food", label: foodFilter === "veg" ? "Veg" : "Non-Veg", clear: () => onFood("all") });
  if (filters.chef) chips.push({ key: "chef", label: `Kitchen: ${filters.chef}`, clear: patch({ chef: "" }) });
  if (filters.maxPrep) chips.push({ key: "prep", label: `Prep ≤ ${filters.maxPrep} min`, clear: patch({ maxPrep: "" }) });
  if (filters.minRating) chips.push({ key: "rating", label: `${filters.minRating}+ stars`, clear: patch({ minRating: "" }) });
  if (filters.minPrice) chips.push({ key: "min", label: `From ₹${filters.minPrice}`, clear: patch({ minPrice: "" }) });
  if (filters.maxPrice) chips.push({ key: "max", label: `Up to ₹${filters.maxPrice}`, clear: patch({ maxPrice: "" }) });
  if (filters.fssaiOnly) chips.push({ key: "fssai", label: "FSSAI-licensed", clear: patch({ fssaiOnly: false }) });
  if (filters.sort !== DEFAULT_DISCOVERY_FILTERS.sort) chips.push({ key: "sort", label: SORT_LABELS[filters.sort], clear: patch({ sort: "nearest" }) });
  if (!chips.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 mb-4" aria-label="Active filters" role="group" data-testid="active-filters">
      <span className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{chips.length} active</span>
      {chips.map(c => (
        <button key={c.key} type="button" onClick={c.clear} data-testid={`chip-clear-${c.key}`} aria-label={`Remove filter ${c.label}`}
          className="inline-flex items-center gap-1 rounded-full bg-cnd-pistachio text-cnd-olive border border-cnd-olive/20 px-3 py-1 text-xs font-bold hover:bg-cnd-olive hover:text-cnd-cream transition-colors">
          {c.label}<X className="w-3 h-3" aria-hidden="true" />
        </button>
      ))}
      <button type="button" onClick={onReset} className="text-xs font-bold text-primary underline ml-1" data-testid="button-clear-all-filters">Clear all</button>
    </div>
  );
}

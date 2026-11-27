import { Input } from "@/components/ui/input";
import { invalidPriceRange, type DiscoveryFilters } from "@/lib/discovery-filters";

export function DiscoveryFiltersPanel({ value, onChange, onReset }: {
  value: DiscoveryFilters; onChange: (filters: DiscoveryFilters) => void; onReset: () => void;
}) {
  const set = <K extends keyof DiscoveryFilters>(key: K, next: DiscoveryFilters[K]) => onChange({ ...value, [key]: next });
  const selectClass = "block w-full h-10 mt-1 rounded-lg border border-input bg-background px-2 text-sm";
  return (
    <section aria-label="Detailed food filters" className="border-t border-border pt-4">
      <div className="flex justify-between items-center gap-3 mb-3">
        <h2 className="font-serif text-lg font-bold">More filters</h2>
        <button type="button" onClick={onReset} className="text-sm font-semibold text-primary underline min-h-10">Reset filters</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-sm font-semibold">Chef or kitchen name
          <Input value={value.chef} onChange={e => set("chef", e.target.value)} placeholder="Search a chef or restaurant" className="mt-1" maxLength={100} />
        </label>
        <label className="text-sm font-semibold">Preparation time
          <select className={selectClass} value={value.maxPrep} onChange={e => set("maxPrep", e.target.value)}>
            <option value="">Any preparation time</option>
            {[15, 30, 45, 60, 90].map(n => <option key={n} value={n}>{n} minutes or less</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold">Minimum dish rating
          <select className={selectClass} value={value.minRating} onChange={e => set("minRating", e.target.value)}>
            <option value="">Any rating</option>
            {["3", "4", "4.5"].map(n => <option key={n} value={n}>{n} stars and above</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold">Minimum price (₹)
          <Input type="number" min="0" step="0.01" value={value.minPrice} onChange={e => set("minPrice", e.target.value)} placeholder="No minimum" className="mt-1" />
        </label>
        <label className="text-sm font-semibold">Maximum price (₹)
          <Input type="number" min="0" step="0.01" value={value.maxPrice} onChange={e => set("maxPrice", e.target.value)} placeholder="No maximum" className="mt-1" />
        </label>
      </div>
      {invalidPriceRange(value) && <p role="alert" className="text-sm text-destructive mt-2">Enter non-negative prices, with the minimum no higher than the maximum.</p>}
      <label className="flex gap-2 items-center mt-4 text-sm font-semibold min-h-10">
        <input type="checkbox" checked={value.fssaiOnly} onChange={e => set("fssaiOnly", e.target.checked)} className="w-4 h-4 accent-primary" />
        FSSAI-Licensed Only
      </label>
      <p className="text-xs text-muted-foreground">Only independently reviewed, unexpired licence records qualify—not food-safety training or a general verified badge. Preparation time is the chef’s estimate, not delivery time. Unrated dishes and unspecified preparation times are excluded when those filters are set.</p>
    </section>
  );
}

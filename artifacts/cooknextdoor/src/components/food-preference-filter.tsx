import { foodTypeOf, type FoodFilter } from "@/lib/food-preference";

export function FoodPreferenceFilter({ value, onChange }: { value: FoodFilter; onChange: (value: FoodFilter) => void }) {
  return (
    <div role="group" aria-label="Filter by food preference" className="flex flex-wrap gap-2 mb-4">
      {(["all", "veg", "non-veg"] as const).map(option => (
        <button key={option} type="button" aria-pressed={value === option} onClick={() => onChange(option)}
          className={`min-h-10 rounded-full border px-4 py-2 text-sm font-semibold ${value === option ? "bg-primary text-primary-foreground border-primary" : "bg-card text-foreground border-border"}`}>
          {option === "all" ? "All food" : option === "veg" ? "Veg" : "Non-Veg"}
        </button>
      ))}
    </div>
  );
}

export function FoodTypeBadge({ dish }: { dish: { dietaryLabels?: string[]; isVegan?: boolean } }) {
  const type = foodTypeOf(dish);
  if (type === "unspecified") return null;
  return <span className={`inline-block rounded border px-1.5 py-0.5 text-xs font-semibold ${type === "veg" ? "border-green-200 bg-green-50 text-green-800" : "border-red-200 bg-red-50 text-red-800"}`}>{type === "veg" ? "Veg" : "Non-Veg"}</span>;
}

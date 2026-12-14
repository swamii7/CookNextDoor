import type { Dish } from "@workspace/api-client-react";
import { useNearbyChefs } from "@/hooks/use-nearby-chefs";
import { NEARBY_RADIUS_KM } from "@/lib/location";

export function NearbySummary({ dishes, kitchenCount }: { dishes: Dish[] | undefined; kitchenCount: number | null }) {
  const c = useNearbyChefs();
  const outOfRange = c.isSuccess && c.nearby.length === 0;
  const inStock = (dishes ?? []).filter(d => d.quantityAvailable > 0);
  const stats = [
    { label: "Nearby kitchens", value: c.isSuccess ? c.nearby.length : "–" },
    { label: "Matching kitchens taking orders", value: kitchenCount ?? "–" },
    { label: "Matching dishes you can order", value: dishes && kitchenCount !== null ? inStock.length : "–" },
  ];
  return (
    <section aria-label="Nearby kitchens summary" className="rounded-2xl bg-card border border-border p-4 md:p-5 mb-5">
      <div role="status" className="text-sm mb-3" data-testid="status-nearby-chefs">
        {c.isLoading ? "Checking for nearby chefs…" : c.isError ? (
          <>We couldn’t check chef availability. <button type="button" className="font-bold underline text-primary" onClick={() => void c.refetch()} data-testid="button-retry-chefs">Try again</button></>
        ) : outOfRange ? `No chefs with a listed location found within ${NEARBY_RADIUS_KM} km.` : `Home kitchens within ${NEARBY_RADIUS_KM} km of you, nearest first.`}
      </div>
      <div className="grid grid-cols-3 gap-2 mb-4">
        {stats.map(s => (
          <div key={s.label} className="rounded-xl bg-background border border-cnd-line px-3 py-2">
            {s.value !== null && <p className="font-serif text-2xl font-bold text-cnd-olive tabular-nums">{s.value}</p>}
            <p className={s.value === null ? "text-sm font-bold text-cnd-olive" : "text-[11px] leading-tight text-muted-foreground font-semibold"}>{s.label}</p>
          </div>
        ))}
      </div>
      <p className="text-[11px] text-muted-foreground mt-3">Based on approximate kitchen locations. Menu availability and delivery eligibility are checked separately.</p>
    </section>
  );
}

import { Link } from "wouter";
import { ChefHat, Timer, ArrowUpRight } from "lucide-react";
import type { Dish } from "@workspace/api-client-react";
import { getImageUrl } from "@/lib/image-helper";

export const MAX_KITCHENS = 5;

/** Group already filtered/sorted dishes by chef, keep in-stock only, prefer a dish with a photo, keep order, cap at five. */
export function pickKitchenRepresentatives(dishes: Dish[] | undefined, limit = MAX_KITCHENS): Dish[] {
  if (!dishes) return [];
  const order: number[] = [];
  const byChef = new Map<number, Dish>();
  for (const d of dishes) {
    if (d.quantityAvailable <= 0) continue;
    const current = byChef.get(d.chefId);
    if (!current) { order.push(d.chefId); byChef.set(d.chefId, d); }
    else if (!current.image && d.image) byChef.set(d.chefId, d);
  }
  return order.slice(0, limit).map(id => byChef.get(id)!);
}

function prepLabel(d: Dish) {
  return d.preparationMinutes != null && d.preparationMinutes > 0 ? `About ${d.preparationMinutes} min prep` : "Prep time unknown";
}

export function KitchenCard({ dish }: { dish: Dish }) {
  const kitchen = dish.chefKitchenName || dish.chefName;
  return (
    <Link href={`/chef/${dish.chefId}`} data-testid={`card-kitchen-${dish.chefId}`}
      aria-label={`${kitchen}. ${prepLabel(dish)}. View kitchen`}
      className="group flex flex-col bg-card rounded-2xl overflow-hidden border border-border shadow-sm hover:shadow-md hover:border-cnd-gold transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
      <div className="aspect-[4/3] bg-muted relative overflow-hidden">
        {dish.image ? (
          <img src={getImageUrl(dish.image)} alt={dish.name} loading="lazy" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <div className="w-full h-full grid place-items-center bg-cnd-pistachio"><ChefHat aria-hidden="true" className="w-10 h-10 text-cnd-olive" /></div>
        )}
      </div>
      <div className="p-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-serif font-bold text-lg leading-tight text-cnd-olive truncate" data-testid={`text-kitchen-name-${dish.chefId}`}>{kitchen}</h3>
          <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground font-semibold" data-testid={`text-kitchen-prep-${dish.chefId}`}>
            <Timer className="w-3.5 h-3.5" aria-hidden="true" />{prepLabel(dish)}
          </p>
        </div>
        <ArrowUpRight aria-hidden="true" className="w-5 h-5 shrink-0 text-primary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </div>
    </Link>
  );
}

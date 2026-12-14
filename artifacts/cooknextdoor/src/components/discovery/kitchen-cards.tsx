import { Link } from "wouter";
import { ChefHat, ArrowUpRight, MapPin, Plus, Check } from "lucide-react";
import { ServiceInfo } from "./service-info";
import type { Dish } from "@workspace/api-client-react";
import { getImageUrl } from "@/lib/image-helper";
import { priceOf, currencyOf } from "@/lib/money";
import { ChefAvatar, VerifiedBadge } from "@/components/ui-kit";
import { FoodTypeBadge } from "@/components/food-preference-filter";
import { KitchenAvailability, useKitchenOrdering } from "@/components/market/kitchen-availability";
import { useCart } from "@/hooks/use-cart";
import { formatDistance } from "@/lib/location";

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

const MENU_PREVIEW = 3;

/** One dish line on a kitchen card: name, price, portions left and a quick add, so customers can order without opening the kitchen. */
function KitchenDishRow({ dish }: { dish: Dish }) {
  const { items, addItem } = useCart();
  const inCart = items.find(i => i.dishId === dish.id)?.quantity ?? 0;
  const remaining = Math.max(0, dish.quantityAvailable - inCart);
  const ordering = useKitchenOrdering(dish.chefId);
  const cannotOrder = ordering.blocked || ordering.checking;
  const add = () => {
    if (remaining <= 0 || cannotOrder) return;
    addItem({
      dishId: dish.id, name: dish.name, image: dish.image, unitPrice: dish.price,
      currency: currencyOf(dish), spiceLevel: dish.spiceLevel, quantity: 1,
      chefId: dish.chefId, chefName: dish.chefName, chefKitchenName: dish.chefKitchenName,
    });
  };
  return (
    <li className="flex flex-col gap-2 py-2.5" data-testid={`row-kitchen-dish-${dish.id}`}>
      <div className="min-w-0">
        <Link href={`/dish/${dish.id}`} className="block text-sm font-semibold truncate hover:underline" data-testid={`link-kitchen-dish-${dish.id}`}>{dish.name}</Link>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground mt-0.5">
          <span className="font-bold text-foreground" data-testid={`text-kitchen-dish-price-${dish.id}`}>{priceOf(dish, dish.price)}</span>
          <FoodTypeBadge dish={dish} />
          <span className={dish.quantityAvailable <= 5 ? "font-semibold text-primary" : ""}>{dish.quantityAvailable} {dish.quantityAvailable === 1 ? "portion" : "portions"} left</span>
          {inCart > 0 && <span className="inline-flex items-center gap-0.5 font-semibold text-cnd-olive"><Check className="w-3 h-3" aria-hidden="true" />{inCart} in cart</span>}
        </div>
      </div>
      <button type="button" onClick={add} disabled={remaining <= 0 || cannotOrder}
        aria-label={ordering.blocked ? `${dish.name}: kitchen isn't taking orders right now` : remaining <= 0 ? `All available ${dish.name} are in your cart` : `Add one ${dish.name} to cart`}
        data-testid={`button-kitchen-add-${dish.id}`}
        className="self-start inline-flex items-center gap-1 min-h-9 px-4 rounded-full text-sm font-bold bg-primary text-primary-foreground hover:bg-cnd-red-deep disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed transition-colors">
        {ordering.blocked ? "Not taking orders" : remaining <= 0 ? "Max in cart" : <><Plus className="w-4 h-4" aria-hidden="true" />Add to cart</>}
      </button>
    </li>
  );
}

/** Kitchen summary showing food, prices, chef and availability on the card itself. `dishes` are the kitchen's in-stock dishes matching the current filters. */
export function KitchenCard({ dish, dishes, distance }: { dish: Dish; dishes: Dish[]; distance: number | null }) {
  const kitchen = dish.chefKitchenName || dish.chefName;
  const menu = dishes.length ? dishes : [dish];
  const prices = menu.map(d => d.price);
  const lo = Math.min(...prices), hi = Math.max(...prices);
  const preps = menu.map(d => d.preparationMinutes).filter((m): m is number => m != null && m > 0);
  const prep = preps.length ? Math.min(...preps) : null;
  return (
    <article className="flex flex-col bg-card rounded-2xl overflow-hidden border border-border shadow-sm hover:shadow-md transition-shadow" data-testid={`card-kitchen-${dish.chefId}`}>
      <Link href={`/chef/${dish.chefId}`} tabIndex={-1} aria-hidden="true" className="group block aspect-[16/9] bg-muted relative overflow-hidden">
        {dish.image ? (
          <img src={getImageUrl(dish.image)} alt="" loading="lazy" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <div className="w-full h-full grid place-items-center bg-cnd-pistachio"><ChefHat aria-hidden="true" className="w-10 h-10 text-cnd-olive" /></div>
        )}
        <span className="absolute bottom-3 left-3 bg-card/95 text-foreground text-sm font-bold px-2.5 py-1 rounded-full shadow-sm" data-testid={`text-kitchen-price-range-${dish.chefId}`}>
          {lo === hi ? priceOf(dish, lo) : `${priceOf(dish, lo)} – ${priceOf(dish, hi)}`}
        </span>
      </Link>
      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-start justify-between gap-3">
          <Link href={`/chef/${dish.chefId}`} className="min-w-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded">
            <h3 className="font-serif font-bold text-lg leading-tight text-cnd-olive truncate group-hover:underline" data-testid={`text-kitchen-name-${dish.chefId}`}>{kitchen}</h3>
          </Link>
          <span className="shrink-0 inline-flex items-center gap-1 text-xs text-muted-foreground font-semibold">
            <MapPin className="w-3 h-3 text-primary" aria-hidden="true" />{distance != null ? formatDistance(distance) : dish.chefPickupArea}
          </span>
        </div>
        <div className="flex items-center gap-2 mt-2" data-testid={`text-kitchen-chef-${dish.chefId}`}>
          <ChefAvatar src={dish.chefAvatar} name={dish.chefName} className="w-6 h-6" textClass="text-[9px]" />
          <span className="text-sm truncate"><span className="text-muted-foreground">Chef </span><span className="font-semibold">{dish.chefName}</span></span>
          {dish.chefVerified && <VerifiedBadge label="" />}
          {dish.chefFssaiLicensed && <span className="text-[11px] font-semibold text-cnd-olive bg-cnd-pistachio border border-cnd-olive/20 rounded px-1.5 py-0.5">FSSAI</span>}
        </div>
        <div className="mt-3"><KitchenAvailability chefId={dish.chefId} compact /></div>
        <div className="mt-2"><ServiceInfo prepMinutes={prep} testId={`text-kitchen-prep-${dish.chefId}`} /></div>
        <ul className="mt-3 divide-y divide-cnd-line border-t border-cnd-line" aria-label={`Dishes from ${kitchen}`}>
          {menu.slice(0, MENU_PREVIEW).map(d => <KitchenDishRow key={d.id} dish={d} />)}
        </ul>
        <Link href={`/chef/${dish.chefId}`} data-testid={`link-kitchen-${dish.chefId}`}
          className="mt-auto pt-3 inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline">
          {menu.length > MENU_PREVIEW ? `See all ${menu.length} dishes` : "View kitchen"}<ArrowUpRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

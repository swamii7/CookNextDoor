import { Link } from "wouter";
import { MapPin, Plus, Check } from "lucide-react";
import { ServiceInfo } from "./service-info";
import type { Dish } from "@workspace/api-client-react";
import { priceOf, currencyOf } from "@/lib/money";
import { getImageUrl } from "@/lib/image-helper";
import { StarRating, VerifiedBadge, ChefAvatar } from "@/components/ui-kit";
import { SpiceLevelBadge } from "@/components/spice-level-badge";
import { FoodTypeBadge } from "@/components/food-preference-filter";
import { KitchenAvailability, useKitchenOrdering } from "@/components/market/kitchen-availability";
import { useCart } from "@/hooks/use-cart";
import { formatDistance } from "@/lib/location";

export function DishCard({ dish, distance }: { dish: Dish; distance: number | null }) {
  const { items, addItem } = useCart();
  const inCart = items.find(i => i.dishId === dish.id)?.quantity ?? 0;
  const remaining = Math.max(0, dish.quantityAvailable - inCart);
  const soldOut = dish.quantityAvailable <= 0;
  const kitchen = dish.chefKitchenName || dish.chefName;
  const ordering = useKitchenOrdering(dish.chefId);
  const cannotOrder = ordering.blocked || ordering.checking;

  const quickAdd = () => {
    if (remaining <= 0 || cannotOrder) return;
    addItem({
      dishId: dish.id, name: dish.name, image: dish.image, unitPrice: dish.price,
      currency: currencyOf(dish), spiceLevel: dish.spiceLevel, quantity: 1,
      chefId: dish.chefId, chefName: dish.chefName, chefKitchenName: dish.chefKitchenName,
    });
  };

  return (
    <article className="group relative flex flex-col bg-card rounded-2xl overflow-hidden border border-border shadow-sm hover:shadow-md transition-shadow" data-testid={`card-dish-${dish.id}`}>
      <Link href={`/dish/${dish.id}`} className="block aspect-[4/3] bg-muted relative overflow-hidden" tabIndex={-1} aria-hidden="true">
        <img src={getImageUrl(dish.image)} alt="" loading="lazy" className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${soldOut ? "grayscale opacity-70" : ""}`} />
        {soldOut ? (
          <span className="absolute top-3 left-3 bg-cnd-ink/85 text-cnd-cream text-xs font-bold px-2.5 py-1 rounded-full">Sold out</span>
        ) : dish.quantityAvailable <= 5 && (
          <span className="absolute top-3 left-3 bg-card/95 text-primary text-xs font-bold px-2.5 py-1 rounded-full">Only {dish.quantityAvailable} left</span>
        )}
        <span className="absolute bottom-3 left-3 bg-card/95 text-foreground text-sm font-bold px-2.5 py-1 rounded-full shadow-sm" data-testid={`text-price-${dish.id}`}>{priceOf(dish, dish.price)}</span>
      </Link>
      <div className="p-4 flex flex-col flex-1">
        <div className="flex justify-between items-start gap-2 mb-1">
          <h3 className="font-serif font-bold text-lg leading-tight text-cnd-olive">
            <Link href={`/dish/${dish.id}`} className="hover:underline focus-visible:underline" data-testid={`link-dish-${dish.id}`}>{dish.name}</Link>
          </h3>
          {dish.ratingCount > 0 ? <StarRating value={dish.rating} count={dish.ratingCount} /> : <span className="text-[11px] font-semibold text-muted-foreground whitespace-nowrap">Be the first to rate this dish</span>}
        </div>
        <p className="text-muted-foreground text-sm line-clamp-2 mb-3">{dish.description}</p>
        <div className="mb-3 flex gap-1.5 flex-wrap items-center">
          <FoodTypeBadge dish={dish} /><SpiceLevelBadge level={dish.spiceLevel} />
          {dish.chefFssaiLicensed && <span className="text-xs font-semibold text-cnd-olive bg-cnd-pistachio border border-cnd-olive/20 rounded px-1.5 py-0.5">FSSAI-licensed</span>}
        </div>
        <div className="mb-3"><ServiceInfo prepMinutes={dish.preparationMinutes} /></div>
        <div className="mb-3"><KitchenAvailability chefId={dish.chefId} compact /></div>
        <div className="flex items-center gap-2 mt-auto pt-3 border-t border-cnd-line">
          <ChefAvatar src={dish.chefAvatar} name={dish.chefName} className="w-7 h-7" textClass="text-[9px]" />
          <Link href={`/chef/${dish.chefId}`} className="min-w-0 text-sm font-semibold truncate hover:underline" data-testid={`link-chef-${dish.chefId}-dish-${dish.id}`}>{kitchen}</Link>
          {dish.chefVerified && <VerifiedBadge label="" />}
          <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground font-semibold shrink-0">
            <MapPin className="w-3 h-3 text-primary" aria-hidden="true" />{distance != null ? formatDistance(distance) : dish.chefPickupArea}
          </span>
        </div>
        <div className="flex items-center gap-2 mt-3">
          {inCart > 0 && <span className="text-xs font-semibold text-cnd-olive inline-flex items-center gap-1" data-testid={`text-incart-${dish.id}`}><Check className="w-3.5 h-3.5" />{inCart} in cart</span>}
          <button type="button" onClick={quickAdd} disabled={remaining <= 0 || cannotOrder}
            aria-label={ordering.blocked ? `${kitchen} isn't taking orders right now` : soldOut ? `${dish.name} is sold out` : remaining <= 0 ? `All available ${dish.name} are in your cart` : `Add one ${dish.name} to cart`}
            data-testid={`button-quick-add-${dish.id}`}
            className="ml-auto inline-flex items-center gap-1.5 min-h-10 px-4 rounded-full text-sm font-bold bg-primary text-primary-foreground hover:bg-cnd-red-deep disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed transition-colors">
            {ordering.blocked ? "Not taking orders" : soldOut ? "Sold out" : remaining <= 0 ? "Max in cart" : <><Plus className="w-4 h-4" aria-hidden="true" />Add to Cart</>}
          </button>
        </div>
      </div>
    </article>
  );
}

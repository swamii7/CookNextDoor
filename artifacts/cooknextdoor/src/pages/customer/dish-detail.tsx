import { DishSkeleton } from "@/components/skeletons";
import { useKitchenOrdering } from "@/components/market/kitchen-availability";
import { FavoriteButton } from "@/components/market/favorite-button";
import { KitchenAvailability } from "@/components/market/kitchen-availability";
import { ChefAvatar } from "@/components/ui-kit";
import { priceOf, currencyOf } from "@/lib/money";
import { SpiceLevelBadge } from "@/components/spice-level-badge";
import { useGetDish, getGetDishQueryKey } from "@workspace/api-client-react";
import { CustomerLayout, TopBar } from "@/components/layout";
import { getImageUrl } from "@/lib/image-helper";
import { StarRating, VerifiedBadge, PrimaryButton, GhostButton } from "@/components/ui-kit";
import { ReviewsSection } from "@/components/market/reviews-section";
import { useCart } from "@/hooks/use-cart";
import { useParams, Link } from "wouter";
import { useState } from "react";
import { DishStepper } from "@/components/market/dish-stepper";
import { CartSummaryBar } from "@/components/discovery/quick-access";
import { KitchenClosedActions } from "@/components/market/kitchen-closed-actions";
import { Minus, Plus, Leaf, Info, Clock, Scale, AlertTriangle, Truck } from "lucide-react";

export default function DishDetailPage() {
  const { id } = useParams<{ id: string }>();
  const dishId = parseInt(id || "0", 10);
  const { data: dish, isLoading } = useGetDish(dishId, { query: { enabled: !!dishId, queryKey: getGetDishQueryKey(dishId) } });
  
  const { addItem, items, removeItem } = useCart();
  const cartItem = items.find(i => i.dishId === dishId);
  const [quantity, setQuantity] = useState(1);
  const ordering = useKitchenOrdering(dish?.chefId ?? 0);

  if (isLoading) {
    return <CustomerLayout active="home" width="wide"><DishSkeleton /></CustomerLayout>;
  }
  if (!dish) return <CustomerLayout active="home"><div className="p-5">Dish not found</div></CustomerLayout>;

  const soldOut = dish.quantityAvailable <= 0;
  const cannotAdd = ordering.blocked || ordering.checking || soldOut;
  const handleAddToCart = () => {
    if (cannotAdd) return;
    const added = addItem({
      dishId: dish.id,
      name: dish.name,
      image: dish.image,
      unitPrice: dish.price,
      currency: currencyOf(dish),
      spiceLevel: dish.spiceLevel,
      quantity,
      chefId: dish.chefId,
      chefName: dish.chefName,
      chefKitchenName: dish.chefKitchenName,
    });
    if (added) setQuantity(1);
  };

  return (
    <CustomerLayout active="home" width="wide">
      <div className="relative md:grid md:grid-cols-2 md:gap-10 md:pt-8 md:px-4">
        <div className="absolute md:hidden top-0 w-full z-10 p-5 flex justify-between">
          <Link href={`/chef/${dish.chefId}`} aria-label="Back to chef's menu" data-testid="link-back-to-chef-mobile" className="w-10 h-10 rounded-full bg-black/30 backdrop-blur text-white flex items-center justify-center">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
          </Link>
        </div>
        
        <div className="aspect-[4/3] w-full relative md:rounded-3xl md:overflow-hidden md:sticky md:top-28 md:self-start">
          <img src={getImageUrl(dish.image)} alt={dish.name} className="w-full h-full object-cover" />
        </div>

        <div className="p-5 -mt-6 md:mt-0 md:p-0 relative bg-background rounded-t-3xl md:rounded-none">
          <Link href={`/chef/${dish.chefId}`} className="hidden md:inline-flex items-center gap-1.5 text-sm font-semibold text-cnd-ink-soft hover:text-cnd-ink mb-4" data-testid="button-back">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg> Back to chef's menu
          </Link>
          <div className="flex justify-between items-start mb-2">
            <h1 className="font-serif text-2xl md:text-4xl font-bold leading-tight">{dish.name}</h1>
            <div className="flex items-center gap-3"><div className="font-serif font-bold text-xl md:text-3xl text-primary">{priceOf(dish, dish.price)}</div><FavoriteButton dishId={dish.id} /></div>
          </div>
          
          {/* With no ratings yet, "Be the first to rate" appears once, in the reviews section. */}
          {dish.ratingCount > 0 && <div className="mb-3"><StarRating value={dish.rating} count={dish.ratingCount} subject="dish" /></div>}
          <div className="flex gap-2 mb-4">
            <span className="bg-muted text-muted-foreground px-2 py-0.5 rounded-md text-xs font-bold uppercase tracking-wider">{dish.cuisine}</span>
            {dish.isVegan && <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded-md text-xs font-bold uppercase tracking-wider flex items-center gap-1"><Leaf className="w-3 h-3"/> Vegan</span>}
            <SpiceLevelBadge level={dish.spiceLevel} />
          </div>

          <p className="text-muted-foreground text-sm mb-6 leading-relaxed">
            {dish.description}
          </p>

          <div className="mb-4"><KitchenAvailability chefId={dish.chefId} actions={false} /></div>
          <Link href={`/chef/${dish.chefId}`} className="flex items-center gap-3 p-3 bg-muted rounded-xl mb-6 hover:bg-muted/80 transition-colors">
            <ChefAvatar src={dish.chefAvatar} name={dish.chefName} className="w-12 h-12" textClass="text-sm" />
            <div className="flex-1">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sm">{dish.chefName}</span>
                {dish.chefVerified && <VerifiedBadge label="" />}
              </div>
              <div className="text-xs text-muted-foreground">View profile & menu</div>
            </div>
            <div className="text-primary pr-2">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6" /></svg>
            </div>
          </Link>

          <div className="space-y-4 mb-6">
            <div className="flex items-start gap-3">
              <Info className="w-5 h-5 text-muted-foreground mt-0.5" />
              <div>
                <div className="font-semibold text-sm">Availability</div>
                <div className="text-sm text-muted-foreground">{ordering.blocked && !soldOut
                  ? `${dish.quantityAvailable} portions listed · not orderable until the kitchen starts taking orders`
                  : `${dish.availabilityText} • ${dish.quantityAvailable} portions left`}</div>
              </div>
            </div>
            
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-muted-foreground mt-0.5" />
              <div>
                <div className="font-semibold text-sm">Preparation time</div>
                <div className="text-sm text-muted-foreground" data-testid="text-prep-minutes">{dish.preparationMinutes != null ? `About ${dish.preparationMinutes} min${ordering.blocked ? ", once the kitchen takes orders" : ""}` : "Not provided"}</div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Truck className="w-5 h-5 text-muted-foreground mt-0.5" />
              <div>
                <div className="font-semibold text-sm">Pickup / delivery</div>
                <div className="text-sm text-muted-foreground" data-testid="text-collection-options">Pickup only · No delivery</div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Scale className="w-5 h-5 text-muted-foreground mt-0.5" />
              <div className="min-w-0">
                <div className="font-semibold text-sm">Portion size</div>
                <div className="text-sm text-muted-foreground whitespace-pre-line break-words" data-testid="text-portion-size">{dish.portionSize?.trim() ? dish.portionSize : "Not provided"}</div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-muted-foreground mt-0.5" />
              <div>
                <div className="font-semibold text-sm text-red-700">Allergens</div>
                <div className={`text-sm ${dish.allergens && dish.allergens.length > 0 ? "font-semibold text-red-700" : "text-muted-foreground"}`} data-testid="text-allergens">
                  {dish.allergens && dish.allergens.length > 0 ? `Contains: ${dish.allergens.join(", ")}` : "Not provided by the chef"}
                </div>
                <div className="text-xs text-muted-foreground mt-1">Prepared in a home kitchen; cross-contact is possible. Confirm ingredients and allergy requirements with the chef before ordering.</div>
              </div>
            </div>
          </div>

          <ReviewsSection subject="dish" id={dish.id} rating={dish.rating} ratingCount={dish.ratingCount} />
        </div>
      </div>
      
      <div className="sticky bottom-[76px] md:bottom-6 z-20 mx-3 md:mx-5 mb-4 bg-card border border-border rounded-2xl p-4 md:p-5 shadow-[0_10px_40px_rgba(43,33,28,0.12)]">
        {items.length > 0 && !(ordering.blocked && cartItem) && <div className="mb-3"><CartSummaryBar variant="inline" /></div>}
        {ordering.blocked ? (
          <>
            {cartItem && (
              <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 text-sm font-semibold">
                <Link href="/cart" className="underline underline-offset-4">{cartItem.quantity} in your cart</Link>
                <button type="button" onClick={() => removeItem(dish.id)} data-testid="remove-closed-dish"
                  className="min-h-11 text-destructive underline underline-offset-4">Remove from cart</button>
              </div>
            )}
            <KitchenClosedActions chefId={dish.chefId} compact />
          </>
        ) : cartItem ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold">In your cart</div>
                <div className="text-xs text-muted-foreground">{ordering.checking ? "Checking kitchen…" : `${dish.quantityAvailable} ${dish.quantityAvailable === 1 ? "portion" : "portions"} available`}</div>
              </div>
              <DishStepper dish={dish} />
            </div>
          </div>
        ) : (
        <div className="flex items-center gap-4">
          <div className="flex items-center bg-muted rounded-full p-1">
            <button 
              onClick={() => setQuantity(Math.max(1, quantity - 1))}
              className="w-10 h-10 rounded-full bg-card flex items-center justify-center shadow-sm disabled:opacity-40"
              disabled={quantity <= 1 || cannotAdd}
              aria-label="One less"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-8 text-center font-bold" data-testid="text-dish-quantity">{quantity}</span>
            <button 
              onClick={() => setQuantity(Math.min(dish.quantityAvailable, quantity + 1))}
              className="w-10 h-10 rounded-full bg-card flex items-center justify-center shadow-sm disabled:opacity-40"
              disabled={quantity >= dish.quantityAvailable || cannotAdd}
              aria-label="One more"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <PrimaryButton onClick={handleAddToCart} disabled={cannotAdd} className="flex-1 py-4 text-base" data-testid="button-add-to-cart">
            {soldOut ? "Sold out" : ordering.checking ? "Checking kitchen…" : `Add ${quantity} to Cart · ${priceOf(dish, dish.price * quantity)}`}
          </PrimaryButton>
        </div>
        )}
      </div>
    </CustomerLayout>
  );
}

import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { getDish, type Dish } from "@workspace/api-client-react";
import { useCart } from "@/hooks/use-cart";
import { currencyOf, priceOf } from "@/lib/money";
import { getImageUrl } from "@/lib/image-helper";
import { recommendCheckoutDishes } from "@/lib/checkout-recommendations";
import { FoodPreferenceFilter, FoodTypeBadge } from "@/components/food-preference-filter";
import { matchesFoodFilter, type FoodFilter } from "@/lib/food-preference";
import { UtensilsCrossed } from "lucide-react";

export function CheckoutRecommendations({ dishes, loading, failed, onRefresh }: {
  dishes: Dish[];
  loading: boolean;
  failed: boolean;
  onRefresh: () => Promise<unknown>;
}) {
  const { items, addItem } = useCart();
  const latest = useRef({ items, addItem });
  latest.current = { items, addItem };
  const mounted = useRef(true);
  const busy = useRef(false);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [foodFilter, setFoodFilter] = useState<FoodFilter>("all");
  const preference = useRef(foodFilter);
  preference.current = foodFilter;
  const [confirmation, setConfirmation] = useState("");
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const recommendations = recommendCheckoutDishes(dishes, items, foodFilter);

  const addRecommendation = async (displayed: Dish) => {
    if (busy.current) return;
    busy.current = true;
    setPendingId(displayed.id);
    setError("");
    setConfirmation("");
    try {
      const dish = await getDish(displayed.id, { cache: "no-store" });
      if (!mounted.current) return;
      const basket = latest.current.items;
      if (!basket.length || basket[0].chefId !== dish.chefId ||
          currencyOf(basket[0]) !== currencyOf(dish) || basket.some(item => item.dishId === dish.id)) {
        setError("Your cart has changed. Please review the suggestions again.");
        return;
      }
      if (!dish.published || dish.quantityAvailable < 1) {
        setError("This dish is no longer available. Choose another suggestion.");
        await onRefresh();
        return;
      }
      if (!matchesFoodFilter(dish, preference.current)) {
        setError("This dish no longer matches your food preference. Please review the updated suggestions.");
        await onRefresh();
        return;
      }
      if (dish.price !== displayed.price) {
        setError("This dish’s price has changed. Review the updated price before adding it.");
        await onRefresh();
        return;
      }
      if (latest.current.addItem({
        dishId: dish.id, chefId: dish.chefId, chefName: dish.chefName,
        chefKitchenName: dish.chefKitchenName, name: dish.name,
        image: dish.image, unitPrice: dish.price, currency: dish.currency,
        quantity: 1, spiceLevel: dish.spiceLevel,
      })) setConfirmation(`${dish.name} added — your subtotal has been updated.`);
    } catch {
      if (mounted.current) {
        setError("Couldn’t confirm this dish’s availability. Nothing was added. Please retry or choose another dish.");
        void onRefresh();
      }
    } finally {
      busy.current = false;
      if (mounted.current) setPendingId(null);
    }
  };

  if (!items.length) return null;
  return (
    <section className="bg-card rounded-2xl border border-border p-5" aria-label="Checkout recommendations">
      <h2 className="font-serif text-xl font-bold">Recommended from this kitchen</h2>
      <p className="text-sm text-muted-foreground mt-1 mb-4">Add another dish from {items[0].chefKitchenName || items[0].chefName || "the same kitchen"}.</p>
      <FoodPreferenceFilter value={foodFilter} onChange={setFoodFilter} />
      {confirmation && <p role="status" className="text-sm font-semibold text-primary mb-3">{confirmation}</p>}
      {error && <p role="alert" className="text-sm text-destructive mb-3">{error}</p>}
      {failed ? (
        <p className="text-sm">Couldn’t load suggestions. <button className="underline font-semibold" onClick={() => void onRefresh()}>Retry suggestions</button></p>
      ) : !recommendations.length ? (
        <p role="status" className="text-sm text-muted-foreground">{loading ? "Finding available dishes…" : foodFilter !== "all" ? "No additional dishes match this preference. Try All food. Unlabelled dishes appear only under All food." : "No additional dishes are available from this kitchen right now."}</p>
      ) : (
        <ul className="grid sm:grid-cols-2 gap-3">
          {recommendations.map(dish => (
            <li key={dish.id} className="rounded-xl border border-border overflow-hidden flex flex-col min-w-0" data-testid={`recommendation-${dish.id}`}>
              <Link href={`/dish/${dish.id}`} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary">
                {dish.image ? <img src={getImageUrl(dish.image)} alt={dish.name} className="w-full aspect-[16/9] object-cover" loading="lazy" /> :
                  <div className="w-full aspect-[16/9] bg-muted flex flex-col items-center justify-center gap-2 text-muted-foreground"><UtensilsCrossed className="w-6 h-6" aria-hidden="true" /><span className="text-xs">Photo not provided</span></div>}
                <div className="min-w-0 p-3 pb-0">
                  <h3 className="text-sm font-bold break-words">{dish.name}</h3>
                  <FoodTypeBadge dish={dish} />
                  <p className="text-sm font-bold text-primary mt-1">{priceOf(dish, dish.price)}</p>
                </div>
              </Link>
              <div className="p-3 pt-0 flex flex-col flex-1">
              <p className="text-xs text-muted-foreground my-2 break-words"><span className="text-red-700 font-bold">Allergens: </span>{dish.allergens?.length ? <span className="text-red-700 font-semibold">{dish.allergens.join(", ")}</span> : "Not provided — check with the chef"}</p>
              <button disabled={loading || pendingId !== null} onClick={() => void addRecommendation(dish)}
                aria-label={`Add one ${dish.name} to cart`}
                className="mt-auto min-h-11 rounded-lg bg-primary text-primary-foreground px-3 py-2 text-sm font-bold disabled:opacity-50">
                {pendingId === dish.id ? "Checking availability…" : "Add to Cart"}
              </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

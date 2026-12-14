import { Minus, Plus } from "lucide-react";
import type { Dish } from "@workspace/api-client-react";
import { useCart } from "@/hooks/use-cart";
import { currencyOf } from "@/lib/money";
import { useKitchenOrdering } from "@/components/market/kitchen-availability";

type StepperDish = Pick<Dish, "id" | "name" | "image" | "price" | "currency" | "spiceLevel" | "chefId" | "chefName" | "chefKitchenName" | "quantityAvailable">;

/**
 * Shared add control: "Add" when the dish isn't in the cart, then a compact "− qty +" stepper.
 * Minus to 0 removes the line; plus stops at the portions available. Adding from a different
 * kitchen goes through the cart's existing "start a new cart" confirmation.
 */
export function DishStepper({ dish, size = "md", className = "" }: { dish: StepperDish; size?: "sm" | "md"; className?: string }) {
  const { items, addItem, updateQuantity } = useCart();
  const qty = items.find((i) => i.dishId === dish.id)?.quantity ?? 0;
  const ordering = useKitchenOrdering(dish.chefId);
  const soldOut = dish.quantityAvailable <= 0;
  const cannotAdd = ordering.blocked || ordering.checking || soldOut;
  const h = size === "sm" ? "h-9" : "h-10";
  const stop = (e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); };

  if (qty === 0) {
    const label = ordering.blocked ? "Not taking orders" : soldOut ? "Sold out" : ordering.checking ? "Checking…" : "Add";
    return (
      <button
        type="button"
        disabled={cannotAdd}
        onClick={(e) => {
          stop(e);
          if (cannotAdd) return;
          addItem({
            dishId: dish.id, name: dish.name, image: dish.image, unitPrice: dish.price,
            currency: currencyOf(dish), spiceLevel: dish.spiceLevel, quantity: 1,
            chefId: dish.chefId, chefName: dish.chefName, chefKitchenName: dish.chefKitchenName,
          });
        }}
        aria-label={cannotAdd ? `${dish.name}: ${label}` : `Add ${dish.name} to cart`}
        data-testid={`button-add-${dish.id}`}
        className={`${h} ${className} inline-flex items-center justify-center gap-1 px-4 min-w-[92px] rounded-xl border text-sm font-bold uppercase tracking-wide transition-colors
          ${cannotAdd ? "border-border bg-muted text-muted-foreground cursor-not-allowed normal-case tracking-normal" : "border-primary/40 bg-card text-primary hover:bg-cnd-pistachio shadow-sm"}`}
      >
        {!cannotAdd && <Plus className="w-4 h-4" aria-hidden="true" />}{label}
      </button>
    );
  }

  const atMax = qty >= dish.quantityAvailable;
  const plusDisabled = atMax || ordering.blocked || ordering.checking;
  return (
    <div
      role="group"
      aria-label={`${dish.name} quantity in cart`}
      data-testid={`stepper-${dish.id}`}
      onClick={stop}
      className={`${h} ${className} inline-flex items-center justify-between min-w-[92px] rounded-xl bg-primary text-primary-foreground shadow-sm`}
    >
      <button type="button" onClick={(e) => { stop(e); updateQuantity(dish.id, qty - 1); }}
        aria-label={qty === 1 ? `Remove ${dish.name} from cart` : `One less ${dish.name}`}
        data-testid={`button-minus-${dish.id}`} className={`${h} w-9 grid place-items-center rounded-l-xl hover:bg-black/10`}>
        <Minus className="w-4 h-4" aria-hidden="true" />
      </button>
      <span className="min-w-[1.5rem] text-center text-sm font-bold tabular-nums" data-testid={`text-qty-${dish.id}`} aria-live="polite">{qty}</span>
      <button type="button" disabled={plusDisabled} onClick={(e) => { stop(e); if (!plusDisabled) updateQuantity(dish.id, qty + 1); }}
        aria-label={atMax ? `All ${dish.quantityAvailable} available ${dish.name} are in your cart` : ordering.blocked ? "Kitchen isn't taking orders" : `One more ${dish.name}`}
        title={atMax ? `Only ${dish.quantityAvailable} available` : undefined}
        data-testid={`button-plus-${dish.id}`} className={`${h} w-9 grid place-items-center rounded-r-xl hover:bg-black/10 disabled:opacity-40 disabled:cursor-not-allowed`}>
        <Plus className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}

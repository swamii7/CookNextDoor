import { priceOf, formatMoney, currencyOf } from "@/lib/money";
import { CustomerLayout, TopBar } from "@/components/layout";
import { getImageUrl } from "@/lib/image-helper";
import { PrimaryButton } from "@/components/ui-kit";
import { useCart } from "@/hooks/use-cart";
import { CartItemSource } from "@/components/cart-item-source";
import { CartStockStatus } from "@/components/cart-stock-status";
import { useCartAvailability } from "@/hooks/use-cart-availability";
import { OrderFeeSummary } from "@/components/order-fee-summary";
import { previewOrderTotal } from "@/lib/order-fees";
import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Minus, Plus, Trash2, ArrowRight } from "lucide-react";

export default function CartPage() {
  const { items, updateQuantity, removeItem, totalItems, subtotal } = useCart();
  const [, setLocation] = useLocation();
  const cartCurrency = items.length ? currencyOf(items[0]) : "INR";
  const preview = previewOrderTotal(subtotal, cartCurrency, items.length);
  const stock = useCartAvailability(items);
  const [verifying, setVerifying] = useState(false);
  const checkout = async () => {
    if (verifying) return;
    setVerifying(true);
    try {
      if (await stock.checkNow()) setLocation("/checkout");
    } finally { setVerifying(false); }
  };

  return (
    <CustomerLayout active="cart" width="medium">
      <TopBar title="Your Order" backTo="/" />
      <div className="p-5 pb-24 md:pt-4">
        {items.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-20 h-20 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
            </div>
            <h2 className="font-serif text-xl font-bold mb-2">Your cart is empty</h2>
            <p className="text-muted-foreground mb-8">Looks like you haven't added any meals yet.</p>
            <Link href="/">
              <PrimaryButton>Discover Meals</PrimaryButton>
            </Link>
          </div>
        ) : (
          <div className="lg:grid lg:grid-cols-[1fr_360px] lg:gap-8 lg:items-start">
            <div className="space-y-4 mb-8 lg:mb-0">
              {items.map((item) => (
                <div key={item.dishId} className="flex gap-4 p-3 bg-card rounded-2xl border border-border">
                  <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0">
                    <img src={getImageUrl(item.image)} alt={item.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-between py-1">
                    <div className="flex justify-between items-start">
                      <h3 className="font-bold text-sm leading-tight pr-4">{item.name}</h3>
                      <button onClick={() => removeItem(item.dishId)} className="text-muted-foreground hover:text-destructive">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <CartItemSource item={item} />
                    <CartStockStatus status={stock.statusFor(item)} />
                    <div className="flex justify-between items-end">
                      <div className="text-sm" data-testid={`text-line-total-${item.dishId}`}><span className="text-muted-foreground">{priceOf(item, item.unitPrice)} × {item.quantity} = </span><span className="font-bold text-primary">{priceOf(item, item.unitPrice * item.quantity)}</span></div>
                      <div className="flex items-center bg-muted rounded-full p-0.5">
                        <button onClick={() => updateQuantity(item.dishId, item.quantity - 1)} className="w-7 h-7 rounded-full bg-card flex items-center justify-center shadow-sm">
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-6 text-center text-xs font-bold">{item.quantity}</span>
                        <button disabled={stock.checking || verifying || item.quantity >= stock.statusFor(item).remaining} aria-label={`Add a portion of ${item.name}`} onClick={() => updateQuantity(item.dishId, item.quantity + 1)} className="w-7 h-7 rounded-full bg-card flex items-center justify-center shadow-sm disabled:opacity-40 disabled:cursor-not-allowed">
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="lg:sticky lg:top-28">
            <div className="bg-card rounded-2xl p-5 border border-border space-y-3 mb-6">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="font-semibold">{formatMoney(subtotal, cartCurrency)}</span>
              </div>
              <OrderFeeSummary subtotal={subtotal} currency={cartCurrency} itemCount={items.length} />
              <p className="text-xs text-muted-foreground">Availability is checked every 15 seconds and again before checkout. Portions aren’t reserved in your cart.</p>
              {stock.failed && <button onClick={() => void stock.checkNow()} className="text-sm text-primary underline">Retry availability check</button>}
              {!stock.failed && !stock.checking && !stock.allAvailable && <p role="alert" className="text-sm text-destructive">Reduce quantities or remove unavailable items to continue.</p>}
            </div>

            <div className="fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 rounded-2xl border border-border bg-card p-3 shadow-lg md:static md:border-0 md:bg-transparent md:p-0 md:shadow-none">
              <PrimaryButton disabled={verifying || stock.checking || !stock.allAvailable} onClick={() => void checkout()} className="min-h-14 py-4 flex items-center justify-between gap-3 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary" data-testid="button-checkout">
                <span>{verifying || stock.checking ? "Checking availability…" : "Checkout"}</span>
                <span className="flex items-center gap-2">
                  {preview.total === null ? "Total unavailable" : `${preview.estimated ? "≈ " : ""}${formatMoney(preview.total, "INR")}`}
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </span>
              </PrimaryButton>
              <p className="text-center text-xs text-muted-foreground mt-2">Review {totalItems} {totalItems === 1 ? "item" : "items"} · Test checkout only, nothing is charged</p>
            </div>
            </div>
          </div>
        )}
      </div>
    </CustomerLayout>
  );
}

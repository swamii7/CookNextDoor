import { Link } from "wouter";
import { Heart, CalendarClock, Gift, ShoppingBag, ArrowRight } from "lucide-react";
import { useCart } from "@/hooks/use-cart";
import { formatMoney } from "@/lib/money";

/** Cart bar shown while the cart has items: count and total, the kitchen, and a "View cart" link.
 * `floating` sits above the phone tab bar; `inline` is used inside another sticky panel (dish page). */
export function CartSummaryBar({ variant = "floating" }: { variant?: "floating" | "inline" }) {
  const { items, totalItems, subtotal } = useCart();
  if (!totalItems) return null;
  const kitchen = items[0].chefKitchenName || items[0].chefName || "one kitchen";
  const position = variant === "floating"
    ? "fixed z-30 left-4 right-4 bottom-20 md:bottom-6 md:left-auto md:right-8 md:w-[380px] shadow-lg"
    : "w-full";
  return (
    <Link href="/cart" data-testid="link-cart-summary"
      className={`${position} flex items-center gap-3 rounded-2xl bg-cnd-olive text-cnd-cream px-4 py-3 hover:bg-cnd-ink transition-colors`}>
      <span className="w-10 h-10 rounded-full bg-cnd-gold text-cnd-ink grid place-items-center shrink-0"><ShoppingBag className="w-5 h-5" aria-hidden="true" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold" data-testid="text-cart-summary-count">{totalItems} {totalItems === 1 ? "item" : "items"} · {formatMoney(subtotal, items[0].currency ?? "USD")}</span>
        <span className="block text-xs text-cnd-cream/80 truncate" data-testid="text-cart-summary-kitchen">From {kitchen}</span>
      </span>
      <span className="shrink-0 inline-flex items-center gap-1 text-sm font-bold">View cart<ArrowRight className="w-4 h-4" aria-hidden="true" /></span>
    </Link>
  );
}

export function QuickAccess() {
  const links = [
    { href: "/favorites", label: "Favourites", sub: "Dishes you saved", icon: Heart },
    { href: "/orders", label: "My Orders", sub: "Track pickup orders", icon: CalendarClock },
    { href: "/community", label: "Community Food Sharing", sub: "Free food shared nearby", icon: Gift },
  ];
  return (
    <nav aria-label="Quick access" className="grid grid-cols-3 gap-2 md:gap-3 mb-6">
      {links.map(l => (
        <Link key={l.href} href={l.href} data-testid={`link-quick-${l.href.slice(1)}`}
          className="flex flex-col md:flex-row md:items-center gap-2 md:gap-3 rounded-2xl bg-cnd-pistachio/70 border border-cnd-olive/10 p-3 md:p-4 hover:bg-cnd-pistachio transition-colors">
          <span className="w-9 h-9 rounded-full bg-card text-primary grid place-items-center shrink-0"><l.icon className="w-4 h-4" aria-hidden="true" /></span>
          <span className="min-w-0">
            <span className="block text-sm font-bold text-cnd-olive">{l.label}</span>
            <span className="hidden md:block text-xs text-muted-foreground">{l.sub}</span>
          </span>
        </Link>
      ))}
    </nav>
  );
}

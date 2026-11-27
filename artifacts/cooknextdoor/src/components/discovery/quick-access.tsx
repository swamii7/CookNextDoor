import { Link } from "wouter";
import { Heart, CalendarClock, Gift, ShoppingBag, ArrowRight } from "lucide-react";
import { useCart } from "@/hooks/use-cart";

export function CartSummaryBar() {
  const { items, totalItems } = useCart();
  if (!totalItems) return null;
  const kitchen = items[0].chefKitchenName || items[0].chefName || "one kitchen";
  return (
    <Link href="/cart" data-testid="link-cart-summary"
      className="fixed z-30 left-4 right-4 bottom-20 md:bottom-6 md:left-auto md:right-8 md:w-[360px] flex items-center gap-3 rounded-2xl bg-cnd-olive text-cnd-cream px-4 py-3 shadow-lg hover:bg-cnd-ink transition-colors">
      <span className="w-10 h-10 rounded-full bg-cnd-gold text-cnd-ink grid place-items-center shrink-0"><ShoppingBag className="w-5 h-5" aria-hidden="true" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">{totalItems} {totalItems === 1 ? "item" : "items"} · View Cart</span>
        <span className="block text-xs text-cnd-cream/80 truncate">From {kitchen} · test checkout, no real payment</span>
      </span>
      <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
    </Link>
  );
}

export function QuickAccess() {
  const links = [
    { href: "/favorites", label: "Favourites", sub: "Dishes you saved", icon: Heart },
    { href: "/orders", label: "My Orders", sub: "Track test orders", icon: CalendarClock },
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

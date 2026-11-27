import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Home, CalendarClock, Gift, User, UtensilsCrossed, ChefHat, ShoppingBag } from "lucide-react";
import { useCart } from "@/hooks/use-cart";
import { NotificationBell } from "@/components/notification-bell";

/** Kept for backwards compatibility; no longer renders a fake device status bar. */
export function StatusBar(_props: { dark?: boolean }) {
  return null;
}

type Width = "wide" | "medium" | "narrow";
const widthClass: Record<Width, string> = {
  wide: "max-w-7xl",
  medium: "max-w-5xl",
  narrow: "max-w-3xl",
};

import { BrandLogo } from "@/components/brand-logo";

function Brand({ href, sub }: { href: string; sub?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 shrink-0" data-testid="link-brand">
      <BrandLogo className="w-10 h-10" />
      <span className="leading-none">
        <span className="block font-serif text-[19px] font-bold text-cnd-olive tracking-tight">Cook Next Door</span>
        {sub && <span className="block text-[10px] uppercase tracking-[0.18em] font-bold text-cnd-ink-soft mt-1">{sub}</span>}
      </span>
    </Link>
  );
}

type NavItem = { key: string; label: string; icon: typeof Home; path: string; badge?: number };

/**
 * Customer-site tabs, rendered inside the Chef Portal so chefs can return to
 * customer screens. Links use "~" to escape the nested /chef-portal route.
 */
export function CustomerTabsStrip() {
  const tabs = [
    { key: "home", label: "Discover", path: "~/" },
    { key: "community", label: "Community", path: "~/community" },
    { key: "orders", label: "Orders", path: "~/orders" },
    { key: "cart", label: "Cart", path: "~/cart" },
    { key: "account", label: "Account", path: "~/account" },
  ];
  return (
    <nav aria-label="Customer site" className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1">
      {tabs.map((t) => (
        <Link key={t.key} href={t.path} data-testid={`link-portal-customer-${t.key}`} className="min-w-0 text-center px-2 sm:px-3 py-2 rounded-full text-[13px] font-semibold text-cnd-ink-soft hover:text-cnd-ink hover:bg-cnd-pistachio/50">
          {t.label}
        </Link>
      ))}
      <span aria-current="page" data-testid="link-portal-customer-chef-portal" className="min-w-0 text-center px-2 sm:px-3 py-2 rounded-full text-[13px] font-semibold bg-cnd-pistachio text-cnd-olive">
        Chef Portal
      </span>
    </nav>
  );
}

function Shell({
  children,
  brandHref,
  brandSub,
  desktopNav,
  desktopRight,
  mobileNav,
  active,
  width,
  tone,
}: {
  children: ReactNode;
  brandHref: string;
  brandSub?: string;
  desktopNav: NavItem[];
  desktopRight: ReactNode;
  mobileNav: NavItem[];
  active: string;
  width: Width;
  tone: "ivory" | "muted";
}) {
  return (
    <div className={`min-h-[100dvh] flex flex-col text-foreground ${tone === "muted" ? "bg-[#F4F1E4]" : "bg-background"}`}>
      <header className="sticky top-0 z-40 bg-cnd-cream/90 backdrop-blur-md border-b border-cnd-line">
        <div className="mx-auto max-w-7xl h-16 md:h-[72px] px-4 md:px-8 flex items-center gap-6">
          <Brand href={brandHref} sub={brandSub} />
          <nav className="hidden md:flex items-center gap-1 ml-4">
            {desktopNav.map((it) => {
              const on = it.key === active;
              return (
                <Link
                  key={it.key}
                  href={it.path}
                  data-testid={`link-nav-${it.key}`}
                  aria-current={on ? "page" : undefined}
                  className={`px-3.5 py-2 rounded-full text-sm font-semibold transition-colors ${
                    on ? "bg-cnd-pistachio text-cnd-olive" : "text-cnd-ink-soft hover:text-cnd-ink hover:bg-cnd-pistachio/50"
                  }`}
                >
                  {it.label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <div className="hidden md:flex items-center gap-2">{desktopRight}</div>
            <div className="md:hidden"><NotificationBell /></div>
          </div>
        </div>
      </header>

      <main className={`flex-1 w-full mx-auto ${widthClass[width]} md:px-4 pb-24 md:pb-12`}>
        {children}
      </main>

      <footer className="hidden md:block border-t border-cnd-line bg-cnd-pistachio/40">
        <div className="mx-auto max-w-7xl px-8 py-8 flex items-center justify-between text-sm text-cnd-ink-soft">
          <Link href={brandHref} aria-label="Cook Next Door home"><BrandLogo full className="w-28 h-auto" /></Link>
          <span>Home cooking from the kitchens on your street.</span>
        </div>
      </footer>

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 flex items-stretch justify-around px-2 pt-2 pb-[max(env(safe-area-inset-bottom),12px)] bg-card border-t border-border shadow-[0_-6px_20px_rgba(42,36,32,0.05)]">
        {mobileNav.map((it) => {
          const on = it.key === active;
          const Icon = it.icon;
          return (
            <Link key={it.key} href={it.path} className="flex flex-col items-center gap-1 flex-1 min-w-0 relative" aria-current={on ? "page" : undefined} data-testid={`link-tab-${it.key}`}>
              <Icon className="w-[22px] h-[22px]" strokeWidth={on ? 2.6 : 2} style={{ color: on ? "var(--color-primary)" : "var(--color-muted-foreground)" }} />
              {it.badge ? (
                <span className="absolute top-[-5px] right-[50%] translate-x-[15px] bg-primary text-white text-[10px] w-4 h-4 flex items-center justify-center rounded-full font-bold">
                  {it.badge}
                </span>
              ) : null}
              <span className="text-[10px] font-semibold whitespace-nowrap leading-tight" style={{ color: on ? "var(--color-primary)" : "var(--color-muted-foreground)" }}>
                {it.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export function CustomerLayout({ children, active, width = "wide" }: { children: ReactNode; active: string; width?: Width }) {
  const { totalItems } = useCart();
  const [location] = useLocation();
  const act = location === "/" && active === "home" ? "home" : active;

  const items: NavItem[] = [
    { key: "home", label: "Discover", icon: Home, path: "/" },
    { key: "community", label: "Community", icon: Gift, path: "/community" },
    { key: "orders", label: "Orders", icon: CalendarClock, path: "/orders" },
    { key: "cart", label: "Cart", icon: UtensilsCrossed, path: "/cart", badge: totalItems },
    { key: "account", label: "Account", icon: User, path: "/account" },
    { key: "chef-portal", label: "Chef Portal", icon: ChefHat, path: "/chef-portal" },
  ];

  const right = (
    <>
      <NotificationBell />
      <Link href="/account" data-testid="link-header-account" className={`w-10 h-10 rounded-full grid place-items-center border transition-colors ${act === "account" ? "bg-cnd-pistachio border-cnd-pistachio text-cnd-olive" : "border-cnd-line text-cnd-ink-soft hover:text-cnd-ink"}`} aria-label="Account">
        <User className="w-[18px] h-[18px]" />
      </Link>
      <Link href="/cart" data-testid="link-header-cart" className="relative flex items-center gap-2 h-10 pl-3.5 pr-4 rounded-full bg-primary text-primary-foreground text-sm font-bold hover:bg-cnd-red-deep transition-colors">
        <ShoppingBag className="w-4 h-4" />
        Cart
        {totalItems > 0 && <span className="ml-0.5 bg-cnd-cream text-primary text-[11px] min-w-5 h-5 px-1.5 rounded-full grid place-items-center">{totalItems}</span>}
      </Link>
    </>
  );

  return (
    <Shell
      brandHref="/"
      desktopNav={items.filter((i) => ["home", "community", "orders", "chef-portal"].includes(i.key))}
      desktopRight={right}
      mobileNav={items}
      active={act}
      width={width}
      tone="ivory"
    >
      {children}
    </Shell>
  );
}

export function TopBar({ title, right, backTo }: { title?: string; right?: ReactNode; backTo?: string }) {
  return (
    <div className="flex items-center justify-between md:justify-start md:gap-4 px-5 py-3 md:pt-8 md:pb-2 sticky top-16 md:static z-20 bg-background/90 md:bg-transparent backdrop-blur-md md:backdrop-blur-none">
      {backTo ? (
        <Link href={backTo} className="w-9 h-9 rounded-full grid place-items-center bg-card border border-border hover:bg-cnd-pistachio/60 transition-colors" data-testid="link-back">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path d="M15 18l-6-6 6-6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
      ) : (
        <div className="w-9 h-9 md:hidden" />
      )}
      {title && <span className="font-serif text-[18px] md:text-3xl font-semibold md:font-bold text-cnd-olive">{title}</span>}
      <div className="w-9 h-9 flex items-center justify-end md:hidden">
        {right ?? <NotificationBell />}
      </div>
      {right && <div className="hidden md:flex ml-auto items-center">{right}</div>}
    </div>
  );
}

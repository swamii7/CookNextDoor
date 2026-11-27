import { ReactNode, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { BrandLogo } from "@/components/brand-logo";
import { Link, useLocation } from "wouter";
import { useClerk, useUser } from "@/lib/auth";
import {
  LayoutDashboard,
  ClipboardList,
  UtensilsCrossed,
  Wallet,
  Banknote,
  MapPin,
  Settings,
  ChefHat,
  LogOut,
  ArrowLeft,
  MessageSquare,
} from "lucide-react";
import { NotificationBell } from "@/chef/components/notification-bell";
import { CUSTOMER_SITE_URL, CHEF_USD_INR_REFERENCE } from "@/chef/lib/api";
import { CustomerTabsStrip } from "@/components/layout";

type NavItem = { key: string; label: string; icon: typeof ChefHat; path: string };

export const NAV: NavItem[] = [
  { key: "dashboard", label: "Today", icon: LayoutDashboard, path: "/" },
  { key: "orders", label: "Orders", icon: ClipboardList, path: "/orders" },
  { key: "menu", label: "Menu", icon: UtensilsCrossed, path: "/menu" },
  { key: "earnings", label: "Earnings", icon: Wallet, path: "/earnings" },
  { key: "cashout", label: "Cashout", icon: Banknote, path: "/cashout" },
  { key: "feedback", label: "Reviews & help", icon: MessageSquare, path: "/feedback" },
  { key: "map", label: "Kitchen map", icon: MapPin, path: "/map" },
  { key: "settings", label: "Settings", icon: Settings, path: "/settings" },
];

const MOBILE_KEYS = ["dashboard", "orders", "menu", "earnings", "settings"];

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-3" data-testid="link-brand">
      <BrandLogo className={`w-11 h-11 ${light ? "bg-white rounded-xl p-1" : ""}`} />
      <span className="leading-none">
        <span className={`block font-serif text-[19px] font-bold tracking-tight ${light ? "text-cnd-cream" : "text-cnd-olive"}`}>Cook Next Door</span>
        <span className={`block text-[10px] uppercase tracking-[0.22em] font-bold mt-1 ${light ? "text-cnd-gold" : "text-primary"}`}>Chef Kitchen</span>
      </span>
    </Link>
  );
}

function UserFooter() {
  const { user } = useUser();
  const { signOut } = useClerk();
  const { toast } = useToast();
  const [signingOut, setSigningOut] = useState(false);
  const onSignOut = async (redirectUrl: string) => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut({ redirectUrl });
    } catch {
      toast({ variant: "destructive", title: "Sign out failed", description: "You're still signed in. Check your connection and try again." });
    } finally {
      setSigningOut(false);
    }
  };
  const base = import.meta.env.BASE_URL;
  if (!user) return null;
  const initials = (user.fullName || user.primaryEmailAddress?.emailAddress || "C").split(/\s+/).map((s) => s[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white/5 p-3">
      <span className="w-9 h-9 rounded-full bg-cnd-gold text-cnd-ink grid place-items-center text-xs font-bold shrink-0">{initials}</span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-cnd-cream truncate" data-testid="text-user-name">{user.fullName || "Home chef"}</p>
        <p className="text-[11px] text-cnd-cream/60 truncate">{user.secondaryLabel}</p>
      </div>
      <button
        onClick={() => void onSignOut(base)}
        disabled={signingOut}
        className="w-8 h-8 rounded-full grid place-items-center text-cnd-cream/70 hover:text-cnd-cream hover:bg-white/10"
        aria-label="Sign out"
        data-testid="button-sign-out"
      >
        <LogOut className="w-4 h-4" />
      </button>
    </div>
  );
}

export function PortalLayout({ children, active, showNav = true }: { children: ReactNode; active: string; showNav?: boolean }) {
  const [location] = useLocation();
  return (
    <div className="min-h-[100dvh] bg-background text-foreground lg:grid lg:grid-cols-[272px_1fr]">
      <aside className="hidden lg:flex flex-col sticky top-0 h-[100dvh] bg-cnd-olive text-cnd-cream px-5 py-6 relative overflow-hidden">
        <div aria-hidden className="absolute -right-24 -bottom-24 w-72 h-72 rounded-full border-[40px] border-white/[0.04]" />
        <Brand light />
        {showNav && (
          <nav className="mt-10 flex flex-col gap-1 relative">
            <p className="px-3 mb-2 text-[10px] uppercase tracking-[0.22em] font-bold text-cnd-cream/45">Kitchen</p>
            {NAV.map((it) => {
              const on = it.key === active;
              const Icon = it.icon;
              return (
                <Link
                  key={it.key}
                  href={it.path}
                  data-testid={`link-nav-${it.key}`}
                  className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl text-[14px] font-semibold transition-colors ${on ? "bg-cnd-cream text-cnd-olive" : "text-cnd-cream/75 hover:text-cnd-cream hover:bg-white/[0.07]"}`}
                >
                  <Icon className="w-[18px] h-[18px]" strokeWidth={on ? 2.4 : 2} />
                  {it.label}
                  {on && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-primary" />}
                </Link>
              );
            })}
          </nav>
        )}
        <div className="mt-auto space-y-3 relative">
          <Link href={CUSTOMER_SITE_URL} data-testid="link-customer-site" className="flex items-center gap-2 px-3 py-2 text-[13px] font-semibold text-cnd-cream/70 hover:text-cnd-cream">
            <ArrowLeft className="w-4 h-4" /> Back to customer site
          </Link>
          <UserFooter />
        </div>
      </aside>

      <div className="min-w-0 flex flex-col">
        <header className="lg:hidden sticky top-0 z-40 bg-background/90 backdrop-blur-md border-b border-border h-16 px-4 flex items-center justify-between">
          <Brand />
          <div className="flex items-center gap-1.5">
            <NotificationBell />
          </div>
        </header>
        <div className="sticky top-16 lg:top-0 z-30 bg-cnd-cream/90 backdrop-blur-md border-b border-cnd-line px-3 sm:px-6 lg:px-10 py-2">
          <CustomerTabsStrip />
        </div>
        <main className="flex-1 w-full max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-10 pb-28 lg:pb-12" key={location}>
          {showNav && ["menu", "orders", "earnings", "cashout"].includes(active) && (
            <p className="mb-5 rounded-xl border border-border bg-secondary/50 px-4 py-3 text-xs text-muted-foreground" data-testid="currency-reference-note">
              Amounts are shown in INR. ≈ marks a converted estimate for a historical price, using the fixed reference rate of {CHEF_USD_INR_REFERENCE.rate} (
              <a href={CHEF_USD_INR_REFERENCE.source} target="_blank" rel="noopener noreferrer" className="underline">Frankfurter reference, {CHEF_USD_INR_REFERENCE.date}</a>).
              {" "}This is a fixed reference, not a live rate. Original records are unchanged; estimates are not added to INR revenue or cashout balances.
            </p>
          )}
          <div className="animate-in fade-in slide-in-from-bottom-1 duration-300">{children}</div>
        </main>
      </div>

      {showNav && (
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 flex justify-around px-2 pt-2 pb-[max(env(safe-area-inset-bottom),12px)] bg-card border-t border-border">
          {NAV.filter((n) => MOBILE_KEYS.includes(n.key)).map((it) => {
            const on = it.key === active;
            const Icon = it.icon;
            return (
              <Link key={it.key} href={it.path} data-testid={`link-tab-${it.key}`} className={`flex flex-col items-center gap-1 flex-1 ${on ? "text-primary" : "text-muted-foreground"}`}>
                <Icon className="w-[22px] h-[22px]" strokeWidth={on ? 2.6 : 2} />
                <span className="text-[10px] font-semibold">{it.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}

export function PageHeader({ eyebrow, title, sub, right }: { eyebrow?: string; title: string; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex flex-col md:flex-row md:items-end gap-4 mb-8">
      <div className="min-w-0">
        {eyebrow && <p className="text-[11px] uppercase tracking-[0.22em] font-bold text-primary mb-2">{eyebrow}</p>}
        <h1 className="font-serif text-[34px] md:text-[44px] leading-[1.02] font-semibold text-cnd-olive tracking-tight" data-testid="text-page-title">{title}</h1>
        {sub && <p className="text-[15px] text-muted-foreground mt-2 max-w-2xl">{sub}</p>}
      </div>
      <div className="md:ml-auto flex items-center gap-2">
        {right}
        <div className="hidden lg:block"><NotificationBell /></div>
      </div>
    </div>
  );
}

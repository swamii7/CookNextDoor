import "./theme.css";
import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from "react";
import {
  Home,
  Users,
  CalendarClock,
  Gift,
  User,
  Star,
  BadgeCheck,
  ChefHat,
  ClipboardList,
  Wallet,
  LayoutDashboard,
  UtensilsCrossed,
  Wifi,
  BatteryFull,
  SignalHigh,
} from "lucide-react";

export const CND = {
  red: "#B23A2E",
  redDeep: "#8F2E24",
  cream: "#FAF3E7",
  creamDeep: "#F3E8D3",
  blue: "#2F5A78",
  gold: "#D69A2D",
  ink: "#2A2420",
  inkSoft: "#7C7065",
  sage: "#6F8C5A",
  surface: "#FFFFFF",
  line: "#EADCC6",
};

export const IMG = {
  butterChicken: "/__mockup/images/meal-butter-chicken.png",
  tacos: "/__mockup/images/meal-tacos.png",
  lasagna: "/__mockup/images/meal-lasagna.png",
  dumplings: "/__mockup/images/meal-dumplings.png",
  buddhaBowl: "/__mockup/images/meal-buddha-bowl.png",
  biryani: "/__mockup/images/meal-biryani.png",
  chefMaria: "/__mockup/images/chef-maria.png",
  chefRaj: "/__mockup/images/chef-raj.png",
  chefMei: "/__mockup/images/chef-mei.png",
  chefNia: "/__mockup/images/chef-nia.png",
  kitchen: "/__mockup/images/kitchen.png",
  map: "/__mockup/images/map.png",
};

/* iOS-style status bar for realism */
export function StatusBar({ dark = false }: { dark?: boolean }) {
  const c = dark ? "#FFFFFF" : CND.ink;
  return (
    <div
      className="flex items-center justify-between px-6 pt-3 pb-1 shrink-0"
      style={{ color: c }}
    >
      <span className="text-[13px] font-semibold tracking-tight">9:41</span>
      <div className="flex items-center gap-1.5">
        <SignalHigh className="w-4 h-4" strokeWidth={2.4} />
        <Wifi className="w-4 h-4" strokeWidth={2.4} />
        <BatteryFull className="w-5 h-5" strokeWidth={2} />
      </div>
    </div>
  );
}

export function Logo({
  size = "md",
  onDark = false,
}: {
  size?: "sm" | "md" | "lg";
  onDark?: boolean;
}) {
  const box = size === "lg" ? "w-11 h-11" : size === "sm" ? "w-8 h-8" : "w-9 h-9";
  const icon = size === "lg" ? "w-6 h-6" : size === "sm" ? "w-4 h-4" : "w-5 h-5";
  const text =
    size === "lg" ? "text-[26px]" : size === "sm" ? "text-[17px]" : "text-[20px]";
  return (
    <div className="flex items-center gap-2.5">
      <div
        className={`${box} rounded-[13px] grid place-items-center shrink-0`}
        style={{ backgroundColor: CND.red, boxShadow: "0 4px 12px rgba(178,58,46,0.28)" }}
      >
        <ChefHat className={`${icon} text-white`} strokeWidth={2.2} />
      </div>
      <span
        className={`cnd-display ${text} font-semibold leading-none tracking-tight`}
        style={{ color: onDark ? "#FFF" : CND.ink }}
      >
        Cook<span style={{ color: CND.red }}>NextDoor</span>
      </span>
    </div>
  );
}

export function VerifiedBadge({ label = "Verified" }: { label?: string }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
      style={{ backgroundColor: "rgba(47,90,120,0.10)", color: CND.blue }}
    >
      <BadgeCheck className="w-3.5 h-3.5" strokeWidth={2.4} />
      {label}
    </span>
  );
}

export function StarRating({
  value,
  count,
  size = 14,
}: {
  value: number;
  count?: number;
  size?: number;
}) {
  return (
    <span className="inline-flex items-center gap-1">
      <Star
        className="fill-current"
        style={{ width: size, height: size, color: CND.gold }}
      />
      <span className="font-semibold" style={{ color: CND.ink, fontSize: size }}>
        {value.toFixed(1)}
      </span>
      {count != null && (
        <span style={{ color: CND.inkSoft, fontSize: size - 2 }}>({count})</span>
      )}
    </span>
  );
}

type ChipTone = "sage" | "gold" | "blue" | "red" | "neutral";
export function Chip({
  children,
  tone = "neutral",
  size = "md",
  className = "",
  style,
}: {
  children: ReactNode;
  tone?: ChipTone;
  size?: "sm" | "md";
  className?: string;
  style?: CSSProperties;
}) {
  const map: Record<ChipTone, { bg: string; fg: string }> = {
    sage: { bg: "rgba(111,140,90,0.14)", fg: CND.sage },
    gold: { bg: "rgba(214,154,45,0.16)", fg: "#9A6E15" },
    blue: { bg: "rgba(47,90,120,0.12)", fg: CND.blue },
    red: { bg: "rgba(178,58,46,0.12)", fg: CND.red },
    neutral: { bg: "rgba(42,36,32,0.06)", fg: CND.inkSoft },
  };
  const t = map[tone];
  const sizeCls = size === "sm" ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-semibold whitespace-nowrap ${sizeCls} ${className}`}
      style={{ backgroundColor: t.bg, color: t.fg, ...style }}
    >
      {children}
    </span>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  full?: boolean;
  onDark?: boolean;
};

export function PrimaryButton({
  children,
  full = true,
  onDark = false,
  className = "",
  style,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      className={`${full ? "w-full" : ""} rounded-2xl px-5 py-3.5 text-[15px] font-bold text-white active:scale-[0.99] transition ${className}`}
      style={{
        backgroundColor: onDark ? "#FFFFFF" : CND.red,
        color: onDark ? CND.red : "#FFFFFF",
        boxShadow: "0 8px 20px rgba(178,58,46,0.26)",
        ...style,
      }}
    >
      {children}
    </button>
  );
}

export function GhostButton({
  children,
  full = true,
  className = "",
  style,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      className={`${full ? "w-full" : ""} rounded-2xl px-5 py-3.5 text-[15px] font-bold transition active:scale-[0.99] ${className}`}
      style={{ backgroundColor: CND.surface, color: CND.ink, border: `1.5px solid ${CND.line}`, ...style }}
    >
      {children}
    </button>
  );
}

/* Full mobile app screen wrapper: status bar + scrollable content + optional bottom nav */
export function AppScreen({
  children,
  nav,
  bg = CND.cream,
  darkStatus = false,
  padded = false,
}: {
  children: ReactNode;
  nav?: ReactNode;
  bg?: string;
  darkStatus?: boolean;
  padded?: boolean;
}) {
  return (
    <div
      className="cnd-app w-full h-screen flex flex-col overflow-hidden"
      style={{ backgroundColor: bg }}
    >
      <StatusBar dark={darkStatus} />
      <div className={`cnd-scroll flex-1 overflow-y-auto ${padded ? "px-5" : ""}`}>
        {children}
      </div>
      {nav}
    </div>
  );
}

type CustomerTab = "home" | "community" | "orders" | "rewards" | "account";
export function BottomNav({ active = "home" }: { active?: CustomerTab }) {
  const items: { key: CustomerTab; label: string; icon: typeof Home }[] = [
    { key: "home", label: "Discover", icon: Home },
    { key: "community", label: "Community", icon: Users },
    { key: "orders", label: "Orders", icon: CalendarClock },
    { key: "rewards", label: "Rewards", icon: Gift },
    { key: "account", label: "Account", icon: User },
  ];
  return <NavBar items={items} active={active} />;
}

type ChefTab = "dashboard" | "menu" | "orders" | "earnings" | "profile";
export function ChefBottomNav({ active = "dashboard" }: { active?: ChefTab }) {
  const items: { key: ChefTab; label: string; icon: typeof Home }[] = [
    { key: "dashboard", label: "Home", icon: LayoutDashboard },
    { key: "menu", label: "Menu", icon: UtensilsCrossed },
    { key: "orders", label: "Orders", icon: ClipboardList },
    { key: "earnings", label: "Earnings", icon: Wallet },
    { key: "profile", label: "Profile", icon: ChefHat },
  ];
  return <NavBar items={items} active={active} />;
}

function NavBar({
  items,
  active,
}: {
  items: { key: string; label: string; icon: typeof Home }[];
  active: string;
}) {
  return (
    <div
      className="shrink-0 flex items-stretch justify-around px-2 pt-2 pb-6"
      style={{
        backgroundColor: CND.surface,
        borderTop: `1px solid ${CND.line}`,
        boxShadow: "0 -6px 20px rgba(42,36,32,0.05)",
      }}
    >
      {items.map((it) => {
        const on = it.key === active;
        const Icon = it.icon;
        return (
          <div key={it.key} className="flex flex-col items-center gap-1 flex-1">
            <Icon
              className="w-[22px] h-[22px]"
              strokeWidth={on ? 2.6 : 2}
              style={{ color: on ? CND.red : CND.inkSoft }}
            />
            <span
              className="text-[10px] font-semibold"
              style={{ color: on ? CND.red : CND.inkSoft }}
            >
              {it.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/* Simple back/title top bar */
export function TopBar({
  title,
  right,
  onDark = false,
}: {
  title?: string;
  right?: ReactNode;
  onDark?: boolean;
}) {
  return (
    <div className="flex items-center justify-between px-5 py-3">
      <div
        className="w-9 h-9 rounded-full grid place-items-center"
        style={{
          backgroundColor: onDark ? "rgba(255,255,255,0.16)" : CND.surface,
          border: onDark ? "none" : `1px solid ${CND.line}`,
        }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <path
            d="M15 18l-6-6 6-6"
            stroke={onDark ? "#FFF" : CND.ink}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {title && (
        <span
          className="cnd-display text-[18px] font-semibold"
          style={{ color: onDark ? "#FFF" : CND.ink }}
        >
          {title}
        </span>
      )}
      <div className="w-9 h-9 flex items-center justify-end">{right}</div>
    </div>
  );
}

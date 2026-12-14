import { getImageUrl } from "@/lib/image-helper";
import { ReactNode } from "react";
import { BadgeCheck, Star, ChefHat } from "lucide-react";

export function Logo({ size = "md", onDark = false }: { size?: "sm" | "md" | "lg"; onDark?: boolean }) {
  const box = size === "lg" ? "w-11 h-11" : size === "sm" ? "w-8 h-8" : "w-9 h-9";
  const icon = size === "lg" ? "w-6 h-6" : size === "sm" ? "w-4 h-4" : "w-5 h-5";
  const text = size === "lg" ? "text-[26px]" : size === "sm" ? "text-[17px]" : "text-[20px]";
  return (
    <div className="flex items-center gap-2.5">
      <div className={`${box} rounded-[13px] grid place-items-center shrink-0 bg-primary shadow-[0_4px_12px_rgba(178,58,46,0.28)]`}>
        <ChefHat className={`${icon} text-primary-foreground`} strokeWidth={2.2} />
      </div>
      <span className={`font-serif ${text} font-semibold leading-none tracking-tight ${onDark ? "text-primary-foreground" : "text-foreground"}`}>
        Cook<span className="text-primary">NextDoor</span>
      </span>
    </div>
  );
}

export function VerifiedBadge({ label = "Verified" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold bg-[var(--color-cnd-blue)]/10 text-[var(--color-cnd-blue)]">
      <BadgeCheck className="w-3.5 h-3.5" strokeWidth={2.4} />
      {label}
    </span>
  );
}

export function StarRating({ value, count, size = 14, subject = "kitchen" }: { value: number; count?: number; size?: number; subject?: "kitchen" | "dish" }) {
  if (count != null ? count <= 0 : value <= 0) {
    return <span className="text-muted-foreground" style={{ fontSize: size }}>Be the first to rate this {subject}</span>;
  }
  return (
    <span className="inline-flex items-center gap-1">
      <Star className="fill-current" style={{ width: size, height: size, color: "var(--color-cnd-gold)" }} />
      <span className="font-semibold" style={{ color: "var(--color-foreground)", fontSize: size }}>
        {value.toFixed(1)}
      </span>
      {count != null && (
        <span className="text-muted-foreground" style={{ fontSize: size - 2 }}>({count})</span>
      )}
    </span>
  );
}

export function PrimaryButton({ children, full = true, className = "", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { full?: boolean }) {
  return (
    <button
      {...rest}
      className={`${full ? "w-full" : ""} rounded-2xl px-5 py-3.5 text-[15px] font-bold text-primary-foreground active:scale-[0.99] transition bg-primary shadow-[0_8px_20px_rgba(178,58,46,0.26)] disabled:opacity-50 disabled:pointer-events-none ${className}`}
    >
      {children}
    </button>
  );
}

export function GhostButton({ children, full = true, className = "", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { full?: boolean }) {
  return (
    <button
      {...rest}
      className={`${full ? "w-full" : ""} rounded-2xl px-5 py-3.5 text-[15px] font-bold transition active:scale-[0.99] bg-card text-foreground border-[1.5px] border-border hover:bg-muted ${className}`}
    >
      {children}
    </button>
  );
}

/** Chef avatar: real photo if provided, otherwise initials (never a stock face). */
export function ChefAvatar({ src, name, className = "w-10 h-10", textClass = "text-xs" }: { src?: string | null; name: string; className?: string; textClass?: string }) {
  const url = getImageUrl(src);
  if (url) return <img src={url} alt={name} className={`${className} rounded-full object-cover shrink-0`} />;
  const initials = name.replace(/^Demo\s+/i, "").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("") || "C";
  return <span role="img" aria-label={name} className={`${className} ${textClass} rounded-full shrink-0 grid place-items-center bg-cnd-pistachio text-cnd-olive font-bold`}>{initials}</span>;
}

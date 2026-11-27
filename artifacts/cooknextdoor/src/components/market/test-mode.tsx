import { FlaskConical } from "lucide-react";

export function TestBadge({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border border-dashed border-primary/60 bg-primary/5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-primary ${className}`} data-testid="badge-test-order">
      <FlaskConical className="w-3 h-3" aria-hidden="true" /> Test order
    </span>
  );
}

export function TestModeBanner({ title = "Test mode", body }: { title?: string; body?: string }) {
  return (
    <div role="note" className="relative overflow-hidden rounded-2xl border-2 border-dashed border-primary/50 bg-[repeating-linear-gradient(135deg,hsl(var(--primary)/0.05)_0_12px,transparent_12px_24px)] p-4 flex gap-3" data-testid="banner-test-mode">
      <span className="w-9 h-9 shrink-0 rounded-full bg-primary text-primary-foreground grid place-items-center"><FlaskConical className="w-4 h-4" /></span>
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary">{title}</p>
        <p className="text-sm text-cnd-ink/85 leading-relaxed">
          {body ?? "This is a practice order. No money is collected, no real stock is used, no courier is booked and nothing is paid to the cook. Pickup times are estimates, not guarantees."}
        </p>
      </div>
    </div>
  );
}

import { ReactNode } from "react";
import { AlertTriangle, RotateCw } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export function PageSkeleton({ cards = 4 }: { cards?: number }) {
  return (
    <div className="space-y-6" data-testid="state-loading">
      <Skeleton className="h-10 w-72 bg-secondary" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: cards }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-2xl bg-secondary" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-2xl bg-secondary" />
    </div>
  );
}

export function ErrorState({ title = "We couldn't load this", body = "Check your connection and try again.", onRetry }: { title?: string; body?: string; onRetry?: () => void }) {
  return (
    <div className="rounded-2xl border border-destructive/25 bg-destructive/5 p-8 flex flex-col items-center text-center gap-3" data-testid="state-error">
      <AlertTriangle className="w-7 h-7 text-destructive" />
      <h3 className="font-serif text-xl font-semibold">{title}</h3>
      <p className="text-sm text-muted-foreground max-w-sm">{body}</p>
      {onRetry && (
        <button onClick={onRetry} data-testid="button-retry" className="mt-1 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-foreground text-background text-sm font-semibold hover:opacity-90">
          <RotateCw className="w-4 h-4" /> Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon, title, body, action }: { icon: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-card/60 px-8 py-14 flex flex-col items-center text-center gap-3" data-testid="state-empty">
      <div className="w-14 h-14 rounded-full bg-secondary text-cnd-olive grid place-items-center">{icon}</div>
      <h3 className="font-serif text-xl font-semibold text-cnd-olive">{title}</h3>
      {body && <p className="text-sm text-muted-foreground max-w-sm leading-relaxed">{body}</p>}
      {action}
    </div>
  );
}

export function StatCard({ label, value, hint, tone = "plain", testId }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "plain" | "clay" | "olive"; testId?: string }) {
  const tones = {
    plain: "bg-card border-border",
    clay: "bg-primary text-primary-foreground border-primary",
    olive: "bg-cnd-olive text-cnd-cream border-cnd-olive",
  } as const;
  const sub = tone === "plain" ? "text-muted-foreground" : "opacity-80";
  return (
    <div className={`rounded-2xl border p-5 ${tones[tone]}`} data-testid={testId}>
      <p className={`text-[11px] uppercase tracking-[0.16em] font-bold ${sub}`}>{label}</p>
      <div className="font-serif text-[34px] leading-none font-semibold mt-3 tabular-nums">{value}</div>
      {hint && <p className={`text-xs mt-2 ${sub}`}>{hint}</p>}
    </div>
  );
}

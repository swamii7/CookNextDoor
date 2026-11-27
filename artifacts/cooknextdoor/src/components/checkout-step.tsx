import type { ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";

type Props = {
  id: string;
  index: number;
  title: string;
  icon: ReactNode;
  open: boolean;
  done: boolean;
  error?: boolean;
  summary?: ReactNode;
  onToggle: () => void;
  children: ReactNode;
};

/** Numbered accordion step. Body stays mounted (hidden) so entered values persist. */
export function CheckoutStep({ id, index, title, icon, open, done, error, summary, onToggle, children }: Props) {
  const bodyId = `${id}-body`;
  const headId = `${id}-head`;
  return (
    <section id={id} className={`bg-card rounded-2xl border transition-colors scroll-mt-28 ${error ? "border-destructive" : open ? "border-primary/60" : "border-border"}`} data-testid={`step-${id}`}>
      <h2 className="m-0">
        <button id={headId} type="button" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}
          className="w-full flex items-center gap-3 p-4 sm:p-5 text-left rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          data-testid={`button-step-${id}`}>
          <span aria-hidden className={`shrink-0 w-8 h-8 rounded-full grid place-items-center text-sm font-bold ${error ? "bg-destructive text-destructive-foreground" : done && !open ? "bg-cnd-olive text-white" : open ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
            {done && !open && !error ? <Check className="w-4 h-4" /> : index}
          </span>
          <span className="flex-1 min-w-0">
            <span className="font-serif text-lg sm:text-xl font-bold flex items-center gap-2">{icon}<span>{title}</span></span>
            {!open && summary && <span className={`block text-xs mt-0.5 truncate ${error ? "text-destructive font-semibold" : "text-muted-foreground"}`}>{summary}</span>}
          </span>
          <ChevronDown aria-hidden className={`w-5 h-5 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </h2>
      <div id={bodyId} role="region" aria-labelledby={headId} hidden={!open} className="px-4 pb-4 sm:px-5 sm:pb-5">
        {children}
      </div>
    </section>
  );
}

export function StepNav({ onBack, onNext, nextLabel = "Continue", id }: { onBack?: () => void; onNext?: () => void; nextLabel?: string; id: string }) {
  return (
    <div className="flex items-center justify-between gap-3 mt-5 pt-4 border-t border-border">
      {onBack ? <button type="button" onClick={onBack} className="px-4 py-2.5 rounded-xl text-sm font-bold border border-border hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" data-testid={`button-back-${id}`}>Back</button> : <span />}
      {onNext && <button type="button" onClick={onNext} className="px-5 py-2.5 rounded-xl text-sm font-bold bg-primary text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2" data-testid={`button-continue-${id}`}>{nextLabel}</button>}
    </div>
  );
}

import { Check, XCircle } from "lucide-react";
import { formatIST } from "@/lib/market";
import type { TrackerStep, TrackerTerminal } from "@/lib/order-tracker";

/**
 * Vertical step tracker (Placed → Accepted → Preparing → Ready for pickup → Picked up).
 * Times come only from recorded status history; `currentInfo` is a short line of real order details
 * shown under the step in progress.
 */
export function OrderStepTracker({ steps, terminal, currentInfo }: { steps: TrackerStep[]; terminal: TrackerTerminal | null; currentInfo?: React.ReactNode }) {
  const rows = [...steps.map(s => ({ ...s, kind: s.state })), ...(terminal ? [{ key: terminal.status, label: terminal.label, at: terminal.at, note: terminal.note, kind: "stopped" as const }] : [])];
  return (
    <ol aria-label="Order progress" className="min-w-0" data-testid="order-step-tracker">
      {rows.map((r, i) => {
        const lastRow = i === rows.length - 1;
        const nextDone = !lastRow && (rows[i + 1].kind === "done" || rows[i + 1].kind === "current" || rows[i + 1].kind === "stopped");
        return (
          <li key={r.key} className="relative flex gap-3 min-w-0" data-testid={`tracker-step-${r.key}`} data-state={r.kind}
            aria-current={r.kind === "current" ? "step" : undefined}>
            <div className="flex flex-col items-center">
              <span aria-hidden="true" className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${
                r.kind === "done" ? "border-primary bg-primary text-primary-foreground"
                : r.kind === "current" ? "border-primary bg-card"
                : r.kind === "stopped" ? "border-destructive bg-destructive text-white"
                : "border-border bg-card"}`}>
                {r.kind === "done" ? <Check className="h-4 w-4" strokeWidth={3} />
                  : r.kind === "current" ? <span className="h-2.5 w-2.5 rounded-full bg-primary animate-pulse" />
                  : r.kind === "stopped" ? <XCircle className="h-4 w-4" /> : null}
              </span>
              {!lastRow && <span aria-hidden="true" className={`w-0.5 flex-1 min-h-6 ${nextDone ? "bg-primary" : "bg-border"}`} />}
            </div>
            <div className={`min-w-0 flex-1 ${lastRow ? "" : "pb-5"}`}>
              <p className={`text-sm leading-7 ${r.kind === "upcoming" ? "font-medium text-muted-foreground" : r.kind === "stopped" ? "font-bold text-destructive" : "font-bold"}`}>
                {r.label}
                <span className="sr-only">{r.kind === "done" ? " (done)" : r.kind === "current" ? " (in progress)" : r.kind === "upcoming" ? " (not yet)" : ""}</span>
              </p>
              {r.at && <time dateTime={r.at} className="block text-xs text-muted-foreground" data-testid={`tracker-time-${r.key}`}>{formatIST(r.at)} IST</time>}
              {r.kind === "current" && currentInfo && <div className="mt-1.5 rounded-lg bg-primary/5 px-3 py-2 text-xs leading-5 text-foreground [overflow-wrap:anywhere]" data-testid="tracker-current-info">{currentInfo}</div>}
              {r.note && <p className="mt-1 text-xs leading-5 text-muted-foreground whitespace-pre-wrap [overflow-wrap:anywhere]">{r.note}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

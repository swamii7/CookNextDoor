import type { TestOrder } from "@workspace/api-client-react";
import { STATUS_FLOW, STATUS_LABEL, STATUS_TONE, formatIST } from "@/lib/market";

export function StatusPill({ status, label }: { status: string; label?: string }) {
  return <span className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${STATUS_TONE[status] ?? "bg-secondary"}`} data-testid="status-test-order">{label ?? STATUS_LABEL[status] ?? status}</span>;
}

export function customerStatusLabel(status: string) {
  if (status === "new") return "Order Placed";
  if (["accepted", "cooking"].includes(status)) return "Preparing";
  if (status === "ready") return "Ready for pickup";
  if (status === "completed") return "Completed";
  return STATUS_LABEL[status] ?? status;
}

/** Persistent, manually-updated status history. No simulated tracking. */
export function StatusTimeline({ order, simplified = false }: { order: TestOrder; simplified?: boolean }) {
  const stopped = order.status === "cancelled" || order.status === "declined";
  const reached = (s: string) => order.events.some((e) => e.status === s);
  if (simplified) {
    const stages = [
      { status: "new", label: "Order Placed", done: true },
      { status: "accepted", label: "Preparing", done: reached("accepted") || ["accepted", "cooking", "ready", "completed"].includes(order.status) },
      ...(order.status === "completed" ? [{ status: "completed", label: "Completed", done: true }] : []),
    ];
    const terminal = order.events.find(e => e.status === order.status);
    return (
      <div>
        {["accepted", "cooking"].includes(order.status) && <p role="status" className="mb-4 rounded-xl bg-primary/5 p-3 text-sm font-semibold" data-testid="text-preparing-message">Your order is getting prepared.</p>}
        {stopped && <div role="status" className="mb-4 rounded-xl bg-destructive/5 p-3 text-sm">
          <p className="font-bold">{STATUS_LABEL[order.status]}</p>
          {terminal?.note && <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{terminal.note}</p>}
        </div>}
        <ol aria-label="Order progress" className="space-y-4" data-testid="list-timeline">
          {stages.map(stage => {
            const at = order.events.find(e => e.status === stage.status)?.at ?? (stage.status === "new" ? order.placedAt : undefined);
            return <li key={stage.status} className="flex items-start gap-3 min-w-0">
              <span aria-hidden="true" className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${stage.done ? "bg-primary" : "bg-secondary border border-border"}`} />
              <div className="min-w-0">
                <p className={`text-sm font-semibold leading-6 ${stage.done ? "" : "text-muted-foreground"}`}>{stage.label}</p>
                {stage.done && at ? <time dateTime={at} className="block text-xs leading-5 text-muted-foreground">{formatIST(at)} IST</time>
                  : <p className="text-xs leading-5 text-muted-foreground">{stage.done ? "Confirmed by cook" : stopped ? "Not reached" : "Pending"}</p>}
              </div>
            </li>;
          })}
        </ol>
        {!stopped && order.status !== "completed" && <div className="mt-5 rounded-xl bg-primary/5 p-3" data-testid="expected-fulfilment-time">
          <p className="text-sm font-bold">Expected pickup time</p>
          <time dateTime={order.scheduledAt} className="block text-sm mt-1">{formatIST(order.scheduledAt)} IST</time>
          <p className="text-xs text-muted-foreground mt-1">{Date.parse(order.scheduledAt) < Date.now() ? "Your selected pickup window has passed. Contact the kitchen if you need help." : "Based on your selected pickup slot, subject to the cook’s confirmation."}</p>
        </div>}
        <p className="mt-4 text-xs leading-5 text-muted-foreground">Pickup-only test order. Acceptance confirms preparation, not readiness or collection. No courier delivery or live tracking is available.</p>
      </div>
    );
  }
  return (
    <div className="min-w-0">
      {!stopped && (
        <ol className="flex flex-wrap gap-x-3 gap-y-4 mb-6" aria-label="Order progress">
          {STATUS_FLOW.map((s) => {
            const done = reached(s) || s === order.status;
            return (
              <li key={s} className="flex min-w-0 basis-24 flex-1 flex-col gap-2">
                <span className={`h-1.5 rounded-full ${done ? "bg-primary" : "bg-secondary"}`} />
                <span className={`text-xs leading-relaxed break-words whitespace-normal font-bold ${done ? "text-cnd-ink" : "text-muted-foreground"}`}>{STATUS_LABEL[s]}</span>
              </li>
            );
          })}
        </ol>
      )}
      <ul className="relative border-l-2 border-dashed border-border ml-1.5 space-y-5" data-testid="list-timeline">
        {[...order.events].reverse().map((e, i) => (
          <li key={`${e.at}-${i}`} className="pl-5 relative min-w-0">
            <span className={`absolute -left-[7px] top-1 w-3 h-3 rounded-full ring-4 ring-background ${i === 0 ? "bg-primary" : "bg-cnd-olive/40"}`} />
            <p className="text-sm leading-6 font-semibold break-words">{STATUS_LABEL[e.status] ?? e.status}</p>
            <time dateTime={e.at} className="block mt-1 text-xs leading-5 text-muted-foreground whitespace-normal break-words">{formatIST(e.at)} IST</time>
            {e.note && <p className="text-sm leading-6 mt-2 text-cnd-ink/80 whitespace-pre-wrap [overflow-wrap:anywhere]">{e.note}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

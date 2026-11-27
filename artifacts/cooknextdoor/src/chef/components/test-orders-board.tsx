import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useChangeTestOrder, getGetTestAnalyticsQueryKey, getListKitchenSlotsQueryKey, type TestOrder, type TestOrderChangeStatus } from "@workspace/api-client-react";
import { ChevronDown, Loader2, Phone, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useMyTestOrders } from "@/hooks/use-test-orders";
import { PageNavigation } from "@/hooks/use-cursor-page";
import { StatusPill, StatusTimeline } from "@/components/market/status-timeline";
import { TestBadge, TestModeBanner } from "@/components/market/test-mode";
import { AUTH, STATUS_LABEL, errorText, formatIST, inr } from "@/lib/market";
import { useToast } from "@/hooks/use-toast";

const TABS = [
  { key: "new", label: "New" },
  { key: "accepted", label: "Accepted" },
  { key: "cooking", label: "Preparing" },
  { key: "ready", label: "Ready" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
] as const;

const NEXT: Record<string, TestOrderChangeStatus | undefined> = { new: "accepted", accepted: "cooking", cooking: "ready", ready: "completed" };
const NEXT_LABEL: Record<string, string> = { new: "Accept", accepted: "Start preparing", cooking: "Mark ready", ready: "Mark collected" };

export function TestOrdersBoard() {
  const [tab, setTab] = useState<string>("new");
  const orders = useMyTestOrders("chef", 30_000, tab);
  const [q, setQ] = useState("");
  const all = orders.data ?? [];
  const list = useMemo(() => all
    .filter((o) => (tab === "cancelled" ? o.status === "cancelled" || o.status === "declined" : o.status === tab))
    .filter((o) => !q || `${o.id} ${o.customerName} ${o.phone} ${o.items.map((i) => i.name).join(" ")}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)), [all, tab, q]);

  return (
    <section className="mb-12" aria-labelledby="h-test-board">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <h2 id="h-test-board" className="font-serif text-2xl font-semibold text-cnd-olive flex items-center gap-2">Test orders <TestBadge /></h2>
        <div className="relative"><Search className="w-4 h-4 absolute left-2.5 top-2.5 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by #, customer, dish" className="pl-8 bg-card w-64" data-testid="input-search-chef-test-orders" /></div>
      </div>
      <div className="mb-4"><TestModeBanner body="Practice orders from neighbours. No payment is collected, no stock is deducted and no courier is booked. Update statuses by hand; customers see each change." /></div>
      <div className="flex gap-1 overflow-x-auto pb-1 mb-4" role="tablist">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={`shrink-0 px-3.5 py-2 rounded-full text-sm font-semibold ${tab === t.key ? "bg-cnd-olive text-cnd-cream" : "bg-secondary/60 text-cnd-ink-soft"}`} data-testid={`tab-chef-${t.key}`}>
            {t.label}
          </button>
        ))}
      </div>
      {orders.isLoading ? <div className="grid md:grid-cols-2 gap-4">{[0, 1].map((i) => <div key={i} className="h-44 rounded-2xl bg-secondary animate-pulse" />)}</div>
        : orders.isError ? <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-sm">Couldn't load test orders. <button className="underline font-semibold" onClick={() => void orders.refetch()}>Retry</button></div>
        : list.length === 0 ? <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground" data-testid="empty-chef-test-orders">{q ? "No orders match that search." : `No ${TABS.find((t) => t.key === tab)?.label.toLowerCase()} test orders.`}</div>
        : <div className="grid md:grid-cols-2 gap-4">{list.map((o) => <TestOrderCard key={o.id} order={o} listKey={orders.key} />)}</div>}
      <p className="text-xs text-muted-foreground">Search applies to this page.</p>
      <PageNavigation paging={orders.paging} nextCursor={orders.nextCursor} busy={orders.isFetching}/>
    </section>
  );
}

function TestOrderCard({ order: o, listKey }: { order: TestOrder; listKey: readonly unknown[] }) {
  const change = useChangeTestOrder({ request: AUTH });
  const qc = useQueryClient();
  const { toast } = useToast();
  const [prep, setPrep] = useState(String(o.prepMinutes));
  const [mode, setMode] = useState<"declined" | "cancelled" | null>(null);
  const [reason, setReason] = useState("");
  const [open, setOpen] = useState(false);

  const send = (status: TestOrderChangeStatus, why: string, msg: string) => {
    const p = Math.max(1, Math.min(1440, Number(prep) || o.prepMinutes));
    change.mutate({ id: o.id, data: { status, reason: why, prepMinutes: p } }, {
      onSuccess: () => {
        void qc.invalidateQueries({ queryKey: listKey });
        void qc.invalidateQueries({ queryKey: getGetTestAnalyticsQueryKey() });
        void qc.invalidateQueries({ queryKey: getListKitchenSlotsQueryKey(o.chefId) });
        setMode(null); setReason(""); toast({ title: msg });
      },
      onError: (e) => toast({ title: "Update failed", description: errorText(e), variant: "destructive" }),
    });
  };
  const next = NEXT[o.status];
  const canDecline = o.status === "new";
  const canCancel = ["new", "accepted", "cooking"].includes(o.status);
  const active = !!next;

  return (
    <article className="bg-card border-2 border-dashed border-primary/25 rounded-2xl p-4" data-testid={`card-chef-test-order-${o.id}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold">{o.customerName} <span className="text-xs text-muted-foreground">#{o.id}</span></p>
          <p className="text-xs text-muted-foreground">Pickup {formatIST(o.scheduledAt)} IST</p>
          {o.phone && <a href={`tel:${o.phone}`} className="text-xs text-cnd-olive font-semibold inline-flex items-center gap-1 mt-0.5"><Phone className="w-3 h-3" />{o.phone}</a>}
        </div>
        <div className="text-right"><StatusPill status={o.status} /><p className="font-serif text-lg font-semibold text-primary mt-1 tabular-nums">{inr(o.subtotal)}</p><p className="text-[10px] text-muted-foreground">food value · test</p></div>
      </div>
      <ul className="mt-3 text-sm space-y-0.5">{o.items.map((i) => <li key={i.dishId}><span className="font-bold">{i.quantity}×</span> {i.name}</li>)}</ul>
      {o.paymentPreference && <p className="mt-2 text-xs text-muted-foreground">Payment preference: {o.paymentPreference === "cash" ? "Cash at Pickup" : "UPI"} · Test only, do not collect payment</p>}
      {o.instructions && <p className="mt-2 text-sm rounded-lg bg-cnd-gold/15 px-2.5 py-1.5"><span className="font-semibold">Instructions:</span> {o.instructions}</p>}

      {active && (
        <div className="mt-3 flex items-end gap-2">
          <label className="text-xs font-semibold">Prep (min)<Input type="number" min={1} max={1440} value={prep} onChange={(e) => setPrep(e.target.value)} className="mt-1 h-8 w-20 bg-background" data-testid={`input-prep-${o.id}`} /></label>
          {Number(prep) !== o.prepMinutes && <button onClick={() => send(o.status as TestOrderChangeStatus, "Preparation estimate updated", "Prep time updated")} disabled={change.isPending} className="h-8 px-3 rounded-lg bg-secondary text-cnd-olive text-xs font-bold" data-testid={`button-update-prep-${o.id}`}>Update estimate</button>}
        </div>
      )}

      {mode ? (
        <div className="mt-3 rounded-xl bg-destructive/5 p-3 space-y-2">
          <Input value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} placeholder={mode === "declined" ? "Reason for declining" : "Reason for cancelling"} className="bg-background" data-testid={`input-reason-${o.id}`} />
          <div className="flex gap-2">
            <button onClick={() => reason.trim().length >= 3 ? send(mode, reason.trim(), mode === "declined" ? "Order declined" : "Order cancelled") : toast({ title: "Add a reason the customer will see", variant: "destructive" })} disabled={change.isPending} className="flex-1 py-2 rounded-lg bg-destructive text-destructive-foreground text-sm font-bold" data-testid={`button-confirm-${mode}-${o.id}`}>Confirm {mode === "declined" ? "decline" : "cancel"}</button>
            <button onClick={() => setMode(null)} className="px-3 py-2 rounded-lg border border-border text-sm">Back</button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {next && <button onClick={() => send(next, "", `Marked ${STATUS_LABEL[next].toLowerCase()}`)} disabled={change.isPending} className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-cnd-olive text-cnd-cream text-sm font-bold disabled:opacity-50" data-testid={`button-advance-${o.id}`}>{change.isPending && <Loader2 className="w-4 h-4 animate-spin" />}{NEXT_LABEL[o.status]}</button>}
          {canDecline && <button onClick={() => setMode("declined")} className="px-3 py-2.5 rounded-xl border border-border text-sm font-semibold text-destructive" data-testid={`button-decline-${o.id}`}>Decline</button>}
          {canCancel && !canDecline && <button onClick={() => setMode("cancelled")} className="px-3 py-2.5 rounded-xl border border-border text-sm font-semibold text-destructive" data-testid={`button-cancel-${o.id}`}>Cancel</button>}
        </div>
      )}
      <button onClick={() => setOpen((v) => !v)} className="mt-3 text-xs font-semibold text-muted-foreground inline-flex items-center gap-1" aria-expanded={open}>Timeline <ChevronDown className={`w-3 h-3 transition-transform ${open ? "rotate-180" : ""}`} /></button>
      {open && <div className="mt-3"><StatusTimeline order={o} /></div>}
    </article>
  );
}

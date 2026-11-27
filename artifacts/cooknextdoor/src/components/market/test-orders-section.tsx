import { useMemo, useState } from "react";
import { Link } from "wouter";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useMyTestOrders } from "@/hooks/use-test-orders";
import { PageNavigation } from "@/hooks/use-cursor-page";
import { StatusPill } from "@/components/market/status-timeline";
import { TestBadge } from "@/components/market/test-mode";
import { formatIST, inr, isOpenOrder, useMarketUser } from "@/lib/market";

export function TestOrdersSection() {
  const { isLoaded, ready } = useMarketUser();
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"active" | "past">("active");
  const orders = useMyTestOrders("customer",30_000,tab);
  const list = useMemo(() => (orders.data ?? [])
    .filter((o) => (tab === "active" ? isOpenOrder(o) : !isOpenOrder(o)))
    .filter((o) => !q || `${o.id} ${o.kitchenName} ${o.chefName} ${o.items.map((i) => i.name).join(" ")}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.placedAt.localeCompare(a.placedAt)), [orders.data, q, tab]);

  return (
    <section aria-labelledby="h-test-orders">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <h2 id="h-test-orders" className="font-serif text-2xl font-bold text-cnd-olive flex items-center gap-2">Test orders <TestBadge /></h2>
          <p className="text-sm text-muted-foreground">Practice orders. Nothing charged, delivered or paid.</p>
        </div>
        <div className="flex gap-2 items-center">
          <div className="relative"><Search className="w-4 h-4 absolute left-2.5 top-2.5 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="pl-8 bg-card w-40" data-testid="input-search-test-orders" /></div>
          <div className="flex p-1 rounded-full bg-secondary/60">
            {(["active", "past"] as const).map((t) => <button key={t} onClick={() => setTab(t)} className={`px-3 py-1 rounded-full text-xs font-bold capitalize ${tab === t ? "bg-card shadow-sm text-cnd-olive" : "text-muted-foreground"}`} data-testid={`tab-test-${t}`}>{t}</button>)}
          </div>
        </div>
      </div>
      {isLoaded && !ready ? <p className="text-sm rounded-2xl border border-dashed border-border p-6 text-center"><Link href="/sign-in" className="text-primary font-bold underline">Sign in</Link> to see your test orders.</p>
        : orders.isLoading ? <div className="grid md:grid-cols-2 gap-4">{[0, 1].map((i) => <div key={i} className="h-32 rounded-2xl bg-muted animate-pulse" />)}</div>
        : orders.isError ? <p className="text-sm rounded-2xl border border-destructive/30 bg-destructive/5 p-5">Couldn't load test orders. <button onClick={() => void orders.refetch()} className="underline font-semibold">Retry</button></p>
        : list.length === 0 ? <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground" data-testid="empty-test-orders">{q ? "No test orders match that search." : tab === "active" ? "No active test orders. Build a tiffin and try a test checkout." : "No finished test orders yet."}</div>
        : (
          <div className="grid md:grid-cols-2 gap-4">
            {list.map((o) => (
              <article key={o.id} className="bg-card p-4 rounded-2xl border-2 border-dashed border-primary/25" data-testid={`card-test-order-${o.id}`}>
              <Link href={`/test-orders/${o.id}`} className="block">
                <div className="flex justify-between items-start gap-2 mb-2">
                  <div>
                    <p className="font-bold">{o.kitchenName || o.chefName}</p>
                    <p className="text-xs text-muted-foreground">#{o.id} · pickup {formatIST(o.scheduledAt)}</p>
                  </div>
                  <StatusPill status={o.status} />
                </div>
                <p className="text-sm text-muted-foreground truncate">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</p>
                <div className="flex justify-between mt-2 text-sm"><TestBadge /><span className="font-bold">{inr(o.total)} <span className="text-xs font-normal text-muted-foreground">not charged</span></span></div>
              </Link>
              {(o.status === "new" || o.status === "accepted") && (
                <Link href={`/test-orders/${o.id}?action=cancel`} className="mt-3 inline-flex min-h-10 items-center rounded-xl border border-destructive/30 px-4 text-sm font-bold text-destructive" data-testid={`button-cancel-order-${o.id}`}>
                  Cancel Order
                </Link>
              )}
              </article>
            ))}
          </div>
        )}
      <p className="text-xs text-muted-foreground">Search applies to this page.</p>
      {ready&&<PageNavigation paging={orders.paging} nextCursor={orders.nextCursor} busy={orders.isFetching}/>}
    </section>
  );
}

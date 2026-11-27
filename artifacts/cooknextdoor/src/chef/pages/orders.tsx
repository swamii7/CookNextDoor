import { currencyOf } from "@/lib/money";
import { useState } from "react";
import {
  useListChefOrders,
  useUpdateOrderStatus,
  getListChefOrdersQueryKey,
  getGetChefSummaryQueryKey,
  getGetChefEarningsQueryKey,
  type Order,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Truck, AlertTriangle, Loader2 } from "lucide-react";
import { ChefGate } from "@/chef/components/chef-gate";
import { PageHeader } from "@/chef/components/layout";
import { PageSkeleton, ErrorState, EmptyState } from "@/chef/components/states";
import { useToast } from "@/hooks/use-toast";
import { money } from "@/chef/lib/api";
import { TestOrdersBoard } from "@/chef/components/test-orders-board";

export default function OrdersPage() {
  return <ChefGate active="orders">{(id) => <Inner chefId={id} />}</ChefGate>;
}

const COLUMNS = [
  { key: "new", label: "New requests", tint: "bg-primary" },
  { key: "cooking", label: "Cooking", tint: "bg-cnd-gold" },
  { key: "ready", label: "Ready", tint: "bg-cnd-olive" },
] as const;

function Inner({ chefId }: { chefId: number }) {
  const { data: orders, isLoading, isError, refetch } = useListChefOrders(chefId, {
    query: { queryKey: getListChefOrdersQueryKey(chefId), refetchInterval: 30_000 },
    request: { credentials: "include" },
  });
  const updateStatus = useUpdateOrderStatus();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [pendingId, setPendingId] = useState<number | null>(null);

  const handleUpdate = (orderId: number, status: string) => {
    setPendingId(orderId);
    updateStatus.mutate(
      { id: orderId, data: { status } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListChefOrdersQueryKey(chefId) });
          queryClient.invalidateQueries({ queryKey: getGetChefSummaryQueryKey(chefId) });
          queryClient.invalidateQueries({ queryKey: getGetChefEarningsQueryKey(chefId) });
        },
        onError: () => toast({ title: "Couldn't update order", description: "Please try again.", variant: "destructive" }),
        onSettled: () => setPendingId(null),
      },
    );
  };

  const historical = isLoading ? <PageSkeleton cards={3} /> : isError ? <ErrorState onRetry={() => refetch()} /> : null;
  if (historical) return <><PageHeader eyebrow="Service" title="Orders" sub="Test orders first; historical records below." /><TestOrdersBoard />{historical}</>;

  const all = orders ?? [];
  const past = all.filter((o) => ["completed", "declined"].includes(o.status));
  const activeCount = all.length - past.length;

  return (
    <>
      <PageHeader eyebrow="Service" title="Orders" sub="Test orders first; historical records below." />
      <TestOrdersBoard />
      <h2 className="font-serif text-2xl font-semibold text-cnd-olive mb-1">Historical records</h2>
      <p className="text-sm text-muted-foreground mb-4">{`${activeCount} active, ${past.length} finished from before test ordering. Amounts as originally recorded.`}</p>

      {all.length === 0 ? (
        <EmptyState icon={<ClipboardList className="w-6 h-6" />} title="No historical orders" body="Earlier real orders would appear here. New activity runs through test orders above." />
      ) : (
        <div className="grid lg:grid-cols-3 gap-5 items-start mb-12">
          {COLUMNS.map((col) => {
            const list = all.filter((o) => o.status === col.key);
            return (
              <section key={col.key} className="bg-secondary/40 rounded-2xl p-3" data-testid={`column-${col.key}`}>
                <header className="flex items-center gap-2 px-2 py-2 mb-1">
                  <span className={`w-2 h-2 rounded-full ${col.tint}`} />
                  <h2 className="font-semibold text-sm">{col.label}</h2>
                  <span className="ml-auto text-xs font-bold text-muted-foreground">{list.length}</span>
                </header>
                <div className="space-y-3">
                  {list.length === 0 && <p className="text-xs text-muted-foreground text-center py-8">Nothing here.</p>}
                  {list.map((o) => (
                    <OrderCard key={o.id} order={o} busy={pendingId === o.id} onUpdate={handleUpdate} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {past.length > 0 && (
        <section>
          <h2 className="font-serif text-2xl font-semibold text-cnd-olive mb-4">Finished</h2>
          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="text-[11px] uppercase tracking-wider text-muted-foreground bg-secondary/40">
                <tr>
                  <th className="text-left font-bold px-5 py-3">Customer</th>
                  <th className="text-left font-bold px-5 py-3 hidden md:table-cell">Items</th>
                  <th className="text-left font-bold px-5 py-3">Date</th>
                  <th className="text-right font-bold px-5 py-3">Total</th>
                  <th className="text-right font-bold px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {past.map((o) => (
                  <tr key={o.id} className="border-t border-border/70" data-testid={`row-past-${o.id}`}>
                    <td className="px-5 py-3 font-semibold">{o.customerName}</td>
                    <td className="px-5 py-3 text-muted-foreground hidden md:table-cell truncate max-w-xs">{o.items.map((i) => `${i.quantity}x ${i.name}`).join(", ")}</td>
                    <td className="px-5 py-3 text-muted-foreground">{new Date(o.placedAt).toLocaleDateString()}</td>
                    <td className="px-5 py-3 text-right tabular-nums">{money(o.total, currencyOf(o))}</td>
                    <td className={`px-5 py-3 text-right text-xs font-bold uppercase ${o.status === "declined" ? "text-destructive" : "text-cnd-olive"}`}>{o.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}

function OrderCard({ order, busy, onUpdate }: { order: Order; busy: boolean; onUpdate: (id: number, status: string) => void }) {
  const primary = "flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-colors disabled:opacity-50";
  return (
    <article className="bg-card border border-border rounded-xl p-4 shadow-[0_1px_0_rgba(42,36,32,0.04)]" data-testid={`card-order-${order.id}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold">{order.customerName}</p>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-bold mt-0.5">{order.fulfillment} · {order.scheduledTime}</p>
        </div>
        <span className="font-serif text-lg font-semibold text-primary tabular-nums">{money(order.total, currencyOf(order))}</span>
      </div>
      <ul className="mt-3 space-y-1 text-sm">
        {order.items.map((it) => (
          <li key={it.id} className="flex gap-2"><span className="font-bold text-muted-foreground w-6">{it.quantity}x</span>{it.name}</li>
        ))}
      </ul>
      {order.allergyNote && (
        <p className="mt-3 flex gap-2 p-2.5 rounded-lg bg-destructive/10 text-destructive text-xs font-semibold"><AlertTriangle className="w-4 h-4 shrink-0" />{order.allergyNote}</p>
      )}
      {order.fulfillment === "delivery" && order.deliveryAddress && (
        <div className="mt-3 p-2.5 rounded-lg bg-secondary/60 text-xs">
          <p className="flex gap-2"><Truck className="w-4 h-4 shrink-0 text-cnd-olive" /><span><b>Deliver to:</b> {order.deliveryAddress}</span></p>
          {order.deliveryTrackingUrl && (
            <a href={order.deliveryTrackingUrl} target="_blank" rel="noopener noreferrer" className="block mt-1 ml-6 font-bold text-primary underline" data-testid={`link-track-${order.id}`}>Track courier</a>
          )}
        </div>
      )}
      <div className="flex gap-2 mt-4">
        {order.status === "new" && (
          <>
            <button disabled={busy} onClick={() => onUpdate(order.id, "declined")} className={`${primary} border border-border text-destructive hover:bg-destructive/5`} data-testid={`button-decline-${order.id}`}>Decline</button>
            <button disabled={busy} onClick={() => onUpdate(order.id, "cooking")} className={`${primary} bg-primary text-primary-foreground hover:bg-cnd-red-deep`} data-testid={`button-accept-${order.id}`}>{busy && <Loader2 className="w-4 h-4 animate-spin" />}Accept</button>
          </>
        )}
        {order.status === "cooking" && (
          <button disabled={busy} onClick={() => onUpdate(order.id, "ready")} className={`${primary} bg-cnd-gold text-cnd-ink hover:brightness-95`} data-testid={`button-ready-${order.id}`}>
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}{order.fulfillment === "delivery" ? "Mark ready, request courier" : "Mark ready for pickup"}
          </button>
        )}
        {order.status === "ready" && order.fulfillment === "pickup" && (
          <button disabled={busy} onClick={() => onUpdate(order.id, "completed")} className={`${primary} bg-cnd-olive text-cnd-cream hover:opacity-90`} data-testid={`button-complete-${order.id}`}>{busy && <Loader2 className="w-4 h-4 animate-spin" />}Complete order</button>
        )}
        {order.status === "ready" && order.fulfillment === "delivery" && (
          <p className="text-xs text-muted-foreground">Delivery completes automatically when the courier confirms arrival.</p>
        )}
      </div>
    </article>
  );
}

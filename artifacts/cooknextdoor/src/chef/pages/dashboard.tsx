import { currencyOf } from "@/lib/money";
import { Link } from "wouter";
import {
  useGetChefSummary,
  getGetChefSummaryQueryKey,
  useListChefOrders,
  getListChefOrdersQueryKey,
} from "@workspace/api-client-react";
import { ArrowRight, MapPin, House, Star, UtensilsCrossed, Banknote, ClipboardList } from "lucide-react";
import { ChefGate } from "@/chef/components/chef-gate";
import { PageHeader } from "@/chef/components/layout";
import { PageSkeleton, ErrorState, StatCard, EmptyState } from "@/chef/components/states";
import { getImageUrl } from "@/chef/lib/image-helper";
import { money } from "@/chef/lib/api";
import { TestAnalytics } from "@/chef/components/test-analytics";

export default function DashboardPage() {
  return <ChefGate active="dashboard">{(id) => <Inner chefId={id} />}</ChefGate>;
}

function Inner({ chefId }: { chefId: number }) {
  const summary = useGetChefSummary(chefId, {
    query: { queryKey: getGetChefSummaryQueryKey(chefId), refetchInterval: 30_000, refetchOnWindowFocus: "always" },
    request: { credentials: "include" },
  });
  const orders = useListChefOrders(chefId, {
    query: { queryKey: getListChefOrdersQueryKey(chefId) },
    request: { credentials: "include" },
  });

  if (summary.isLoading) return <><TestAnalytics compact /><PageSkeleton /></>;
  if (summary.isError || !summary.data) return <><TestAnalytics compact /><ErrorState onRetry={() => summary.refetch()} /></>;
  const s = summary.data;
  const queue = (orders.data ?? []).filter((o) => ["new", "cooking", "ready"].includes(o.status)).slice(0, 5);
  const maxW = Math.max(...s.weeklyEarnings.map((p) => p.val), 1);
  const hasWeeklySales = s.weeklyEarnings.some((p) => Number.isFinite(p.val) && p.val > 0);
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <>
      <PageHeader
        eyebrow={new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
        title={`${greet}, ${s.chefName.split(" ")[0]}.`}
        sub={
          <span className="flex items-start sm:items-center gap-2 min-w-0" data-testid="kitchen-rating-summary">
            <img src={getImageUrl(s.avatarImage)} alt="" className="w-6 h-6 shrink-0 rounded-full object-cover border border-border" />
            <span className="flex min-w-0 flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1 sm:gap-x-2 leading-6">
              <span>Kitchen rating</span>
              {s.rating > 0 ? (
                <span className="inline-flex flex-wrap items-center gap-x-2">
                  <span className="inline-flex items-center gap-1 whitespace-nowrap font-semibold text-foreground">
                    <Star aria-hidden="true" className="w-3.5 h-3.5 shrink-0 fill-cnd-gold text-cnd-gold" />{s.rating.toFixed(1)}
                  </span>
                  <span>from neighbours</span>
                </span>
              ) : <span className="text-muted-foreground">No reviews yet</span>}
            </span>
          </span>
        }
      />

      <TestAnalytics compact />
      <Link href="/orders" className="inline-flex items-center gap-2 mb-6 font-bold text-primary">Manage test orders <ArrowRight className="h-4 w-4" /></Link>
      <h2 className="font-serif text-2xl mb-4">Kitchen Overview</h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard tone="clay" label="Needs action" value={s.actionNeeded} testId="stat-action-needed" />
        <StatCard label="Orders today" value={s.ordersToday} testId="stat-orders-today" />
        <StatCard label="Revenue today" value={money(s.revenueToday)} testId="stat-revenue-today" />
        <StatCard tone="olive" label="Estimated Earnings" value={money(s.availablePayout)} testId="stat-available" />
      </div>

      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-6">
        <section className="bg-card border border-border rounded-2xl">
          <div className="flex items-center justify-between px-6 py-4 border-b border-border">
            <h2 className="font-serif text-xl font-semibold text-cnd-olive">On the stove</h2>
            <Link href="/orders" className="text-sm font-semibold text-primary inline-flex items-center gap-1" data-testid="link-view-orders">Open queue <ArrowRight className="w-4 h-4" /></Link>
          </div>
          {orders.isLoading ? (
            <div className="p-6 space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-12 rounded-xl bg-secondary animate-pulse" />)}</div>
          ) : orders.isError ? (
            <div className="p-6"><ErrorState onRetry={() => orders.refetch()} /></div>
          ) : queue.length === 0 ? (
            <div className="p-6"><EmptyState icon={<ClipboardList className="w-6 h-6" />} title="No active orders" /></div>
          ) : (
            <ul>
              {queue.map((o) => (
                <li key={o.id} className="flex items-center gap-4 px-6 py-4 border-b border-border/70 last:border-0" data-testid={`row-order-${o.id}`}>
                  <span className={`text-[10px] uppercase tracking-wider font-bold px-2 py-1 rounded-full ${o.status === "new" ? "bg-primary text-primary-foreground" : o.status === "cooking" ? "bg-cnd-gold/30 text-cnd-ink" : "bg-secondary text-cnd-olive"}`}>{o.status}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold truncate">{o.customerName}</p>
                    <p className="text-xs text-muted-foreground truncate">{o.items.map((i) => `${i.quantity}x ${i.name}`).join(", ")}</p>
                  </div>
                  <span className="text-xs text-muted-foreground hidden sm:block">{o.scheduledTime}</span>
                  <span className="font-semibold tabular-nums">{money(o.total, currencyOf(o))}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-6">
          <section className="bg-card border border-border rounded-2xl p-6">
            <div className="flex items-baseline justify-between">
              <h2 className="font-serif text-xl font-semibold text-cnd-olive">This week</h2>
              {hasWeeklySales && <span className="font-serif text-2xl font-semibold tabular-nums">{money(s.weeklyTotal)}</span>}
            </div>
            {hasWeeklySales ? <div className="flex items-end gap-2 h-28 mt-5" data-testid="chart-weekly-sales">
              {s.weeklyEarnings.map((p) => (
                <div key={p.day} className="flex-1 flex flex-col items-center gap-1.5 h-full">
                  <div className="w-full flex-1 flex items-end">
                    <div className={`w-full rounded-md ${p.day === "Today" ? "bg-primary" : "bg-cnd-olive/70"}`} style={{ height: `${Number.isFinite(p.val) && p.val > 0 ? (p.val / maxW) * 100 : 0}%` }} title={money(p.val)} />
                  </div>
                  <span className="text-[10px] font-bold text-muted-foreground">{p.day.slice(0, 3)}</span>
                </div>
              ))}
            </div> : <p className="mt-5 rounded-xl bg-secondary/40 px-4 py-6 text-center text-sm text-muted-foreground" data-testid="empty-weekly-sales">No sales this week.</p>}
          </section>

          <section className="bg-card border border-border rounded-2xl p-6">
            <div className="flex items-center gap-3">
              <UtensilsCrossed className="w-5 h-5 text-primary" />
              <h2 className="font-semibold">Portions</h2>
            </div>
            <dl className="grid grid-cols-2 gap-3 mt-4">
              <div>
                <dt className="text-xs text-muted-foreground">Sold · all time</dt>
                <dd className="font-serif text-2xl font-semibold tabular-nums" data-testid="text-portions-sold">{s.mealsSold}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Available now</dt>
                <dd className="font-serif text-2xl font-semibold tabular-nums" data-testid="text-portions-available">{s.mealsLeft}</dd>
              </div>
            </dl>
          </section>

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-4" aria-label="Kitchen actions">
            <Link href="/map" className="bg-secondary/70 hover:bg-secondary rounded-2xl p-5 transition-colors" data-testid="link-dashboard-map">
              <MapPin className="w-5 h-5 text-cnd-olive" />
              <p className="font-semibold mt-3">Kitchen Map</p>
            </Link>
            <Link href="/map?section=address" className="bg-secondary/70 hover:bg-secondary rounded-2xl p-5 transition-colors" data-testid="link-dashboard-address">
              <House className="w-5 h-5 text-cnd-olive" />
              <p className="font-semibold mt-3">Pickup Address</p>
            </Link>
            <Link href="/cashout" className="bg-secondary/70 hover:bg-secondary rounded-2xl p-5 transition-colors" data-testid="link-dashboard-cashout">
              <Banknote className="w-5 h-5 text-cnd-olive" />
              <p className="font-semibold mt-3">Cashout</p>
              <p className="text-xs text-muted-foreground">Payout Setup</p>
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}

import { useState } from "react";
import { Link } from "wouter";
import { useGetChefEarnings, getGetChefEarningsQueryKey } from "@workspace/api-client-react";
import { ArrowRight, Wallet } from "lucide-react";
import { ChefGate } from "@/chef/components/chef-gate";
import { PageHeader } from "@/chef/components/layout";
import { PageSkeleton, ErrorState, StatCard, EmptyState } from "@/chef/components/states";
import { money } from "@/chef/lib/api";
import { TestAnalytics } from "@/chef/components/test-analytics";

export default function EarningsPage() {
  return <ChefGate active="earnings">{(id) => <Inner chefId={id} />}</ChefGate>;
}

function Inner({ chefId }: { chefId: number }) {
  const [range, setRange] = useState<"week" | "month">("week");
  const { data: e, isLoading, isError, refetch } = useGetChefEarnings(chefId, {
    query: { queryKey: getGetChefEarningsQueryKey(chefId) },
    request: { credentials: "include" },
  });

  if (isLoading) return <PageSkeleton />;
  if (isError || !e) return <ErrorState onRetry={() => refetch()} />;

  const chart = range === "week" ? e.weeklyChart : e.monthlyChart;
  const max = Math.max(...chart.map((p) => p.val), 1);

  return (
    <>
      <PageHeader eyebrow="Ledger" title="Earnings" sub="No platform fee or commission for chefs on new orders. Historical order deductions are preserved. Totals are in INR; historical foreign-currency orders are excluded, not converted." />

      <TestAnalytics />
      <h2 className="font-serif text-2xl font-semibold text-cnd-olive mb-1">Historical records</h2>
      <p className="text-sm text-muted-foreground mb-4">Recorded before test ordering. Preserved as-is and kept apart from test figures.</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard tone="olive" label="Estimated earnings" value={money(e.availableBalance)} hint="Not withdrawable yet" testId="stat-balance" />
        <StatCard label="This week" value={money(e.weeklyTotal)} testId="stat-week" />
        <StatCard label="This month" value={money(e.monthlyTotal)} testId="stat-month" />
        <StatCard label="Chef platform fee" value={`${e.platformFeePct}%`} hint="New orders · free for chefs" testId="stat-fee" />
      </div>

      <div className="grid lg:grid-cols-[1.5fr_1fr] gap-6">
        <section className="bg-card border border-border rounded-2xl p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-serif text-xl font-semibold text-cnd-olive">Activity</h2>
            <div className="flex gap-1 p-1 bg-secondary/60 rounded-full">
              {(["week", "month"] as const).map((k) => (
                <button key={k} onClick={() => setRange(k)} data-testid={`range-${k}`} className={`px-3 py-1 rounded-full text-xs font-bold capitalize ${range === k ? "bg-card text-cnd-olive shadow-sm" : "text-muted-foreground"}`}>{k}</button>
              ))}
            </div>
          </div>
          {chart.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-16">No activity in this range yet.</p>
          ) : (
            <div className="flex items-end gap-2 h-56">
              {chart.map((p, i) => (
                <div key={`${p.day}-${i}`} className="flex-1 flex flex-col items-center gap-2 h-full group">
                  <span className="text-[10px] font-bold text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity tabular-nums">{money(p.val)}</span>
                  <div className="w-full flex-1 flex items-end bg-secondary/40 rounded-md">
                    <div className={`w-full rounded-md ${p.day === "Today" ? "bg-primary" : "bg-cnd-olive/75"}`} style={{ height: `${Math.max((p.val / max) * 100, 2)}%` }} />
                  </div>
                  <span className={`text-[10px] font-bold ${p.day === "Today" ? "text-primary" : "text-muted-foreground"}`}>{p.day.slice(0, 3)}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-card border border-border rounded-2xl p-6">
          <h2 className="font-serif text-xl font-semibold text-cnd-olive mb-4">Weekly totals</h2>
          {e.recentPayouts.length === 0 ? (
            <EmptyState icon={<Wallet className="w-6 h-6" />} title="Nothing yet" body="Complete your first order and weekly totals will appear here." />
          ) : (
            <ul className="divide-y divide-border">
              {e.recentPayouts.map((p, i) => (
                <li key={i} className="flex items-center justify-between py-3" data-testid={`row-week-${i}`}>
                  <div>
                    <p className="text-sm font-semibold">Week of {p.date}</p>
                    <p className="text-[11px] text-muted-foreground">Earned from completed orders</p>
                  </div>
                  <span className="font-semibold tabular-nums">{money(p.amount)}</span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/cashout" className="mt-5 flex items-center justify-between rounded-xl bg-secondary/60 px-4 py-3 text-sm font-semibold text-cnd-olive hover:bg-secondary" data-testid="link-earnings-cashout">
            Cashout status <ArrowRight className="w-4 h-4" />
          </Link>
        </section>
      </div>
    </>
  );
}

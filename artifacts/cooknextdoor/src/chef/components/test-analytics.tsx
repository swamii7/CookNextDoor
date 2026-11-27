import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useGetTestAnalytics, getGetTestAnalyticsQueryKey, type TestDay } from "@workspace/api-client-react";
import { downloadCsv, inr, istDate, AUTH, scopedKey, useMarketUser } from "@/lib/market";

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return istDate(d);
}

/** Test-order ledger, IST dates. Totals and CSV use exactly the visible filter. */
export function TestAnalytics({ compact = false }: { compact?: boolean }) {
  const [from, setFrom] = useState(daysAgo(6));
  const [to, setTo] = useState(daysAgo(-6));
  const {ready,userId}=useMarketUser();
  const invalid=!from||!to||from>to||(Date.parse(to)-Date.parse(from))/86400000>365;
  const params={from,to};
  const orders=useGetTestAnalytics(params,{query:{queryKey:scopedKey(getGetTestAnalyticsQueryKey(params),userId),enabled:ready&&!invalid,refetchInterval:30_000,refetchOnMount:"always",refetchOnWindowFocus:"always",refetchIntervalInBackground:false},request:AUTH});

  const stats = useMemo(() => {
    const days=orders.data?.days??[];
    const sum=(key:keyof Omit<TestDay,"date">)=>days.reduce((n,d)=>n+d[key],0);
    return {
      total:sum("orders"),completed:sum("completed"),cancelled:sum("cancelled"),gross:sum("gross"),fees:sum("fees"),
      top:(orders.data?.top??[]).map(r=>[r.name,r] as const),
      days:days.map(r=>[r.date,r] as const),
    };
  }, [orders.data, from, to]);

  const exportCsv = () => downloadCsv(`test-orders-${from}-to-${to}.csv`, [
    ["TEST DATA - not real revenue, not withdrawable"],
    ["Date (IST)", "Orders", "Completed", "Cancelled/declined", "Gross food value INR", "Customer platform fee INR (not chef income)", "Adjustments INR", "Estimated chef earnings INR"],
    ...stats.days.map(([d, r]) => [d, r.orders, r.completed, r.cancelled, r.gross, r.fees, 0, r.gross]),
    ["Total", stats.total, stats.completed, stats.cancelled, stats.gross, stats.fees, 0, stats.gross],
  ]);

  return (
    <section className="rounded-2xl border-2 border-dashed border-primary/40 bg-card p-6 mb-8" aria-labelledby="h-test-analytics" data-testid="section-test-analytics">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <h2 id="h-test-analytics" className="font-serif text-2xl font-semibold text-cnd-olive">Test Order Analytics</h2>
        </div>
        <div className="flex flex-wrap items-end gap-2" role="group" aria-label="Pickup date range in India time">
          <span className="text-xs font-semibold w-full">Pickup dates (IST)</span>
          <label className="text-xs font-semibold">From<Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="mt-1 h-9 bg-background" data-testid="input-analytics-from" /></label>
          <label className="text-xs font-semibold">To<Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="mt-1 h-9 bg-background" data-testid="input-analytics-to" /></label>
          <button onClick={exportCsv} disabled={invalid || orders.isFetching || orders.isError || !orders.data} className="h-9 px-3 inline-flex items-center gap-1.5 rounded-md bg-cnd-olive text-cnd-cream text-sm font-bold disabled:opacity-50" data-testid="button-export-csv"><Download className="w-4 h-4" /> CSV</button>
        </div>
      </div>
      {invalid ? <p className="text-sm text-destructive">Choose valid dates spanning at most 366 days.</p> : orders.isLoading ? <div className="h-32 rounded-xl bg-secondary animate-pulse" />
        : orders.isError ? <p className="text-sm text-destructive">Couldn't load the test ledger. <button className="underline" onClick={() => void orders.refetch()}>Retry</button></p>
        : (
          <>
            <dl className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-5">
              {[
                ["Orders", String(stats.total)],
                ["Completed", String(stats.completed)],
                ["Cancelled", String(stats.cancelled)],
                ["Food Value", inr(stats.gross)],
                ["Estimated Earnings", inr(stats.gross)],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-secondary/50 p-3"><dt className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground">{k}</dt><dd className="font-serif text-xl font-semibold tabular-nums mt-1">{v}</dd></div>
              ))}
            </dl>
            {!compact && <p className="text-xs text-muted-foreground mb-5">No commission or platform fee is deducted from chefs on new orders. Adjustments: {inr(0)}. GST is not configured yet; this is not a tax statement.</p>}
            <div className="grid lg:grid-cols-2 gap-5">
              <div>
                <h3 className="font-semibold mb-2">Top dishes</h3>
                {stats.top.length === 0 ? <p className="text-sm text-muted-foreground">No completed test orders in this range.</p> : (
                  <ol className="space-y-1.5">{stats.top.map(([n, r], i) => <li key={n} className="flex justify-between text-sm"><span><span className="text-muted-foreground mr-2">{i + 1}.</span>{n}</span><span className="tabular-nums">{r.qty} · {inr(r.value)}</span></li>)}</ol>
                )}
              </div>
              <div>
                <h3 className="font-semibold mb-2">Daily summary (IST)</h3>
                {stats.days.length === 0 ? <p className="text-sm text-muted-foreground">No test orders in this range.</p> : (
                  <table className="w-full text-sm">
                    <thead className="text-[10px] uppercase tracking-wider text-muted-foreground"><tr><th className="text-left py-1">Date</th><th className="text-right">Orders</th><th className="text-right">Cancelled</th><th className="text-right">Food value</th></tr></thead>
                    <tbody>{stats.days.map(([d, r]) => <tr key={d} className="border-t border-border/60"><td className="py-1.5">{d}</td><td className="text-right">{r.orders}</td><td className="text-right">{r.cancelled}</td><td className="text-right tabular-nums">{inr(r.gross)}</td></tr>)}</tbody>
                  </table>
                )}
              </div>
            </div>
          </>
        )}
    </section>
  );
}

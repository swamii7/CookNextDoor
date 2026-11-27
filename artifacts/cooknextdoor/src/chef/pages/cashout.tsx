import {
  useGetChefEarnings,
  getGetChefEarningsQueryKey,
  useGetChefSummary,
  getGetChefSummaryQueryKey,
} from "@workspace/api-client-react";
import { Banknote, Lock, Info } from "lucide-react";
import { ChefGate } from "@/chef/components/chef-gate";
import { PageHeader } from "@/chef/components/layout";
import { PageSkeleton, ErrorState } from "@/chef/components/states";
import { money } from "@/chef/lib/api";

export default function CashoutPage() {
  return <ChefGate active="cashout">{(id) => <Inner chefId={id} />}</ChefGate>;
}

function Inner({ chefId }: { chefId: number }) {
  const earnings = useGetChefEarnings(chefId, {
    query: { queryKey: getGetChefEarningsQueryKey(chefId) },
    request: { credentials: "include" },
  });
  const summary = useGetChefSummary(chefId, {
    query: { queryKey: getGetChefSummaryQueryKey(chefId) },
    request: { credentials: "include" },
  });

  if (earnings.isLoading) return <PageSkeleton cards={2} />;
  if (earnings.isError || !earnings.data) return <ErrorState onRetry={() => earnings.refetch()} />;
  const e = earnings.data;

  return (
    <>
      <PageHeader eyebrow="Payouts" title="Cashout" sub="Balances are in Indian rupees (INR). Historical foreign-currency orders are excluded. Withdrawals are coming soon." />

      <div className="grid lg:grid-cols-[1.3fr_1fr] gap-6">
        <section className="relative overflow-hidden rounded-3xl bg-cnd-olive text-cnd-cream p-8">
          <div aria-hidden className="absolute -right-16 -top-16 w-64 h-64 rounded-full border-[36px] border-white/[0.05]" />
          <p className="text-[11px] uppercase tracking-[0.22em] font-bold text-cnd-gold">Estimated earnings</p>
          <p className="font-serif text-[64px] leading-none font-semibold mt-4 tabular-nums" data-testid="text-estimated-earnings">{money(e.availableBalance)}</p>
          <p className="text-sm text-cnd-cream/75 mt-3 max-w-md">No platform fee or commission is deducted from chefs on new orders. Historical deductions are preserved. This estimate is not a withdrawable balance.</p>

          <button
            type="button"
            disabled
            aria-disabled="true"
            className="mt-8 inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-cnd-cream/15 text-cnd-cream/70 font-bold cursor-not-allowed"
            data-testid="button-cashout-disabled"
          >
            <Lock className="w-4 h-4" /> Cash out unavailable
          </button>
          <p className="text-xs text-cnd-cream/60 mt-3">No payment method can be connected yet.</p>
        </section>

        <section className="bg-card border border-border rounded-2xl p-6">
          <h2 className="font-serif text-xl font-semibold text-cnd-olive mb-4">Breakdown</h2>
          <dl className="divide-y divide-border text-sm">
            <Row label="This week" value={money(e.weeklyTotal)} />
            <Row label="This month" value={money(e.monthlyTotal)} />
            <Row label="Revenue today" value={summary.data ? money(summary.data.revenueToday) : "..."} />
            <Row label="Chef fee on new orders" value={`${e.platformFeePct}%`} />
          </dl>
          <div className="mt-6 flex gap-3 p-4 rounded-xl bg-cnd-gold/15 text-sm">
            <Info className="w-5 h-5 shrink-0 text-cnd-ink" />
            <p className="text-cnd-ink/85 leading-relaxed">No transfers have been made and none can be requested from here. When payouts launch, you'll connect a payment method on this page.</p>
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-dashed border-cnd-olive/40 bg-cnd-pistachio/30 p-6" data-testid="section-settlement-target">
        <h2 className="font-serif text-xl font-semibold text-cnd-olive mb-1">End-of-day settlement target</h2>
        <p className="text-sm leading-relaxed text-cnd-ink/85">The plan is to settle each day's completed orders after the kitchen day closes at midnight India time (IST). Automatic settlement and withdrawals are <strong>not connected</strong>: no bank or UPI account can be linked and no money moves. Test orders never count toward a payout.</p>
      </section>

      <section className="mt-6 bg-card border border-border rounded-2xl p-6 flex flex-col md:flex-row md:items-center gap-4">
        <span className="w-12 h-12 rounded-full bg-secondary text-cnd-olive grid place-items-center shrink-0"><Banknote className="w-5 h-5" /></span>
        <div className="flex-1">
          <p className="font-semibold">Payment method</p>
          <p className="text-sm text-muted-foreground">Not available yet. UPI and bank payouts for Indian kitchens are coming soon.</p>
        </div>
        <span className="text-[11px] uppercase tracking-wider font-bold px-3 py-1.5 rounded-full bg-secondary text-cnd-olive" data-testid="status-payment-method">Coming later</span>
      </section>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between py-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

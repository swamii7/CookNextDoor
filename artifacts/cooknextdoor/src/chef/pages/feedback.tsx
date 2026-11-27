import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useReplyMarketReview, useReportMarketReview, type MarketReview } from "@workspace/api-client-react";
import { Flag, MessageSquare, Star } from "lucide-react";
import { ChefGate } from "@/chef/components/chef-gate";
import { PageHeader } from "@/chef/components/layout";
import { EmptyState } from "@/chef/components/states";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { SupportPanel } from "@/components/market/support-panel";
import { TestBadge } from "@/components/market/test-mode";
import { useMyReviews, useMyTestOrders } from "@/hooks/use-test-orders";
import { PageNavigation } from "@/hooks/use-cursor-page";
import { AUTH, errorText, formatIST } from "@/lib/market";
import { useToast } from "@/hooks/use-toast";

export default function FeedbackPage() {
  return <ChefGate active="feedback">{() => <Inner />}</ChefGate>;
}

function Inner() {
  const reviews = useMyReviews("chef");
  const orders = useMyTestOrders("chef", 0);
  return (
    <>
      <PageHeader eyebrow="Community" title="Reviews and help" sub="Test reviews are tied to completed test orders and never affect your public rating." />
      <section className="mb-10" aria-labelledby="h-reviews">
        <h2 id="h-reviews" className="font-serif text-2xl font-semibold text-cnd-olive mb-4 flex items-center gap-2">Reviews <TestBadge /></h2>
        {reviews.isLoading ? <div className="grid md:grid-cols-2 gap-4">{[0, 1].map((i) => <div key={i} className="h-36 rounded-2xl bg-secondary animate-pulse" />)}</div>
          : reviews.isError ? <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-sm">Couldn't load reviews. <button className="underline font-semibold" onClick={() => void reviews.refetch()}>Retry</button></div>
          : (reviews.data ?? []).length === 0 ? <EmptyState icon={<Star className="w-6 h-6" />} title="No reviews yet" body="Customers can review a test order once you mark it collected." />
          : <div className="grid md:grid-cols-2 gap-4">{(reviews.data ?? []).map((r) => <ReviewCard key={r.id} r={r} listKey={reviews.key} />)}</div>}
        <PageNavigation paging={reviews.paging} nextCursor={reviews.nextCursor} busy={reviews.isFetching}/>
      </section>
      <section aria-labelledby="h-chef-support">
        <h2 id="h-chef-support" className="font-serif text-2xl font-semibold text-cnd-olive mb-4 flex items-center gap-2"><MessageSquare className="w-5 h-5" /> Report an operational issue</h2>
        <SupportPanel orders={orders.data ?? []} intro="Raise a problem with a test order, your schedule, menu or anything that blocks your kitchen." />
      </section>
    </>
  );
}

function ReviewCard({ r, listKey }: { r: MarketReview; listKey: readonly unknown[] }) {
  const reply = useReplyMarketReview({ request: AUTH });
  const report = useReportMarketReview({ request: AUTH });
  const qc = useQueryClient();
  const { toast } = useToast();
  const [text, setText] = useState(r.response);
  const [why, setWhy] = useState("");
  const [reporting, setReporting] = useState(false);
  const done = () => void qc.invalidateQueries({ queryKey: listKey });
  return (
    <article className="bg-card border border-border rounded-2xl p-5" data-testid={`card-review-${r.id}`}>
      <div className="flex justify-between items-start gap-2">
        <div>
          <p className="font-semibold">{r.customerName}</p>
          <p className="text-xs text-muted-foreground">Test order #{r.orderId} · {formatIST(r.createdAt)}</p>
        </div>
        <span className="inline-flex" aria-label={`${r.rating} of 5`}>{[1, 2, 3, 4, 5].map((i) => <Star key={i} className={`w-4 h-4 ${i <= r.rating ? "fill-[var(--color-cnd-gold)] text-[var(--color-cnd-gold)]" : "text-border"}`} />)}</span>
      </div>
      <p className="text-sm mt-2">{r.comment}</p>
      {r.hidden && <p className="text-xs font-semibold text-destructive mt-2">Hidden by moderation</p>}
      {r.reportReason && <p className="text-xs text-muted-foreground mt-1">Reported: {r.reportReason}</p>}
      <Textarea value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} placeholder="Reply publicly to this customer" className="mt-3 bg-background" data-testid={`input-reply-${r.id}`} />
      <div className="flex flex-wrap gap-2 mt-2">
        <button disabled={reply.isPending || !text.trim() || text === r.response} onClick={() => reply.mutate({ id: r.id, data: { response: text.trim() } }, { onSuccess: () => { done(); toast({ title: "Reply saved" }); }, onError: (e) => toast({ title: "Reply failed", description: errorText(e), variant: "destructive" }) })}
          className="px-4 py-2 rounded-xl bg-cnd-olive text-cnd-cream text-sm font-bold disabled:opacity-50" data-testid={`button-reply-${r.id}`}>{r.response ? "Update reply" : "Reply"}</button>
        {!r.reportReason && <button onClick={() => setReporting((v) => !v)} className="px-3 py-2 rounded-xl border border-border text-sm font-semibold text-destructive inline-flex items-center gap-1.5" data-testid={`button-report-${r.id}`}><Flag className="w-3.5 h-3.5" /> Report</button>}
      </div>
      {reporting && (
        <div className="flex gap-2 mt-2">
          <Input value={why} maxLength={500} onChange={(e) => setWhy(e.target.value)} placeholder="What is inappropriate?" className="bg-background" data-testid={`input-report-${r.id}`} />
          <button disabled={report.isPending || why.trim().length < 3} onClick={() => report.mutate({ id: r.id, data: { reason: why.trim() } }, { onSuccess: () => { setReporting(false); done(); toast({ title: "Sent to moderators" }); }, onError: (e) => toast({ title: "Report failed", description: errorText(e), variant: "destructive" }) })}
            className="px-3 rounded-md bg-destructive text-destructive-foreground text-sm font-bold disabled:opacity-50" data-testid={`button-submit-report-${r.id}`}>Send</button>
        </div>
      )}
    </article>
  );
}

import { useEffect, useState } from "react";
import { Link, useParams, useSearch } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useChangeTestOrder, useAddTestReview, getGetTestAnalyticsQueryKey, getListKitchenSlotsQueryKey, getListTestOrdersQueryKey } from "@workspace/api-client-react";
import { CustomerLayout, TopBar } from "@/components/layout";
import { TestBadge, TestModeBanner } from "@/components/market/test-mode";
import { StatusPill } from "@/components/market/status-timeline";
import { OrderStepTracker } from "@/components/market/order-step-tracker";
import { OrderHelp } from "@/components/market/order-help";
import { OrderDetailSkeleton } from "@/components/skeletons";
import { buildTracker, trackerLabel } from "@/lib/order-tracker";
import { KitchenMap } from "@/components/mini-map";
import { Textarea } from "@/components/ui/textarea";
import { useTestOrder, useMyReviews } from "@/hooks/use-test-orders";
import { useReorder } from "@/lib/reorder";
import { AUTH, errorText, formatIST, inr, useMarketUser } from "@/lib/market";
import { getImageUrl } from "@/lib/image-helper";
import { useToast } from "@/hooks/use-toast";
import { LifeBuoy, Loader2, MapPin, RotateCcw, Star, XCircle } from "lucide-react";

export default function TestOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id) || 0;
  const { isLoaded, ready } = useMarketUser();
  const order = useTestOrder(id);
  const reviews = useMyReviews("customer",id);
  const change = useChangeTestOrder({ request: AUTH });
  const qc = useQueryClient();
  const { reorder: runReorder, pendingId } = useReorder();
  const { toast } = useToast();
  const search = useSearch();
  const [cancelOpen, setCancelOpen] = useState(() => new URLSearchParams(search).get("action") === "cancel");
  const [reason, setReason] = useState("");
  const wantsReview = new URLSearchParams(search).get("action") === "review";
  const reviewReady = !!order.data && order.data.status === "completed" && !reviews.isLoading;
  // "Rate order" from the orders list lands here: bring the existing review form (or your review) into view.
  useEffect(() => {
    if (!wantsReview || !reviewReady) return;
    const el = document.querySelector<HTMLElement>('[data-testid="form-review"], [data-testid="card-my-review"]');
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.querySelector<HTMLElement>('[data-testid="button-rating-1"]')?.focus({ preventScroll: true });
  }, [wantsReview, reviewReady]);

  const shell = (body: React.ReactNode) => (
    <CustomerLayout active="orders" width="medium"><TopBar title="Test order" backTo="/orders" /><div className="p-5 pb-24 space-y-5">{body}</div></CustomerLayout>
  );
  if (isLoaded && !ready) return shell(<p className="text-center py-16">Sign in to view this order. <Link href="/sign-in" className="text-primary font-bold underline">Sign in</Link></p>);
  if (order.isLoading || !isLoaded) return shell(<OrderDetailSkeleton />);
  if (order.isError || !order.data) return shell(
    <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-8 text-center">
      <p className="font-semibold mb-2">We couldn't load this test order.</p>
      <p className="text-sm text-muted-foreground mb-4">{errorText(order.error, "It may belong to another account.")}</p>
      <button onClick={() => void order.refetch()} className="px-4 py-2 rounded-full bg-foreground text-background text-sm font-semibold">Try again</button>
    </div>,
  );

  const o = order.data;
  const reordering = pendingId === o.id;
  const canCancel = o.status === "new" || o.status === "accepted";
  const review = (reviews.data ?? []).find((r) => r.orderId === o.id);
  const tracker = buildTracker({ status: o.status, events: o.events, placedAt: o.placedAt });
  const windowText = `Pickup window ${formatIST(o.scheduledAt)} IST`;
  const where = o.pickupAddress || o.pickupArea;
  const kitchen = o.kitchenName || o.chefName;
  const currentInfo =
    o.status === "new" ? <>Waiting for {kitchen} to accept. {windowText}.{o.pickupArea ? <> Pickup area: {o.pickupArea}.</> : null}</>
    : o.status === "accepted" ? <>{kitchen} accepted your order. {windowText}.{where ? <> Pickup at {where}.</> : null}</>
    : o.status === "cooking" ? <>Cook's prep estimate: {o.prepMinutes} min. {windowText}.</>
    : o.status === "ready" ? <>{where ? <>Collect from {where}. </> : null}{windowText}.</>
    : null;

  const cancel = () => {
    if (!canCancel || change.isPending) return;
    if (reason.trim().length < 3) return void toast({ title: "Add a short reason", variant: "destructive" });
    change.mutate({ id: o.id, data: { status: "cancelled", reason: reason.trim(), prepMinutes: o.prepMinutes } }, {
      onSuccess: (u) => {
        qc.setQueryData(order.key, u);
        void qc.invalidateQueries({ queryKey: getListTestOrdersQueryKey() });
        void qc.invalidateQueries({ queryKey: getGetTestAnalyticsQueryKey() });
        void qc.invalidateQueries({ queryKey: getListKitchenSlotsQueryKey(o.chefId) });
        setCancelOpen(false); toast({ title: "Test order cancelled" });
      },
      onError: (e) => {
        void order.refetch();
        toast({ title: "Couldn't cancel", description: errorText(e), variant: "destructive" });
      },
    });
  };

  return shell(
    <>
      <TestModeBanner />
      <section className="bg-card border border-border rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1"><TestBadge /><span className="text-xs text-muted-foreground">#{o.id}</span></div>
            <h1 className="font-serif text-2xl font-bold text-cnd-olive" data-testid="text-kitchen-name">{o.kitchenName || o.chefName}</h1>
            <p className="text-sm text-muted-foreground">Pickup window {formatIST(o.scheduledAt)} IST · {o.prepMinutes} min prep</p>
          </div>
          <StatusPill status={o.status} label={trackerLabel(o.status)} />
        </div>
        {o.paymentPreference && <p className="text-xs text-muted-foreground mt-3">Payment preference: {o.paymentPreference === "cash" ? "Cash at Pickup" : "UPI"} · Test only, nothing charged</p>}
        <div className="flex flex-wrap gap-2 mt-4">
          <button onClick={() => void runReorder(o)} disabled={reordering} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-cnd-pistachio text-cnd-olive text-sm font-bold disabled:opacity-50" data-testid="button-reorder">
            {reordering ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />} Reorder
          </button>
          {canCancel && <button onClick={() => setCancelOpen((v) => !v)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-destructive/40 text-destructive text-sm font-bold" data-testid="button-cancel-order"><XCircle className="w-4 h-4" /> Cancel</button>}
          <a href="#order-help" onClick={(e) => { e.preventDefault(); document.getElementById("order-help")?.scrollIntoView({ behavior: "smooth", block: "start" }); }} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-border text-sm font-bold" data-testid="link-order-support"><LifeBuoy className="w-4 h-4" /> Get help</a>
        </div>
        {cancelOpen && canCancel && (
          <div className="mt-4 rounded-xl bg-destructive/5 p-4 space-y-2">
            <p className="text-sm">Cancel this test order? The chef will be notified. No payment was collected, so no refund is needed.</p>
            <label className="text-sm font-semibold block">Why are you cancelling?
              <Textarea value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} className="mt-1 bg-background" data-testid="input-cancel-reason" />
            </label>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => setCancelOpen(false)} disabled={change.isPending} className="px-4 py-2 rounded-xl border border-border text-sm font-bold" data-testid="button-keep-order">Keep Order</button>
              <button onClick={cancel} disabled={change.isPending || reason.trim().length < 3} className="px-4 py-2 rounded-xl bg-destructive text-destructive-foreground text-sm font-bold disabled:opacity-50" data-testid="button-confirm-cancel">{change.isPending ? "Cancelling…" : "Confirm cancellation"}</button>
            </div>
          </div>
        )}
      </section>

      <div className="grid md:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
        <section className="min-w-0 bg-card border border-border rounded-2xl p-5">
          <h2 className="font-serif text-lg font-bold mb-4">Order status</h2>
          <OrderStepTracker steps={tracker.steps} terminal={tracker.terminal} currentInfo={currentInfo} />
          <p className="mt-4 text-xs leading-5 text-muted-foreground">Steps change when the cook updates the order; times are when that happened. Pickup only: no courier or live location tracking.</p>
        </section>
        <aside className="space-y-5">
          <section className="bg-card border border-border rounded-2xl p-5">
            <h2 className="font-serif text-lg font-bold mb-3">Items</h2>
            <ul className="space-y-2">
              {o.items.map((i) => (
                <li key={i.dishId} className="flex items-center gap-3 text-sm">
                  <img src={getImageUrl(i.image)} alt="" className="w-10 h-10 rounded-lg object-cover" />
                  <span className="flex-1">{i.quantity} × {i.name}</span>
                  <span className="tabular-nums">{inr(i.unitPrice * i.quantity)}</span>
                </li>
              ))}
            </ul>
            <dl className="text-sm border-t border-border mt-3 pt-3 space-y-1">
              <div className="flex justify-between"><dt className="text-muted-foreground">Food</dt><dd>{inr(o.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">Platform fee</dt><dd>{inr(o.platformFee)}</dd></div>
              <div className="flex justify-between font-bold"><dt>Test total</dt><dd>{inr(o.total)}</dd></div>
            </dl>
            <p className="text-xs text-muted-foreground mt-2">Not charged. Not a debt.</p>
            {o.instructions && <p className="text-sm mt-3 rounded-lg bg-secondary/50 p-2"><span className="font-semibold">Your note:</span> {o.instructions}</p>}
          </section>
          <section className="bg-card border border-border rounded-2xl p-5">
            <h2 className="font-serif text-lg font-bold mb-2 flex items-center gap-2"><MapPin className="w-4 h-4" /> Pickup</h2>
            {o.pickupAddress ? <p className="text-sm" data-testid="text-pickup-address">{o.pickupAddress}</p> : <p className="text-sm text-muted-foreground">{o.pickupArea || "Area shared on acceptance"}. Exact address appears after the cook accepts.</p>}
            {o.pickupLat != null && o.pickupLng != null && <div className="mt-3"><KitchenMap lat={o.pickupLat} lng={o.pickupLng} height={180} interactive={false} /></div>}
          </section>
        </aside>
      </div>

      {o.status === "completed" && (review ? (
        <section className="bg-card border border-border rounded-2xl p-5" data-testid="card-my-review">
          <h2 className="font-serif text-lg font-bold mb-1">Your test review</h2>
          <p className="text-sm"><Stars n={review.rating} /> {review.comment}</p>
          {review.response && <p className="text-sm mt-2 rounded-lg bg-secondary/50 p-2"><span className="font-semibold">Cook replied:</span> {review.response}</p>}
          <p className="text-xs text-muted-foreground mt-2">Test reviews are kept separate from public ratings.</p>
        </section>
      ) : <ReviewForm orderId={o.id} onDone={() => void qc.invalidateQueries({ queryKey: reviews.key })} />)}
      <OrderHelp orderId={o.id} useCases />
    </>,
  );
}

function Stars({ n }: { n: number }) {
  return <span className="inline-flex mr-1 align-middle" aria-label={`${n} of 5`}>{[1, 2, 3, 4, 5].map((i) => <Star key={i} className={`w-4 h-4 ${i <= n ? "fill-[var(--color-cnd-gold)] text-[var(--color-cnd-gold)]" : "text-border"}`} />)}</span>;
}

function ReviewForm({ orderId, onDone }: { orderId: number; onDone: () => void }) {
  const add = useAddTestReview({ request: AUTH });
  const { toast } = useToast();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const submit = () => {
    if (!rating) return void toast({ title: "Pick a star rating", variant: "destructive" });
    add.mutate({ id: orderId, data: { rating, comment: comment.trim() } }, {
      onSuccess: () => { toast({ title: "Thanks for the review" }); onDone(); },
      onError: (e) => toast({ title: "Review not saved", description: errorText(e), variant: "destructive" }),
    });
  };
  return (
    <section className="bg-card border border-border rounded-2xl p-5" data-testid="form-review">
      <h2 className="font-serif text-lg font-bold mb-1">Review this test order</h2>
      <p className="text-xs text-muted-foreground mb-3">Kept separate from the kitchen's public ratings.</p>
      <div className="flex gap-1 mb-3" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((i) => (
          <button key={i} role="radio" aria-checked={rating === i} aria-label={`${i} stars`} onClick={() => setRating(i)} data-testid={`button-rating-${i}`}>
            <Star className={`w-7 h-7 ${i <= rating ? "fill-[var(--color-cnd-gold)] text-[var(--color-cnd-gold)]" : "text-border"}`} />
          </button>
        ))}
      </div>
      <label htmlFor="review-comment" className="block text-sm font-semibold mb-2">Comment (optional)</label>
      <Textarea id="review-comment" value={comment} maxLength={1000} onChange={(e) => setComment(e.target.value)} placeholder="How was the food and pickup? (optional)" className="bg-background" data-testid="input-review-comment" />
      <button onClick={submit} disabled={add.isPending} className="mt-3 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold disabled:opacity-50" data-testid="button-submit-review">Submit review</button>
    </section>
  );
}

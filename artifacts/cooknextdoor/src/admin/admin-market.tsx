import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListAdminSupport, getListAdminSupportQueryKey, useUpdateAdminSupport,
  useListAdminReviews, getListAdminReviewsQueryKey, useModerateMarketReview,
  SupportUpdateStatus, type SupportCase, type MarketReview,
} from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { AUTH, errorText, formatIST } from "@/lib/market";
import { useToast } from "@/hooks/use-toast";
import { useCursorPage, PageNavigation } from "@/hooks/use-cursor-page";

const ADMIN_REQ = { ...AUTH, cache: "no-store" as RequestCache };

export function AdminMarket() {
  const [tab, setTab] = useState<"support" | "reviews">("support");
  return (
    <section className="bg-card border border-border rounded-2xl p-5 mb-6" aria-label="Support and review moderation">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-xl font-serif font-bold">Support cases and review moderation</h2>
        <div className="flex p-1 rounded-full bg-secondary/60">
          {(["support", "reviews"] as const).map((t) => <button key={t} onClick={() => setTab(t)} className={`px-3 py-1 rounded-full text-xs font-bold capitalize ${tab === t ? "bg-card shadow-sm text-cnd-olive" : "text-muted-foreground"}`} data-testid={`tab-admin-${t}`}>{t}</button>)}
        </div>
      </div>
      {tab === "support" ? <SupportQueue /> : <ReviewQueue />}
    </section>
  );
}

function SupportQueue() {
  const [filter, setFilter] = useState<string>("open");
  const paging=useCursorPage(filter);
  const params={cursor:paging.cursor,status:filter==="all"?undefined:filter};
  const q = useListAdminSupport(params,{ query: { queryKey: getListAdminSupportQueryKey(params), refetchInterval: paging.pageNumber===1?60_000:false,refetchIntervalInBackground:false }, request: ADMIN_REQ });
  if (q.isLoading) return <div className="h-32 rounded-xl bg-secondary animate-pulse" />;
  if (q.isError) return <p role="alert" className="text-sm">Couldn't load cases. Check your admin session. <button className="underline" onClick={() => void q.refetch()}>Retry</button></p>;
  const list = q.data?.items ?? [];
  return (
    <>
      <div className="flex gap-1.5 mb-3 flex-wrap">
        {["open", "in_progress", "resolved", "all"].map((f) => <button key={f} onClick={() => setFilter(f)} className={`px-3 py-1 rounded-full text-xs font-bold ${filter === f ? "bg-cnd-olive text-cnd-cream" : "bg-secondary/60"}`}>{f.replace("_", " ")}</button>)}
      </div>
      {list.length === 0 ? <p className="text-sm text-muted-foreground py-6 text-center" data-testid="empty-admin-cases">No cases in this view.</p>
        : <div className="space-y-3 max-h-[640px] overflow-y-auto">{list.map((c) => <AdminCase key={c.id} c={c} />)}</div>}
      <PageNavigation paging={paging} nextCursor={q.data?.nextCursor} busy={q.isFetching}/>
    </>
  );
}

function AdminCase({ c }: { c: SupportCase }) {
  const update = useUpdateAdminSupport({ request: AUTH });
  const qc = useQueryClient();
  const { toast } = useToast();
  const [status, setStatus] = useState<SupportUpdateStatus>((Object.values(SupportUpdateStatus) as string[]).includes(c.status) ? c.status as SupportUpdateStatus : "open");
  const [msg, setMsg] = useState("");
  return (
    <article className="rounded-xl border border-border p-4" data-testid={`card-admin-case-${c.id}`}>
      <p className="font-semibold">{c.subject}</p>
      <p className="text-xs text-muted-foreground">Case #{c.id} · {formatIST(c.createdAt)}{c.orderId ? ` · Test order #${c.orderId}` : ""} · {c.status.replace("_", " ")}</p>
      <ul className="mt-2 space-y-1.5">{c.messages.map((m, i) => <li key={i} className="text-sm rounded-lg bg-secondary/40 px-2.5 py-1.5"><span className="text-[11px] font-bold text-cnd-ink-soft">{m.author} · {formatIST(m.at)}</span><p className="whitespace-pre-wrap">{m.message}</p></li>)}</ul>
      <div className="flex flex-wrap gap-2 mt-3">
        <select value={status} onChange={(e) => setStatus(e.target.value as SupportUpdateStatus)} className="h-9 rounded-md border border-input bg-background px-2 text-sm" data-testid={`select-case-status-${c.id}`}>
          {Object.values(SupportUpdateStatus).map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
        </select>
        <Input value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Note to the user (recorded in history)" className="flex-1 min-w-48 bg-background" data-testid={`input-case-note-${c.id}`} />
        <button disabled={update.isPending || !msg.trim()} onClick={() => update.mutate({ id: c.id, data: { status, message: msg.trim() } }, { onSuccess: () => { setMsg(""); void qc.invalidateQueries({ queryKey: getListAdminSupportQueryKey() }); toast({ title: "Case updated" }); }, onError: (e) => toast({ title: "Update failed", description: errorText(e), variant: "destructive" }) })}
          className="px-4 rounded-md bg-primary text-primary-foreground text-sm font-bold disabled:opacity-50" data-testid={`button-update-case-${c.id}`}>Update</button>
      </div>
    </article>
  );
}

function ReviewQueue() {
  const paging=useCursorPage("admin-reviews");
  const params={cursor:paging.cursor};
  const q = useListAdminReviews(params,{ query: { queryKey: getListAdminReviewsQueryKey(params) }, request: ADMIN_REQ });
  if (q.isLoading) return <div className="h-32 rounded-xl bg-secondary animate-pulse" />;
  if (q.isError) return <p role="alert" className="text-sm">Couldn't load reviews. <button className="underline" onClick={() => void q.refetch()}>Retry</button></p>;
  const list = q.data?.items ?? [];
  return <><div className="space-y-3 max-h-[640px] overflow-y-auto">{list.map((r) => <AdminReview key={r.id} r={r} />)}</div><PageNavigation paging={paging} nextCursor={q.data?.nextCursor} busy={q.isFetching}/></>;
}

function AdminReview({ r }: { r: MarketReview }) {
  const mod = useModerateMarketReview({ request: AUTH });
  const qc = useQueryClient();
  const { toast } = useToast();
  const [note, setNote] = useState("");
  const act = (hidden: boolean) => {
    if (note.trim().length < 3) return void toast({ title: "Add a moderation note for the audit history", variant: "destructive" });
    mod.mutate({ id: r.id, data: { hidden, note: note.trim() } }, {
      onSuccess: () => { setNote(""); void qc.invalidateQueries({ queryKey: getListAdminReviewsQueryKey() }); toast({ title: hidden ? "Review hidden" : "Review restored" }); },
      onError: (e) => toast({ title: "Moderation failed", description: errorText(e), variant: "destructive" }),
    });
  };
  return (
    <article className={`rounded-xl border p-4 ${r.reportReason ? "border-primary/50 bg-primary/5" : "border-border"}`} data-testid={`card-admin-review-${r.id}`}>
      <p className="text-sm"><span className="font-semibold">{r.customerName}</span> · {r.rating}/5 · chef #{r.chefId} · test order #{r.orderId} {r.hidden && <span className="text-destructive font-bold ml-1">Hidden</span>}</p>
      <p className="text-sm mt-1">{r.comment}</p>
      {r.response && <p className="text-xs mt-1 text-muted-foreground">Chef reply: {r.response}</p>}
      {r.reportReason && <p className="text-xs mt-1 font-semibold text-primary">Reported: {r.reportReason}</p>}
      {(r.audit ?? []).length > 0 ? (
        <ol className="mt-2 border-l-2 border-dashed border-border ml-1 pl-3 space-y-1" aria-label="Moderation history" data-testid={`list-review-audit-${r.id}`}>
          {(r.audit ?? []).map((m, i) => (
            <li key={i} className="text-xs"><span className="font-bold text-cnd-ink-soft">{m.author} · {formatIST(m.at)}</span><p className="whitespace-pre-wrap">{m.message}</p></li>
          ))}
        </ol>
      ) : <p className="text-xs text-muted-foreground mt-2">No moderation history yet.</p>}
      <div className="flex flex-wrap gap-2 mt-3">
        <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Moderation note" className="flex-1 min-w-48 bg-background" data-testid={`input-mod-note-${r.id}`} />
        <button disabled={mod.isPending} onClick={() => act(!r.hidden)} className="px-4 rounded-md bg-cnd-olive text-cnd-cream text-sm font-bold disabled:opacity-50" data-testid={`button-moderate-${r.id}`}>{r.hidden ? "Restore" : "Hide"}</button>
      </div>
    </article>
  );
}

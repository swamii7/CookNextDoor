import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListSupportCases, getListSupportCasesQueryKey, useCreateSupportCase, useReplySupportCase,
  SupportUpdateStatus, type SupportCase, type TestOrder,
} from "@workspace/api-client-react";
import { LifeBuoy, Loader2, Send } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AUTH, errorText, formatIST, scopedKey, useMarketUser } from "@/lib/market";
import { useToast } from "@/hooks/use-toast";
import { useCursorPage, PageNavigation } from "@/hooks/use-cursor-page";

const CASE_TONE: Record<string, string> = {
  open: "bg-primary/10 text-primary",
  in_progress: "bg-cnd-gold/25 text-cnd-ink",
  resolved: "bg-cnd-pistachio text-cnd-olive",
};

export function SupportPanel({ orders = [], presetOrderId = null, presetSubject = "", intro }: { orders?: TestOrder[]; presetOrderId?: number | null; presetSubject?: string; intro?: string }) {
  const { ready, userId } = useMarketUser();
  const paging=useCursorPage(String(userId));
  const params={cursor:paging.cursor};
  const key = scopedKey(getListSupportCasesQueryKey(params), userId);
  const cases = useListSupportCases(params,{ query: { queryKey: key, enabled: ready, refetchInterval: paging.pageNumber===1?60_000:false, refetchIntervalInBackground:false }, request: AUTH });
  const create = useCreateSupportCase({ request: AUTH });
  const qc = useQueryClient();
  const { toast } = useToast();
  const [subject, setSubject] = useState(presetSubject.slice(0, 120));
  const [message, setMessage] = useState("");
  const [orderId, setOrderId] = useState<string>(presetOrderId ? String(presetOrderId) : "");
  const [err, setErr] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (subject.trim().length < 3 || message.trim().length < 3) return setErr("Add a short subject and describe what happened.");
    setErr("");
    create.mutate({ data: { subject: subject.trim(), message: message.trim(), orderId: orderId ? Number(orderId) : null } }, {
      onSuccess: () => { setSubject(""); setMessage(""); paging.reset(); void qc.invalidateQueries({ queryKey: getListSupportCasesQueryKey() }); toast({ title: "Case opened", description: "An administrator will reply here." }); },
      onError: (e2) => setErr(errorText(e2)),
    });
  };

  return (
    <div className="grid lg:grid-cols-[380px_1fr] gap-5 items-start">
      <form onSubmit={submit} className="bg-card border border-border rounded-2xl p-5 space-y-3" data-testid="form-support">
        <h2 className="font-serif text-xl font-bold text-cnd-olive flex items-center gap-2"><LifeBuoy className="w-5 h-5" /> Open a case</h2>
        <p className="text-sm text-muted-foreground">{intro ?? "Tell us about a test order, an account problem or something that looks wrong."}</p>
        <label className="block text-sm font-semibold">Related test order
          <select value={orderId} onChange={(e) => setOrderId(e.target.value)} className="mt-1 w-full h-9 rounded-md border border-input bg-background px-3 text-sm" data-testid="select-support-order">
            <option value="">Not about a specific order</option>
            {orders.map((o) => <option key={o.id} value={o.id}>Test #{o.id} · {o.kitchenName || o.chefName || o.customerName}</option>)}
          </select>
          <span className="text-xs text-muted-foreground">Recent orders shown. For an older order, enter its number below or open help from its order page.</span>
          <Input type="number" min={1} value={orderId} onChange={e=>setOrderId(e.target.value)} placeholder="Order number (optional)" />
        </label>
        <label className="block text-sm font-semibold">Subject<Input value={subject} maxLength={120} onChange={(e) => setSubject(e.target.value)} className="mt-1 bg-background" data-testid="input-support-subject" /></label>
        <label className="block text-sm font-semibold">What happened?<Textarea value={message} maxLength={2000} rows={4} onChange={(e) => setMessage(e.target.value)} className="mt-1 bg-background" data-testid="input-support-message" /></label>
        {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
        <button disabled={create.isPending} className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground font-bold text-sm disabled:opacity-50 inline-flex items-center justify-center gap-2" data-testid="button-create-case">
          {create.isPending && <Loader2 className="w-4 h-4 animate-spin" />} Submit case
        </button>
      </form>

      <section aria-label="Your cases" className="space-y-3">
        {cases.isLoading ? [0, 1].map((i) => <div key={i} className="h-28 rounded-2xl bg-muted animate-pulse" />)
          : cases.isError ? <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-sm">Couldn't load your cases. <button className="underline font-semibold" onClick={() => void cases.refetch()}>Retry</button></div>
          : (cases.data?.items ?? []).length === 0 ? <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground" data-testid="empty-cases">No support cases on this page.</div>
          : (cases.data?.items ?? []).map((c) => <CaseCard key={c.id} c={c} listKey={key} />)}
        <PageNavigation paging={paging} nextCursor={cases.data?.nextCursor} busy={cases.isFetching}/>
      </section>
    </div>
  );
}

function CaseCard({ c, listKey }: { c: SupportCase; listKey: readonly unknown[] }) {
  const reply = useReplySupportCase({ request: AUTH });
  const qc = useQueryClient();
  const { toast } = useToast();
  const [text, setText] = useState("");
  const status = (Object.values(SupportUpdateStatus) as string[]).includes(c.status) ? c.status as SupportUpdateStatus : "open";
  const send = () => {
    if (!text.trim()) return;
    reply.mutate({ id: c.id, data: { status: status === "resolved" ? "open" : status, message: text.trim() } }, {
      onSuccess: () => { setText(""); void qc.invalidateQueries({ queryKey: listKey }); },
      onError: (e) => toast({ title: "Reply not sent", description: errorText(e), variant: "destructive" }),
    });
  };
  return (
    <article className="bg-card border border-border rounded-2xl p-4" data-testid={`card-case-${c.id}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold">{c.subject}</p>
          <p className="text-xs text-muted-foreground">Case #{c.id} · {formatIST(c.createdAt)}{c.orderId ? ` · Test order #${c.orderId}` : ""}</p>
        </div>
        <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${CASE_TONE[c.status] ?? "bg-secondary"}`}>{c.status.replace("_", " ")}</span>
      </div>
      <ul className="mt-3 space-y-2">
        {c.messages.map((m, i) => (
          <li key={i} className="rounded-xl bg-secondary/40 px-3 py-2 text-sm">
            <p className="text-[11px] font-bold text-cnd-ink-soft">{m.author} · {formatIST(m.at)}</p>
            <p className="whitespace-pre-wrap">{m.message}</p>
          </li>
        ))}
      </ul>
      <div className="flex gap-2 mt-3">
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={status === "resolved" ? "Reply to reopen" : "Add a reply"} className="bg-background" data-testid={`input-case-reply-${c.id}`} />
        <button onClick={send} disabled={reply.isPending || !text.trim()} aria-label="Send reply" className="px-3 rounded-md bg-cnd-olive text-cnd-cream disabled:opacity-50" data-testid={`button-case-reply-${c.id}`}>
          {reply.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </div>
    </article>
  );
}

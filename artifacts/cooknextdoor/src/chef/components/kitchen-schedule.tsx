import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetKitchenAvailability, getGetKitchenAvailabilityQueryKey, useSaveKitchenSettings,
  useListKitchenSlots, getListKitchenSlotsQueryKey, type KitchenSettings,
} from "@workspace/api-client-react";
import { CalendarOff, Loader2, Pause, Play, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { AUTH, WEEKDAYS, errorText, formatIST, istDate } from "@/lib/market";
import { useToast } from "@/hooks/use-toast";

const DEFAULTS: KitchenSettings = { paused: false, openDays: [0, 1, 2, 3, 4, 5, 6], opensAt: "09:00", closesAt: "21:00", holidays: [], slotMinutes: 30, slotCapacity: 20, dailyLimit: 100 };

export function KitchenScheduleCard({ chefId }: { chefId: number }) {
  const key = getGetKitchenAvailabilityQueryKey(chefId);
  const q = useGetKitchenAvailability(chefId, { query: { queryKey: key }, request: { ...AUTH, cache: "no-store" } });
  const slotsKey = getListKitchenSlotsQueryKey(chefId);
  const slots = useListKitchenSlots(chefId, { query: { queryKey: slotsKey } });
  const save = useSaveKitchenSettings({ request: AUTH });
  const qc = useQueryClient();
  const { toast } = useToast();
  const [s, setS] = useState<KitchenSettings>(DEFAULTS);
  const [holiday, setHoliday] = useState("");
  const [err, setErr] = useState("");
  const initFor = useRef<number | null>(null);
  useEffect(() => {
    if (initFor.current !== chefId) { setS(DEFAULTS); setErr(""); }
    if (q.data && q.data.chefId === chefId && initFor.current !== chefId) { initFor.current = chefId; setS(q.data.settings); }
  }, [q.data, chefId]);

  const persist = (next: KitchenSettings, msg: string) => {
    if (next.closesAt <= next.opensAt) return setErr("Closing time must be later than opening time on the same day.");
    if (next.slotCapacity < 1 || next.dailyLimit < 1) return setErr("Capacities must be at least 1 portion.");
    setErr("");
    save.mutate({ id: chefId, data: next }, {
      onSuccess: (saved) => {
        setS(saved);
        void qc.invalidateQueries({ queryKey: key });
        void qc.invalidateQueries({ queryKey: slotsKey });
        toast({ title: msg });
      },
      onError: (e) => setErr(errorText(e)),
    });
  };

  if (q.isLoading) return <div className="h-80 rounded-2xl bg-secondary animate-pulse" />;
  if (q.isError) return <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-sm">Couldn't load your schedule. <button className="underline font-semibold" onClick={() => void q.refetch()}>Retry</button></div>;

  const today = istDate(new Date());
  const num = (v: string) => Math.max(0, Math.floor(Number(v) || 0));
  return (
    <section className="bg-card border border-border rounded-2xl p-6" aria-labelledby="h-schedule" data-testid="card-kitchen-schedule">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div>
          <h2 id="h-schedule" className="font-serif text-xl font-semibold text-cnd-olive">Opening hours and capacity</h2>
          <p className="text-sm text-muted-foreground">India time. Customers and test checkout both follow these settings.</p>
        </div>
        <button type="button" onClick={() => persist({ ...s, paused: !s.paused }, s.paused ? "Ordering resumed" : "Ordering paused")} disabled={save.isPending}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold ${s.paused ? "bg-primary text-primary-foreground" : "bg-secondary text-cnd-olive"}`} data-testid="button-toggle-pause">
          {s.paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />} {s.paused ? "Resume ordering" : "Pause ordering"}
        </button>
      </div>
      {s.paused && <p className="mb-4 rounded-xl bg-primary/10 text-primary text-sm font-semibold px-3 py-2" data-testid="text-paused">Paused. Customers see your kitchen as not taking orders.</p>}

      <fieldset className="mb-5">
        <legend className="text-xs uppercase tracking-[0.16em] font-bold text-muted-foreground mb-2">Open days</legend>
        <div className="flex flex-wrap gap-1.5">
          {WEEKDAYS.map((d, i) => {
            const on = s.openDays.includes(i);
            return <button key={d} type="button" aria-pressed={on} onClick={() => setS({ ...s, openDays: on ? s.openDays.filter((x) => x !== i) : [...s.openDays, i].sort() })}
              className={`w-12 py-2 rounded-xl text-xs font-bold ${on ? "bg-cnd-olive text-cnd-cream" : "bg-secondary/60 text-muted-foreground"}`} data-testid={`toggle-day-${i}`}>{d}</button>;
          })}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-5">
        <label className="text-sm font-semibold">Opens<Input type="time" value={s.opensAt} onChange={(e) => setS({ ...s, opensAt: e.target.value })} className="mt-1 bg-background" data-testid="input-opens-at" /></label>
        <label className="text-sm font-semibold">Closes<Input type="time" value={s.closesAt} onChange={(e) => setS({ ...s, closesAt: e.target.value })} className="mt-1 bg-background" data-testid="input-closes-at" /></label>
        <label className="text-sm font-semibold">Slot length
          <select value={s.slotMinutes} onChange={(e) => setS({ ...s, slotMinutes: Number(e.target.value) })} className="mt-1 w-full h-9 rounded-md border border-input bg-background px-2 text-sm" data-testid="select-slot-minutes">
            {[15, 30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} min</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold">Portions per slot<Input type="number" min={1} value={s.slotCapacity} onChange={(e) => setS({ ...s, slotCapacity: num(e.target.value) })} className="mt-1 bg-background" data-testid="input-slot-capacity" /></label>
        <label className="text-sm font-semibold">Portions per day<Input type="number" min={1} value={s.dailyLimit} onChange={(e) => setS({ ...s, dailyLimit: num(e.target.value) })} className="mt-1 bg-background" data-testid="input-daily-limit" /></label>
      </div>

      <fieldset className="mb-5">
        <legend className="text-xs uppercase tracking-[0.16em] font-bold text-muted-foreground mb-2 flex items-center gap-1.5"><CalendarOff className="w-3.5 h-3.5" /> Holiday closures</legend>
        <div className="flex gap-2 mb-2">
          <Input type="date" min={today} value={holiday} onChange={(e) => setHoliday(e.target.value)} className="bg-background w-48" data-testid="input-holiday" />
          <button type="button" disabled={!holiday || s.holidays.includes(holiday)} onClick={() => { setS({ ...s, holidays: [...s.holidays, holiday].sort() }); setHoliday(""); }} className="px-3 rounded-md bg-secondary text-cnd-olive text-sm font-bold disabled:opacity-50" data-testid="button-add-holiday">Add</button>
        </div>
        {s.holidays.length === 0 ? <p className="text-xs text-muted-foreground">No closures planned.</p> : (
          <ul className="flex flex-wrap gap-1.5">
            {s.holidays.map((h) => <li key={h} className="inline-flex items-center gap-1 pl-3 pr-1 py-1 rounded-full bg-cnd-gold/20 text-xs font-semibold">{h}<button type="button" aria-label={`Remove ${h}`} onClick={() => setS({ ...s, holidays: s.holidays.filter((x) => x !== h) })} className="p-0.5"><X className="w-3 h-3" /></button></li>)}
          </ul>
        )}
      </fieldset>

      {err && <p role="alert" className="text-sm text-destructive mb-3">{err}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => persist(s, "Schedule saved")} disabled={save.isPending} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold text-sm disabled:opacity-50" data-testid="button-save-schedule">
          {save.isPending && <Loader2 className="w-4 h-4 animate-spin" />} Save schedule
        </button>
        <label className="flex items-center gap-2 text-xs text-muted-foreground"><Switch checked={!s.paused} onCheckedChange={(v) => setS({ ...s, paused: !v })} aria-label="Accepting orders" /> Accepting orders</label>
      </div>

      <div className="mt-6 pt-5 border-t border-border">
        <p className="text-xs uppercase tracking-[0.16em] font-bold text-muted-foreground mb-2">Customer preview · next pickup windows</p>
        {slots.isLoading ? <div className="h-10 rounded-xl bg-secondary animate-pulse" /> : (slots.data ?? []).length === 0
          ? <p className="text-sm text-muted-foreground" data-testid="text-no-slots">No windows open in the next 7 days.</p>
          : <div className="flex flex-wrap gap-1.5">{(slots.data ?? []).slice(0, 10).map((sl) => <span key={sl.at} className="px-2.5 py-1 rounded-lg bg-secondary/60 text-xs font-semibold">{formatIST(sl.at)} · {sl.remaining} left</span>)}</div>}
      </div>
    </section>
  );
}

import type { MarketSlot } from "@workspace/api-client-react";
import { formatIST } from "@/lib/market";
import { checkSlot, groupByIstDate, type CartLine } from "@/lib/pickup-slots";

type Props = {
  slots: MarketSlot[];
  lines: CartLine[];
  now: number;
  date: string;
  onDate: (d: string) => void;
  value: string;
  onChange: (at: string) => void;
};

export function PickupSlotPicker({ slots, lines, now, date, onDate, value, onChange }: Props) {
  const days = groupByIstDate(slots);
  const day = days.find((d) => d.date === date);
  const selected = day?.slots.find((s) => s.at === value);
  const dayStock = day?.slots[0]?.stock ?? [];

  return (
    <div className="space-y-4">
      <div>
        <p id="pickup-date-label" className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Date (India time)</p>
        <div role="radiogroup" aria-labelledby="pickup-date-label" className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 snap-x">
          {days.map((d) => {
            const open = d.slots.filter((s) => checkSlot(s, lines, now).ok).length;
            const on = d.date === date;
            const iso = d.slots[0].at;
            return (
              <button key={d.date} type="button" role="radio" aria-checked={on} onClick={() => onDate(d.date)}
                aria-label={`${formatIST(iso, { weekday: "long", day: "numeric", month: "long" })}, ${open} windows open`}
                className={`snap-start shrink-0 min-w-[76px] rounded-xl border px-3 py-2 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/60"} ${open ? "" : "opacity-50"}`}
                data-testid={`button-date-${d.date}`}>
                <span className="block text-[11px] uppercase tracking-wider">{formatIST(iso, { weekday: "short" })}</span>
                <span className="block text-lg font-bold leading-tight">{formatIST(iso, { day: "numeric" })}</span>
                <span className="block text-[11px]">{formatIST(iso, { month: "short" })} · {open} open</span>
              </button>
            );
          })}
        </div>
      </div>

      {day && (
        <>
          <div className="rounded-xl bg-muted/50 p-3" data-testid="pickup-dish-stock">
            <p className="text-xs font-bold mb-1.5">Dish stock on {formatIST(day.slots[0].at, { weekday: "short", day: "numeric", month: "short" })} (shared by all windows that day)</p>
            <ul className="text-xs space-y-0.5">
              {lines.map((l) => {
                const s = dayStock.find((x) => x.dishId === l.dishId);
                const short = !s || s.remaining < l.quantity;
                return (
                  <li key={l.dishId} className={`flex flex-col sm:flex-row sm:justify-between gap-1 ${short ? "text-destructive font-semibold" : ""}`}>
                    <span>{l.name ?? `Dish ${l.dishId}`}</span>
                    <span className="tabular-nums">{s ? `${Math.max(0, s.remaining)} portions in stock · you need ${l.quantity}` : "Not offered this day"}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <p id="pickup-time-label" className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Time</p>
            <div role="radiogroup" aria-labelledby="pickup-time-label" className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {day.slots.map((s) => {
                const c = checkSlot(s, lines, now);
                const on = value === s.at;
                const time = formatIST(s.at, { hour: "numeric", minute: "2-digit" });
                return (
                  <button key={s.at} type="button" role="radio" aria-checked={on} disabled={!c.ok} onClick={() => onChange(s.at)}
                    aria-label={`${time}. Kitchen capacity ${Math.max(0, s.remaining)} portions.${c.ok ? "" : ` Unavailable: ${c.reason}`}`}
                    title={c.reason ?? undefined}
                    className={`rounded-xl border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-40 disabled:cursor-not-allowed ${on ? "border-primary bg-primary text-primary-foreground ring-2 ring-primary/30" : "border-border bg-background hover:border-primary/60"}`}
                    data-testid={`button-slot-${s.at}`}>
                    <span className="block text-sm font-bold">{time}</span>
                    <span className="block text-[11px]">Kitchen capacity: {Math.max(0, s.remaining)} portions</span>
                    {!c.ok && <span className="block text-[11px] mt-0.5 line-clamp-2">{c.reason}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      <p aria-live="polite" className={`rounded-xl p-3 text-sm ${selected ? "bg-primary/10 font-semibold" : "border border-dashed border-border text-muted-foreground"}`} data-testid="text-pickup-summary">
        {selected
          ? `Pickup: ${formatIST(selected.at, { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" })} IST`
          : "No pickup time selected yet."}
      </p>
    </div>
  );
}

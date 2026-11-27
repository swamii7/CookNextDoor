import type { MarketSlot } from "@workspace/api-client-react";

export type CartLine = { dishId: number; quantity: number; name?: string };

export type SlotCheck = { ok: true; reason: null } | { ok: false; reason: string };

/** Minutes of lead time needed: at least 30, or the slowest cart dish. */
export function leadMinutes(slot: MarketSlot | undefined, lines: CartLine[]) {
  let m = 30;
  for (const l of lines) {
    const s = slot?.stock?.find((x) => x.dishId === l.dishId);
    if (s && s.preparationMinutes > m) m = s.preparationMinutes;
  }
  return m;
}

/** Single source of truth for whether a slot can take this cart. Call with a fresh Date.now(). */
export function checkSlot(slot: MarketSlot | undefined, lines: CartLine[], now: number): SlotCheck {
  if (!slot) return { ok: false, reason: "That pickup window is no longer offered." };
  if (!slot.stock) return { ok: false, reason: "Dish stock could not be confirmed. Refresh pickup windows." };
  const total = lines.reduce((n, l) => n + l.quantity, 0);
  if (slot.remaining < total) return { ok: false, reason: `Kitchen capacity is ${Math.max(0, slot.remaining)} portions; your cart has ${total}.` };
  for (const l of lines) {
    const s = slot.stock.find((x) => x.dishId === l.dishId);
    if (!s) return { ok: false, reason: `${l.name ?? "A dish"} is not offered that day.` };
    if (s.remaining < l.quantity) return { ok: false, reason: `Only ${Math.max(0, s.remaining)} ${l.name ?? "portions"} left that day; you need ${l.quantity}.` };
  }
  const at = new Date(slot.at).getTime();
  const lead = leadMinutes(slot, lines);
  if (!Number.isFinite(at) || at < now + lead * 60_000) return { ok: false, reason: `Too soon. Needs ${lead} minutes to prepare.` };
  return { ok: true, reason: null };
}

export function groupByIstDate(slots: MarketSlot[]) {
  const map = new Map<string, MarketSlot[]>();
  for (const s of slots) {
    const d = new Date(Date.parse(s.at) + 330 * 60_000).toISOString().slice(0, 10);
    const list = map.get(d) ?? [];
    list.push(s);
    map.set(d, list);
  }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, list]) => ({ date, slots: list.sort((a, b) => a.at.localeCompare(b.at)) }));
}

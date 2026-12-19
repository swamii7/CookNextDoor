import type { MarketSlot, TestOrder } from '@workspace/api-client-react';

export const MUMBAI_CENTER = { lat: 19.0178, lng: 72.8478, label: 'Dadar, Mumbai' };
export const RADIUS_KM = 15;

export const STATUS_LABEL: Record<string, string> = {
  new: 'Requested',
  accepted: 'Accepted',
  cooking: 'Preparing',
  ready: 'Ready for pickup',
  completed: 'Completed',
  cancelled: 'Cancelled',
  declined: 'Declined',
};
export const STATUS_FLOW = ['new', 'accepted', 'cooking', 'ready', 'completed'] as const;

/** Chef-side next step for each status. */
export const CHEF_NEXT: Record<string, { status: 'accepted' | 'cooking' | 'ready' | 'completed'; label: string } | undefined> = {
  new: { status: 'accepted', label: 'Accept' },
  accepted: { status: 'cooking', label: 'Start cooking' },
  cooking: { status: 'ready', label: 'Mark ready' },
  ready: { status: 'completed', label: 'Mark picked up' },
};

export function isOpenOrder(o: Pick<TestOrder, 'status'>) {
  return !['completed', 'cancelled', 'declined'].includes(o.status);
}

const IST_OFFSET = 330 * 60_000;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const WEEKDAYS = DAYS;

/** Hermes-safe IST formatting (no reliance on Intl timeZone support). */
function istParts(iso: string) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  const d = new Date(t + IST_OFFSET);
  return { wd: d.getUTCDay(), day: d.getUTCDate(), mon: d.getUTCMonth(), h: d.getUTCHours(), m: d.getUTCMinutes() };
}
export function istTime(iso: string) {
  const p = istParts(iso);
  if (!p) return iso;
  const h12 = p.h % 12 || 12;
  return `${h12}:${String(p.m).padStart(2, '0')} ${p.h < 12 ? 'am' : 'pm'}`;
}
export function istDay(iso: string) {
  const p = istParts(iso);
  if (!p) return iso;
  return `${DAYS[p.wd]} ${p.day} ${MONTHS[p.mon]}`;
}
export function istDateTime(iso: string) {
  return `${istDay(iso)}, ${istTime(iso)} IST`;
}
export function istDateKey(d: Date | string) {
  const t = typeof d === 'string' ? Date.parse(d) : d.getTime();
  return new Date(t + IST_OFFSET).toISOString().slice(0, 10);
}
export function dateKeyLabel(key: string) {
  return istDay(`${key}T06:30:00.000Z`);
}

export function inr(n: number | null | undefined) {
  const amount = n ?? 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'INR', maximumFractionDigits: 2,
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}

export function rupeeCart(items: readonly { currency?: string }[]) {
  return items.every(item => (item.currency ?? 'INR') === 'INR');
}

export function errorText(e: unknown, fallback = 'Something went wrong. Please try again.') {
  if (e && typeof e === 'object') {
    const data = (e as { data?: unknown }).data;
    if (data && typeof data === 'object' && typeof (data as { error?: unknown }).error === 'string') return (data as { error: string }).error;
    if (e instanceof Error && e.message) return e.message;
  }
  return fallback;
}
export function errorStatus(e: unknown): number | undefined {
  return e && typeof e === 'object' ? (e as { status?: number }).status : undefined;
}

export function newRequestKey(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

/* Food preference (mirrors website lib/food-preference) */
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
const VEG = new Set(['veg', 'vegetarian', 'vegan', 'jain']);
const NONVEG = new Set(['nonveg', 'nonvegetarian']);
export type FoodType = 'veg' | 'non-veg' | 'unspecified';
export function foodType(f: { dietaryLabels?: string[]; isVegan?: boolean }): FoodType {
  const l = (f.dietaryLabels ?? []).map(norm);
  const veg = !!f.isVegan || l.some((x) => VEG.has(x));
  const nv = l.some((x) => NONVEG.has(x));
  if (veg && nv) return 'unspecified';
  return nv ? 'non-veg' : veg ? 'veg' : 'unspecified';
}
export function foodTypeLabels(type: FoodType, labels: string[]) {
  const other = labels.filter((x) => !VEG.has(norm(x)) && !NONVEG.has(norm(x)));
  return [...other, ...(type === 'veg' ? ['Vegetarian'] : type === 'non-veg' ? ['Non-vegetarian'] : [])];
}

/* Pickup slots (mirrors website lib/pickup-slots) */
export type CartLine = { dishId: number; quantity: number; name?: string };
export type SlotCheck = { ok: true; reason: null } | { ok: false; reason: string };
export function leadMinutes(slot: MarketSlot | undefined, lines: CartLine[]) {
  let m = 30;
  for (const l of lines) {
    const s = slot?.stock?.find((x) => x.dishId === l.dishId);
    if (s && s.preparationMinutes > m) m = s.preparationMinutes;
  }
  return m;
}
export function checkSlot(slot: MarketSlot | undefined, lines: CartLine[], now: number): SlotCheck {
  if (!slot) return { ok: false, reason: 'That pickup window is no longer offered.' };
  if (!slot.stock) return { ok: false, reason: 'Dish stock could not be confirmed. Refresh pickup windows.' };
  const total = lines.reduce((n, l) => n + l.quantity, 0);
  if (slot.remaining < total) return { ok: false, reason: `Kitchen capacity is ${Math.max(0, slot.remaining)} portions; your cart has ${total}.` };
  for (const l of lines) {
    const s = slot.stock.find((x) => x.dishId === l.dishId);
    if (!s) return { ok: false, reason: `${l.name ?? 'A dish'} is not offered that day.` };
    if (s.remaining < l.quantity) return { ok: false, reason: `Only ${Math.max(0, s.remaining)} ${l.name ?? 'portions'} left; you need ${l.quantity}.` };
  }
  const at = Date.parse(slot.at);
  const lead = leadMinutes(slot, lines);
  if (!Number.isFinite(at) || at < now + lead * 60_000) return { ok: false, reason: `Too soon. Needs ${lead} minutes to prepare.` };
  return { ok: true, reason: null };
}
export function groupByIstDate(slots: MarketSlot[]) {
  const map = new Map<string, MarketSlot[]>();
  for (const s of slots) {
    const d = istDateKey(s.at);
    const list = map.get(d) ?? [];
    list.push(s);
    map.set(d, list);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, list]) => ({ date, slots: list.sort((a, b) => a.at.localeCompare(b.at)) }));
}

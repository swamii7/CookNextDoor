import type { QueryClient } from '@tanstack/react-query';
import { getDish, type Dish, type TestOrder } from '@workspace/api-client-react';

/** Single source of truth for customer care (mirrors website lib/support.ts). */
export const SUPPORT_EMAIL = 'acumenzinc@gmail.com';

/* ---------- Discovery filters (mirror of website lib/discovery-filters.ts) ---------- */
export type SortKey = 'nearest' | 'fastest' | 'rating' | 'price-low' | 'price-high' | 'chef';
export type DiscoveryFilters = { chef: string; maxPrep: string; minRating: string; minPrice: string; maxPrice: string; fssaiOnly: boolean; sort: SortKey };
export const DEFAULT_FILTERS: DiscoveryFilters = { chef: '', maxPrep: '', minRating: '', minPrice: '', maxPrice: '', fssaiOnly: false, sort: 'nearest' };
export const SORT_LABELS: Record<SortKey, string> = {
  nearest: 'Nearest first', fastest: 'Fastest preparation', rating: 'Highest rated',
  'price-low': 'Price: low to high', 'price-high': 'Price: high to low', chef: 'Chef / kitchen: A-Z',
};
export function invalidPriceRange(f: DiscoveryFilters) {
  return [f.minPrice, f.maxPrice].some((v) => v !== '' && (!Number.isFinite(Number(v)) || Number(v) < 0)) ||
    (f.minPrice !== '' && f.maxPrice !== '' && Number(f.minPrice) > Number(f.maxPrice));
}
export const prepOf = (d: Dish) => (d.preparationMinutes != null && d.preparationMinutes > 0 ? d.preparationMinutes : null);
export const ratingOf = (d: Dish) => (d.ratingCount > 0 ? d.rating : null);
export function dishPasses(d: Dish, f: DiscoveryFilters) {
  const q = f.chef.trim().toLowerCase();
  const prep = prepOf(d), rating = ratingOf(d);
  return (!q || `${d.chefName} ${d.chefKitchenName ?? ''}`.toLowerCase().includes(q)) &&
    (!f.maxPrep || (prep !== null && prep <= Number(f.maxPrep))) &&
    (!f.minRating || (rating !== null && rating >= Number(f.minRating))) &&
    (f.minPrice === '' || d.price >= Number(f.minPrice)) &&
    (f.maxPrice === '' || d.price <= Number(f.maxPrice)) &&
    (!f.fssaiOnly || d.chefFssaiLicensed === true);
}
export const nullableCompare = (a: number | null, b: number | null, desc = false) =>
  a === null ? (b === null ? 0 : 1) : b === null ? -1 : desc ? b - a : a - b;
export function activeFilterCount(f: DiscoveryFilters) {
  return [f.chef, f.maxPrep, f.minRating, f.minPrice, f.maxPrice].filter(Boolean).length + (f.fssaiOnly ? 1 : 0);
}

/* ---------- Notification links: website paths -> native routes ---------- */
const LEGACY: Record<string, string> = {
  '/kitchen': '/chef-portal', '/kitchen/orders': '/chef-portal/orders', '/kitchen/menu': '/chef-portal/menu',
  '/kitchen/earnings': '/chef-portal/cashout', '/kitchen/location': '/chef-portal/kitchen', '/chef/orders': '/chef-portal/orders',
};
const PORTAL: Record<string, string> = {
  '/chef-portal': '/chef-portal', '/chef-portal/orders': '/chef-portal/orders', '/chef-portal/menu': '/chef-portal/menu',
  '/chef-portal/earnings': '/chef-portal/cashout', '/chef-portal/cashout': '/chef-portal/cashout', '/chef-portal/map': '/chef-portal/kitchen',
  '/chef-portal/settings': '/chef-portal/kitchen', '/chef-portal/apply': '/chef-portal', '/chef-portal/feedback': '/chef-portal/feedback', '/chef-portal/tiffin': '/chef-portal/tiffin',
};
/** Returns a native route, or null when the link has no native screen. */
export function nativeRouteFor(link: string | null | undefined): string | null {
  if (!link) return null;
  let path = link.trim();
  try { if (/^https?:\/\//.test(path)) path = new URL(path).pathname + new URL(path).search; } catch { return null; }
  const [bare] = path.split('?');
  const clean = bare.replace(/\/+$/, '') || '/';
  const mapped = LEGACY[clean] ?? clean;
  if (PORTAL[mapped]) return PORTAL[mapped];
  if (mapped.startsWith('/chef-portal/')) return '/chef-portal';
  let m = mapped.match(/^\/test-orders\/(\d+)$/); if (m) return `/order/${m[1]}`;
  m = mapped.match(/^\/order\/(\d+)$/); if (m) return `/order/${m[1]}`;
  m = mapped.match(/^\/dish\/(\d+)$/); if (m) return `/dish/${m[1]}`;
  m = mapped.match(/^\/chef\/(\d+)$/); if (m) return `/chef/${m[1]}`;
  const simple: Record<string, string> = { '/': '/', '/orders': '/orders', '/account': '/account', '/community': '/community', '/favorites': '/favorites', '/support': '/support', '/tiffin': '/tiffin', '/cart': '/cart', '/checkout': '/cart' };
  return simple[mapped] ?? null;
}

/* ---------- Reorder (mirror of website lib/reorder.ts) ---------- */
export type ReorderLine = { dishId: number; name: string; image: string; price: number; quantity: number; chefName: string; kitchenName?: string; currency?: string };
export async function rebuildCart(order: TestOrder, qc: QueryClient) {
  const notes: string[] = [];
  const next: ReorderLine[] = [];
  for (const it of order.items) {
    try {
      const d = await qc.fetchQuery({ queryKey: ['reorder-dish', it.dishId], queryFn: () => getDish(it.dishId), staleTime: 0 });
      if (!d.published || d.quantityAvailable <= 0) { notes.push(`${it.name} is unavailable right now.`); continue; }
      const qty = Math.min(it.quantity, d.quantityAvailable);
      if (qty < it.quantity) notes.push(`${it.name}: only ${qty} left, quantity reduced.`);
      if (d.price !== it.unitPrice) notes.push(`${it.name} now costs Rs ${d.price} (was Rs ${it.unitPrice}).`);
      next.push({ dishId: d.id, name: d.name, image: d.image, price: d.price, quantity: qty, chefName: d.chefName, kitchenName: d.chefKitchenName, currency: d.currency ?? 'INR' });
    } catch {
      notes.push(`${it.name} could not be found.`);
    }
  }
  return { next, notes };
}

/* ---------- Phone (mirror of website chef/lib/phone.ts) ---------- */
export function normalizePhoneE164(input: string): string | null {
  const t = input.trim();
  if (!t) return '';
  const digits = t.replace(/\D/g, '');
  if (t.startsWith('+')) return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
  const local = digits.replace(/^(?:91|0)(?=[6-9]\d{9}$)/, '');
  return /^[6-9]\d{9}$/.test(local) ? `+91${local}` : null;
}
export const PHONE_ERROR = 'Enter a valid phone number, e.g. 98200 12345 or +91 98200 12345';

/* ---------- Community ---------- */
export const COMMUNITY_ALLERGENS = ['Milk / dairy', 'Peanuts', 'Tree nuts', 'Gluten / wheat', 'Soy', 'Egg', 'Fish', 'Shellfish', 'Sesame', 'Mustard'];
export function countdown(post: { status: string; readyAt?: string | null; endsAt?: string | null }, now: number) {
  const ready = post.readyAt ? Date.parse(post.readyAt) : null;
  const end = post.endsAt ? Date.parse(post.endsAt) : null;
  const finished = post.status !== 'available' || (end != null && end <= now);
  const upcoming = !finished && ready != null && ready > now;
  const target = upcoming ? ready : end;
  const sec = target == null ? 0 : Math.max(0, Math.ceil((target - now) / 1000));
  const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
  const dur = `${d ? `${d}d ` : ''}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  const label = finished ? 'Listing ended' : upcoming ? `Ready in ${dur}` : end ? `Pickup ends in ${dur}` : 'No pickup deadline set';
  const at = target != null && !finished ? `${upcoming ? 'Ready' : 'Pickup ends'}: ${new Date(target).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}` : '';
  return { label, at, finished };
}
/** Parses "YYYY-MM-DD HH:MM" as IST. */
export function parseIst(v: string): number | null {
  const m = v.trim().match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/);
  if (!m) return null;
  const t = Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00+05:30`);
  return Number.isFinite(t) ? t : null;
}
export function formatIstInput(ms: number) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  return `${g('year')}-${g('month')}-${g('day')} ${g('hour')}:${g('minute')}`;
}

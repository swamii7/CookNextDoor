import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useQueries } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getGetKitchenAvailabilityQueryKey, getKitchenAvailability, useListDishes, type Dish } from '@workspace/api-client-react';
import { acceptsOrders } from '@/hooks/useKitchenOrdering';
import { distanceKm, RADIUS_KM } from '@/lib/market';
import { DEFAULT_FILTERS, type DiscoveryFilters } from '@/lib/parity';

/* ---------- Shared home discovery state (home screen, search screen, chips and Filters panel) ---------- */
export type Diet = 'All' | 'Veg' | 'Non-veg';
export type DiscoveryState = { diet: Diet; cat: string | null; cuisine: string; search: string; f: DiscoveryFilters };
export const INITIAL_DISCOVERY: DiscoveryState = { diet: 'All', cat: null, cuisine: '', search: '', f: DEFAULT_FILTERS };

let state: DiscoveryState = INITIAL_DISCOVERY;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export function setDiscovery(patch: Partial<DiscoveryState> | ((s: DiscoveryState) => Partial<DiscoveryState>)) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  listeners.forEach((l) => l());
}
export function useDiscovery() {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

/* ---------- Search suggestions (mirror of website lib/search-suggestions.ts) ---------- */
export type KitchenSuggestion = { chefId: number; name: string; area: string; lat: number | null; lng: number | null };
export type SearchSuggestions = { dishes: Dish[]; kitchens: KitchenSuggestion[]; cuisines: string[] };
const norm = (s: string) => s.toLocaleLowerCase('en-IN').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, "'").trim();
const matches = (text: string, words: string[]) => { const t = norm(text); return words.every((w) => t.includes(w)); };
const rank = (text: string, q: string) => { const t = norm(text); return t.startsWith(q) ? 0 : t.split(/\s+/).some((w) => w.startsWith(q)) ? 1 : 2; };

/** `nearby` must already be limited to the customer's radius and sorted nearest first. */
export function buildSuggestions(nearby: Dish[], query: string): SearchSuggestions {
  const q = norm(query);
  const words = q.split(/\s+/).filter(Boolean);
  if (!words.length) return { dishes: [], kitchens: [], cuisines: [] };
  const dishes = nearby.filter((d) => matches(d.name, words))
    .map((d, i) => ({ d, i, r: rank(d.name, q) }))
    .sort((a, b) => Number(b.d.quantityAvailable > 0) - Number(a.d.quantityAvailable > 0) || a.r - b.r || a.i - b.i)
    .slice(0, 5).map((x) => x.d);
  const kitchens = new Map<number, KitchenSuggestion & { r: number }>();
  for (const d of nearby) {
    if (kitchens.has(d.chefId)) continue;
    const name = d.chefKitchenName || d.chefName;
    const hay = `${name} ${d.chefName}`;
    if (matches(hay, words)) kitchens.set(d.chefId, { chefId: d.chefId, name, area: d.chefPickupArea, lat: d.chefApproxLat ?? null, lng: d.chefApproxLng ?? null, r: rank(hay, q) });
  }
  const cuisines = new Map<string, string>();
  for (const d of nearby) { const c = d.cuisine?.trim(); if (c && !cuisines.has(norm(c)) && matches(c, words)) cuisines.set(norm(c), c); }
  return {
    dishes,
    kitchens: [...kitchens.values()].sort((a, b) => a.r - b.r).slice(0, 4).map(({ r: _r, ...k }) => k),
    cuisines: [...cuisines.values()].sort((a, b) => rank(a, q) - rank(b, q)).slice(0, 4),
  };
}

/** A dish photo the cook actually provided, not the generic placeholder. */
export const hasRealPhoto = (image?: string | null) => !!image && !/placeholder/i.test(image);

/* ---------- Recent searches (this device only) ---------- */
const RECENT_KEY = 'cnd_recent_searches';
export const MAX_RECENT = 8;
export function useRecentSearches() {
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(RECENT_KEY).then((raw) => {
      if (!alive || !raw) return;
      try { const v = JSON.parse(raw); if (Array.isArray(v)) setRecent(v.filter((x): x is string => typeof x === 'string' && x.trim() !== '').slice(0, MAX_RECENT)); } catch { /* ignore damaged value */ }
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const persist = (next: string[]) => { void (next.length ? AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next)) : AsyncStorage.removeItem(RECENT_KEY)).catch(() => {}); };
  const add = useCallback((term: string) => {
    const t = term.trim().slice(0, 80);
    if (!t) return;
    setRecent((prev) => { const next = [t, ...prev.filter((x) => norm(x) !== norm(t))].slice(0, MAX_RECENT); persist(next); return next; });
  }, []);
  const clear = useCallback(() => { setRecent([]); persist([]); }, []);
  return { recent, add, clear };
}

export function useDebounced<T>(value: T, ms = 250): T {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/* ---------- Nearby dishes + which kitchens are taking orders ---------- */
export type NearbyDish = Dish & { km: number };
/** Published dishes within RADIUS_KM (nearest first) and the set of nearby kitchens not taking orders. */
export function useNearbyDishes(here: { lat: number; lng: number } | null) {
  const dishes = useListDishes();
  const nearby = useMemo<NearbyDish[]>(() => {
    if (!here) return [];
    return (dishes.data ?? [])
      .filter((d) => d.published && d.chefApproxLat != null && d.chefApproxLng != null)
      .map((d) => ({ ...d, km: distanceKm(here, { lat: d.chefApproxLat as number, lng: d.chefApproxLng as number }) }))
      .filter((d) => d.km <= RADIUS_KM)
      .sort((a, b) => a.km - b.km);
  }, [dishes.data, here?.lat, here?.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  const chefIds = useMemo(() => [...new Set(nearby.map((d) => d.chefId))], [nearby]);
  const statusQueries = useQueries({
    queries: chefIds.map((id) => ({ queryKey: getGetKitchenAvailabilityQueryKey(id), queryFn: () => getKitchenAvailability(id), staleTime: 60_000, retry: 1 })),
  });
  const statusesLoading = statusQueries.some((q) => q.isLoading);
  const closedKey = chefIds.filter((id, i) => { const d = statusQueries[i]?.data; return d ? !acceptsOrders(d) : false; }).join(',');
  const closed = useMemo(() => new Set(closedKey ? closedKey.split(',').map(Number) : []), [closedKey]);
  return { dishes, nearby, closed, statusesLoading };
}

import type { Dish } from "@workspace/api-client-react";
import { useCallback, useEffect, useState } from "react";

/** Grouped search suggestions built only from dishes already limited to the customer's nearby radius. */
export type KitchenSuggestion = { chefId: number; name: string; area: string; lat: number | null; lng: number | null };
export type SearchSuggestions = { dishes: Dish[]; kitchens: KitchenSuggestion[]; cuisines: string[] };

const LIMITS = { dishes: 5, kitchens: 4, cuisines: 4 };
const norm = (s: string) => s.toLocaleLowerCase("en-IN").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "'").trim();

/** Every word of the query must appear somewhere in the text (word order doesn't matter). */
function matches(text: string, words: string[]) {
  const t = norm(text);
  return words.every(w => t.includes(w));
}
/** Prefix matches rank above matches in the middle of a word. */
function rank(text: string, q: string) {
  const t = norm(text);
  return t.startsWith(q) ? 0 : t.split(/\s+/).some(w => w.startsWith(q)) ? 1 : 2;
}

export function buildSuggestions(nearby: Dish[], query: string): SearchSuggestions {
  const q = norm(query);
  const words = q.split(/\s+/).filter(Boolean);
  if (!words.length) return { dishes: [], kitchens: [], cuisines: [] };
  const dishes = nearby
    .filter(d => matches(d.name, words))
    .map((d, i) => ({ d, i, r: rank(d.name, q) }))
    // In-stock first, then best text match, then the incoming (nearest-first) order.
    .sort((a, b) => Number(b.d.quantityAvailable > 0) - Number(a.d.quantityAvailable > 0) || a.r - b.r || a.i - b.i)
    .slice(0, LIMITS.dishes).map(x => x.d);

  const kitchens = new Map<number, KitchenSuggestion & { r: number }>();
  for (const d of nearby) {
    if (kitchens.has(d.chefId)) continue;
    const name = d.chefKitchenName || d.chefName;
    const hay = `${name} ${d.chefName}`;
    if (!matches(hay, words)) continue;
    kitchens.set(d.chefId, { chefId: d.chefId, name, area: d.chefPickupArea, lat: d.chefApproxLat ?? null, lng: d.chefApproxLng ?? null, r: rank(hay, q) });
  }
  const cuisineNames = new Map<string, string>();
  for (const d of nearby) {
    const c = d.cuisine?.trim();
    if (c && !cuisineNames.has(norm(c)) && matches(c, words)) cuisineNames.set(norm(c), c);
  }
  return {
    dishes,
    kitchens: [...kitchens.values()].sort((a, b) => a.r - b.r).slice(0, LIMITS.kitchens).map(({ r: _r, ...k }) => k),
    cuisines: [...cuisineNames.values()].sort((a, b) => rank(a, q) - rank(b, q)).slice(0, LIMITS.cuisines),
  };
}

/* ---------- Recent searches (this browser only) ---------- */
const RECENT_KEY = "cnd-recent-searches";
export const MAX_RECENT = 8;
function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "").slice(0, MAX_RECENT) : [];
  } catch { return []; }
}
export function useRecentSearches() {
  const [recent, setRecent] = useState<string[]>(readRecent);
  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === RECENT_KEY) setRecent(readRecent()); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const save = (next: string[]) => {
    setRecent(next);
    try { if (next.length) localStorage.setItem(RECENT_KEY, JSON.stringify(next)); else localStorage.removeItem(RECENT_KEY); } catch { /* storage unavailable */ }
  };
  const add = useCallback((term: string) => {
    const t = term.trim().slice(0, 80);
    if (!t) return;
    save([t, ...readRecent().filter(x => norm(x) !== norm(t))].slice(0, MAX_RECENT));
  }, []);
  const clear = useCallback(() => save([]), []);
  return { recent, add, clear };
}

/** Value that only updates after `ms` without changes. */
export function useDebounced<T>(value: T, ms = 250): T {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/** A dish photo the cook actually uploaded or was seeded with, not the generic placeholder. */
export function hasRealPhoto(image?: string | null) {
  return !!image && !/placeholder/i.test(image);
}

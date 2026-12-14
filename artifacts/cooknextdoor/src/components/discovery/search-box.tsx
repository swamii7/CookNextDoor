import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import { Search, X, Clock, Utensils, ChefHat, Globe2, ChevronRight } from "lucide-react";
import type { Dish } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { FoodTypeBadge } from "@/components/food-preference-filter";
import { getImageUrl } from "@/lib/image-helper";
import { priceOf } from "@/lib/money";
import { distanceMiles, formatDistance, NEARBY_RADIUS_KM, type CustomerLocation } from "@/lib/location";
import { buildSuggestions, hasRealPhoto, useDebounced, useRecentSearches } from "@/lib/search-suggestions";

const NotTaking = () => <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-[11px] font-bold text-destructive">Not taking orders</span>;

/**
 * Home search with a suggestions dropdown. Suggestions come only from `nearby` (already limited to the
 * customer's radius). Typing still filters the main list (debounced), as before.
 */
export function SearchBox({ value, onSearch, onCuisine, nearby, closedChefIds, location }: {
  value: string; onSearch: (v: string) => void; onCuisine: (c: string) => void;
  nearby: Dish[]; closedChefIds: Set<number>; location: CustomerLocation;
}) {
  const [, navigate] = useLocation();
  const [text, setText] = useState(value);
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const listId = useId();
  const { recent, add, clear } = useRecentSearches();
  const debounced = useDebounced(text, 250);

  // Keep the field in step when the search is cleared elsewhere (active-filter chip, reset).
  const lastApplied = useRef(value);
  useEffect(() => { if (value !== lastApplied.current) { lastApplied.current = value; setText(value); } }, [value]);
  useEffect(() => {
    const v = debounced.trim();
    if (v !== lastApplied.current) { lastApplied.current = v; onSearch(v); }
  }, [debounced, onSearch]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const s = useMemo(() => buildSuggestions(nearby, debounced), [nearby, debounced]);
  const total = s.dishes.length + s.kitchens.length + s.cuisines.length;
  const pending = text.trim() !== debounced.trim();

  const commit = (term: string) => { const t = term.trim(); setText(t); lastApplied.current = t; onSearch(t); };
  const pickDish = (d: Dish) => { add(d.name); setOpen(false); navigate(`/dish/${d.id}`); };
  const pickKitchen = (id: number, name: string) => { add(name); setOpen(false); navigate(`/chef/${id}`); };
  const pickCuisine = (c: string) => { add(c); commit(""); onCuisine(c); setOpen(false); };

  const row = "flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-secondary focus-visible:bg-secondary focus-visible:outline-none";
  const heading = "px-3 pt-3 pb-1 text-[11px] font-bold uppercase tracking-widest text-muted-foreground";

  return (
    <div ref={wrap} className="relative min-w-0 basis-full sm:basis-auto sm:flex-1 sm:max-w-md"
      onKeyDown={e => { if (e.key === "Escape") setOpen(false); }}>
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
      <Input
        placeholder="Search dishes, kitchens, cuisines"
        aria-label="Search dishes, kitchens or cuisines"
        data-testid="input-search-dishes"
        role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list"
        className="pl-9 pr-9 bg-card border-border rounded-xl"
        value={text}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onChange={e => { setText(e.target.value); setOpen(true); }}
        onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); if (text.trim()) add(text); commit(text); setOpen(false); } }}
      />
      {text && (
        <button type="button" onClick={() => { commit(""); setOpen(true); }} aria-label="Clear search" data-testid="button-clear-search"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-secondary">
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      )}
      {open && (
        <div id={listId} role="region" aria-label="Search suggestions" data-testid="search-suggestions"
          className="absolute left-0 right-0 sm:right-auto sm:w-[min(28rem,calc(100vw-2.5rem))] top-full z-40 mt-1.5 max-h-[min(70vh,520px)] overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card shadow-xl">
          {!text.trim() ? (
            recent.length ? (
              <div data-testid="recent-searches">
                <div className="flex items-center justify-between pr-2">
                  <p className={heading}>Recent searches</p>
                  <button type="button" onClick={clear} className="mt-2 rounded px-2 py-1 text-xs font-bold text-primary hover:underline" data-testid="button-clear-recent">Clear</button>
                </div>
                <ul className="pb-2">
                  {recent.map(r => (
                    <li key={r}>
                      <button type="button" className={row} onClick={() => { commit(r); add(r); setOpen(false); }} data-testid={`recent-${r}`}>
                        <Clock className="w-4 h-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                        <span className="min-w-0 truncate text-sm">{r}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : <p className="px-4 py-4 text-sm text-muted-foreground">Search dishes, kitchens and cuisines within {NEARBY_RADIUS_KM} km.</p>
          ) : pending && !total ? (
            <p className="px-4 py-4 text-sm text-muted-foreground">Searching…</p>
          ) : !total ? (
            <p className="px-4 py-4 text-sm text-muted-foreground" data-testid="text-no-suggestions">No dishes, kitchens or cuisines match “{debounced.trim()}” within {NEARBY_RADIUS_KM} km.</p>
          ) : (
            <div className="pb-2">
              {s.dishes.length > 0 && <>
                <p className={heading}>Dishes</p>
                <ul>{s.dishes.map(d => (
                  <li key={d.id}>
                    <button type="button" className={row} onClick={() => pickDish(d)} data-testid={`suggest-dish-${d.id}`}>
                      {hasRealPhoto(d.image)
                        ? <img src={getImageUrl(d.image)} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                        : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary"><Utensils className="w-4 h-4 text-muted-foreground" aria-hidden="true" /></span>}
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-1.5"><span className="truncate text-sm font-semibold">{d.name}</span><FoodTypeBadge dish={d} /></span>
                        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
                          <span className="truncate">{d.chefKitchenName || d.chefName}</span>·<span className="font-bold text-foreground">{priceOf(d, d.price)}</span>
                          {closedChefIds.has(d.chefId) ? <NotTaking /> : d.quantityAvailable <= 0 ? <span className="font-semibold">Sold out</span> : null}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}</ul>
              </>}
              {s.kitchens.length > 0 && <>
                <p className={heading}>Kitchens</p>
                <ul>{s.kitchens.map(k => (
                  <li key={k.chefId}>
                    <button type="button" className={row} onClick={() => pickKitchen(k.chefId, k.name)} data-testid={`suggest-kitchen-${k.chefId}`}>
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cnd-pistachio"><ChefHat className="w-4 h-4 text-cnd-olive" aria-hidden="true" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{k.name}</span>
                        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
                          <span className="truncate">{k.area}</span>
                          {k.lat != null && k.lng != null && <>·<span>{formatDistance(distanceMiles(location.lat, location.lng, k.lat, k.lng))}</span></>}
                          {closedChefIds.has(k.chefId) && <NotTaking />}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}</ul>
              </>}
              {s.cuisines.length > 0 && <>
                <p className={heading}>Cuisines</p>
                <ul>{s.cuisines.map(c => (
                  <li key={c}>
                    <button type="button" className={row} onClick={() => pickCuisine(c)} data-testid={`suggest-cuisine-${c}`}>
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary"><Globe2 className="w-4 h-4 text-muted-foreground" aria-hidden="true" /></span>
                      <span className="min-w-0 flex-1 text-sm font-semibold">{c}<span className="block text-xs font-normal text-muted-foreground">Show {c} dishes nearby</span></span>
                      <ChevronRight className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
                    </button>
                  </li>
                ))}</ul>
              </>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

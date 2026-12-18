import { z } from "zod/v4";

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const USER_AGENT = "CookNextDoor/1.0 (+https://cooknextdoor.ai)";
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;

export interface GeoResult {
  label: string;
  lat: number;
  lng: number;
}

const GAP_MS = 1100;
const MAX_WAIT_MS = 8000;
let nextStart = 0;
let waiting = 0;
let tail = Promise.resolve();

// Both endpoints share one queue. Hold the turn through response decoding.
function schedule<T>(load: () => Promise<T>): Promise<T> {
  const now = performance.now();
  const deadline = now + MAX_WAIT_MS;
  const busy = new Error("Geocoding queue wait exceeds 8 seconds");
  if (Math.max(nextStart, now) + waiting * GAP_MS > deadline) return Promise.reject(busy);
  waiting++;
  return new Promise<T>((resolve, reject) => {
    const expiry = setTimeout(() => reject(busy), MAX_WAIT_MS);
    tail = tail.then(async () => {
      try {
        if (nextStart > deadline) throw busy;
        while (performance.now() < nextStart) {
          await new Promise(done => setTimeout(done, Math.ceil(nextStart - performance.now())));
        }
        if (performance.now() >= deadline) throw busy;
      } catch (error) {
        reject(error);
        return;
      } finally {
        waiting--;
        clearTimeout(expiry);
      }
      nextStart = performance.now() + GAP_MS;
      try { resolve(await load()); } catch (error) { reject(error); }
    });
  });
}

function cachedLookup<T>() {
  const cache = new Map<string, { at: number; value: T }>();
  const pending = new Map<string, Promise<T>>();
  return (key: string, load: () => Promise<T>): Promise<T> => {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) return Promise.resolve(hit.value);
    const current = pending.get(key);
    if (current) return current;
    cache.delete(key);
    const request = schedule(load).then(value => {
      if (cache.size >= MAX_CACHE_ENTRIES) {
        const oldest = cache.keys().next().value;
        if (oldest !== undefined) cache.delete(oldest);
      }
      cache.set(key, { at: Date.now(), value });
      return value;
    }).finally(() => pending.delete(key));
    pending.set(key, request);
    return request;
  };
}

const search = cachedLookup<GeoResult[]>();
const reverse = cachedLookup<string | null>();

async function lookup(url: string) {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Referer: "https://cooknextdoor.ai", Accept: "application/json", "Accept-Language": "en" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Geocoding service responded with ${res.status}`);
  const data = await res.json();
  if (data && typeof data === "object" && "error" in data) throw new Error("Geocoding service returned an error response");
  return data;
}

const places = z.array(z.object({ display_name: z.string(), lat: z.string(), lon: z.string() }));
const location = z.object({ address: z.record(z.string(), z.string()).optional() });

export function geocodeSearch(query: string): Promise<GeoResult[]> {
  const key = query.trim().toLowerCase();
  if (!key) return Promise.resolve([]);
  return search(key, async () => {
    const url = `${NOMINATIM_URL}?format=jsonv2&limit=5&addressdetails=0&countrycodes=in&viewbox=72.7,19.4,73.2,18.8&q=${encodeURIComponent(key)}`;
    const data = places.safeParse(await lookup(url));
    if (!data.success) throw new Error("Invalid geocoding response");
    return data.data.flatMap(r => {
      const lat = parseFloat(r.lat);
      const lng = parseFloat(r.lon);
      return r.display_name && Number.isFinite(lat) && Number.isFinite(lng)
        ? [{ label: r.display_name, lat, lng }] : [];
    });
  });
}

const NOMINATIM_REVERSE_URL = "https://nominatim.openstreetmap.org/reverse";


type NominatimAddress = Partial<Record<"neighbourhood" | "residential" | "suburb" | "quarter" | "city_district" | "village" | "town" | "city" | "county" | "state_district", string>>;

/** Short "Area, City" name from Nominatim address parts; null when the service names nothing usable. */
export function areaLabelFromAddress(a: NominatimAddress | undefined): string | null {
  if (!a) return null;
  // Municipal wards ("F/N Ward") mean little to customers; prefer the locality name when one exists.
  const suburb = a.suburb && !/\bward\b/i.test(a.suburb) ? a.suburb : undefined;
  const area = suburb || a.neighbourhood || a.residential || a.quarter || a.suburb || a.city_district || a.village || a.town;
  const city = a.city || (area !== a.town ? a.town : undefined) || a.county || a.state_district;
  const parts = [area, city].filter((p, i, all): p is string => !!p && all.indexOf(p) === i);
  return parts.length ? parts.join(", ") : null;
}

/** Names the area at a coordinate. Rounded to ~100 m for caching and so exact positions aren't sent upstream twice. */
export async function geocodeReverse(lat: number, lng: number): Promise<GeoResult | null> {
  const rlat = Math.round(lat * 1000) / 1000;
  const rlng = Math.round(lng * 1000) / 1000;
  const key = `${rlat},${rlng}`;
  const label = await reverse(key, async () => {
    const url = `${NOMINATIM_REVERSE_URL}?format=jsonv2&zoom=16&addressdetails=1&lat=${rlat}&lon=${rlng}`;
    const data = location.safeParse(await lookup(url));
    if (!data.success) throw new Error("Invalid reverse geocoding response");
    return areaLabelFromAddress(data.data.address);
  });
  return label ? { label, lat, lng } : null;
}

const APPROX_OFFSET_DEG = 0.0022;

export function approximateLocation(
  exactLat: number,
  exactLng: number,
  seed: number,
): { approxLat: number; approxLng: number } {
  const angle = ((seed * 137.508) % 360) * (Math.PI / 180);
  return {
    approxLat: exactLat + APPROX_OFFSET_DEG * Math.sin(angle),
    approxLng: exactLng + APPROX_OFFSET_DEG * Math.cos(angle) * 1.4,
  };
}

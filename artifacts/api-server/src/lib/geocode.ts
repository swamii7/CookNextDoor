const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const USER_AGENT = "Cook-Next-Door/1.0 (neighborhood home-chef marketplace)";
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;

export interface GeoResult {
  label: string;
  lat: number;
  lng: number;
}

const cache = new Map<string, { at: number; results: GeoResult[] }>();

export async function geocodeSearch(query: string): Promise<GeoResult[]> {
  const key = query.trim().toLowerCase();
  if (!key) return [];

  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.results;

  const url = `${NOMINATIM_URL}?format=jsonv2&limit=5&addressdetails=0&countrycodes=in&viewbox=72.7,19.4,73.2,18.8&q=${encodeURIComponent(key)}`;
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    throw new Error(`Geocoding service responded with ${res.status}`);
  }

  const data = (await res.json()) as Array<{
    display_name?: string;
    lat?: string;
    lon?: string;
  }>;

  const results: GeoResult[] = data
    .filter((r) => r.display_name && r.lat && r.lon)
    .map((r) => ({
      label: r.display_name!,
      lat: parseFloat(r.lat!),
      lng: parseFloat(r.lon!),
    }))
    .filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng));

  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, { at: Date.now(), results });

  return results;
}

const NOMINATIM_REVERSE_URL = "https://nominatim.openstreetmap.org/reverse";
const reverseCache = new Map<string, { at: number; result: GeoResult | null }>();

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
  const hit = reverseCache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.result;

  const url = `${NOMINATIM_REVERSE_URL}?format=jsonv2&zoom=16&addressdetails=1&lat=${rlat}&lon=${rlng}`;
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json", "Accept-Language": "en" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Geocoding service responded with ${res.status}`);
  const data = (await res.json()) as { address?: NominatimAddress; error?: string };
  const label = data.error ? null : areaLabelFromAddress(data.address);
  const result = label ? { label, lat, lng } : null;

  if (reverseCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = reverseCache.keys().next().value;
    if (oldest !== undefined) reverseCache.delete(oldest);
  }
  reverseCache.set(key, { at: Date.now(), result });
  return result;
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

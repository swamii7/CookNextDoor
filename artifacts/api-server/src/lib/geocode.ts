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

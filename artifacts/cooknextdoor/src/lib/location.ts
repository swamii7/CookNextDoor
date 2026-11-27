import { useSyncExternalStore } from "react";

export interface CustomerLocation {
  lat: number;
  lng: number;
  label: string;
}

const STORAGE_KEY = "cnd_customer_location";
const listeners = new Set<() => void>();
let cached: CustomerLocation | null | undefined;

function readStorage(): CustomerLocation | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      typeof parsed?.lat === "number" &&
      typeof parsed?.lng === "number" &&
      typeof parsed?.label === "string"
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function getSnapshot(): CustomerLocation | null {
  if (cached === undefined) cached = readStorage();
  return cached;
}

export function setCustomerLocation(loc: CustomerLocation | null): void {
  cached = loc;
  try {
    if (loc) localStorage.setItem(STORAGE_KEY, JSON.stringify(loc));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // storage unavailable — keep in-memory value
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useCustomerLocation(): CustomerLocation | null {
  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}

const EARTH_RADIUS_MILES = 3958.8;

export function distanceMiles(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.sqrt(h));
}

export function formatDistance(miles: number): string {
  if (miles < 0.1) return "Nearby";
  const km = miles * KM_PER_MILE;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

export const KM_PER_MILE = 1.609344;
/** Display radius. Internal helpers still work in miles. */
export const NEARBY_RADIUS_KM = 15;
export const NEARBY_RADIUS_MILES = NEARBY_RADIUS_KM / KM_PER_MILE;

/** Mumbai launch defaults (Dadar, central Mumbai). */
export const MUMBAI_CENTER = { lat: 19.0178, lng: 72.8478 };

export function directionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

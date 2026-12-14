import { useSyncExternalStore } from "react";
import { reverseGeocode } from "@workspace/api-client-react";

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

export const CURRENT_LOCATION_LABEL = "Current location";

/** Area name for headings: the first part of the chosen place ("Dadar West, G/N Ward" -> "Dadar West").
 * Null when the place has no real name yet (e.g. an un-named device position). */
export function headingArea(loc: CustomerLocation | null, max = 28): string | null {
  if (!loc) return null;
  const first = loc.label.split(",")[0]?.trim() ?? "";
  if (!first || first === CURRENT_LOCATION_LABEL) return null;
  return first.length > max ? `${first.slice(0, max - 1).trimEnd()}…` : first;
}

/** Reads the device position and saves it, named by reverse geocoding. If naming fails the position is
 * still used, labelled "Current location" rather than a guessed area. */
export function detectCustomerLocation(): Promise<CustomerLocation> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("Location access isn't supported on this device."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        let label = CURRENT_LOCATION_LABEL;
        try { label = (await reverseGeocode({ lat, lng })).label; } catch { /* keep the neutral label */ }
        const loc = { lat, lng, label };
        setCustomerLocation(loc);
        resolve(loc);
      },
      () => reject(new Error("Couldn't get your location. You can type your address instead.")),
      { timeout: 10000 },
    );
  });
}

const AUTO_DETECT_KEY = "cnd_location_auto_detect_tried";

/** Tries device detection once per browser session when no location is saved yet. */
export function autoDetectCustomerLocationOnce(): void {
  try {
    if (getSnapshot() || sessionStorage.getItem(AUTO_DETECT_KEY)) return;
    sessionStorage.setItem(AUTO_DETECT_KEY, "1");
  } catch {
    return;
  }
  detectCustomerLocation().catch(() => { /* customer can still pick a place manually */ });
}

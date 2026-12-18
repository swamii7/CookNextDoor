import { useSyncExternalStore } from 'react';

/**
 * "Browse without signing in": lasts until the app closes, so each launch still opens on
 * sign-in. Signing in or out clears it.
 */
let guest = false;
const listeners = new Set<() => void>();
export function setGuest(value: boolean) {
  if (guest === value) return;
  guest = value;
  listeners.forEach(l => l());
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useGuest = () => useSyncExternalStore(subscribe, () => guest, () => guest);

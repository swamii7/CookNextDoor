import { useEffect, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/** Whether this device has been through the start-up permissions screen. */
const KEY = 'cnd:permissions:intro';
let state = { hydrated: false, done: false };
const subs = new Set<() => void>();
const emit = (next: Partial<typeof state>) => { state = { ...state, ...next }; subs.forEach((f) => f()); };
let hydrating = false;
function hydrate() {
  if (hydrating) return;
  hydrating = true;
  AsyncStorage.getItem(KEY)
    .then((v) => { if (v === '1') emit({ done: true }); })
    .catch(() => {})
    .finally(() => emit({ hydrated: true }));
}

export function finishPermissionsIntro() {
  emit({ done: true });
  AsyncStorage.setItem(KEY, '1').catch(() => {});
}

export function usePermissionsIntro() {
  const snap = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => state, () => state);
  useEffect(() => { hydrate(); }, []);
  return snap;
}

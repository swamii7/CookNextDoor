import { useCallback, useEffect, useSyncExternalStore } from 'react';
import * as Location from 'expo-location';
import { Linking, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CustomerLocation } from '@/lib/location';

export type LocationStatus = 'idle' | 'requesting' | 'granted' | 'denied';

/**
 * Shared, persisted customer location. Nothing is assumed: location stays null
 * until the customer shares device location or picks a place from search.
 */
const KEY = 'cnd_location';
type State = { location: (CustomerLocation & { source?: 'device' | 'manual' }) | null; status: LocationStatus; hydrated: boolean };
let state: State = { location: null, status: 'idle', hydrated: false };
const subs = new Set<() => void>();
const emit = (next: Partial<State>) => {
  state = { ...state, ...next };
  subs.forEach((f) => f());
};
let hydrating = false;
function hydrate() {
  if (hydrating) return;
  hydrating = true;
  AsyncStorage.getItem(KEY)
    .then((raw) => {
      if (!raw || state.location) return;
      const p = JSON.parse(raw);
      if (p && typeof p.lat === 'number' && typeof p.lng === 'number') emit({ location: p });
    })
    .catch(() => {})
    .finally(() => emit({ hydrated: true }));
}
function persist(loc: State['location']) {
  if (loc) AsyncStorage.setItem(KEY, JSON.stringify(loc)).catch(() => {});
  else AsyncStorage.removeItem(KEY).catch(() => {});
}

export function setCustomerLocation(loc: State['location']) {
  emit({ location: loc, status: loc ? 'granted' : 'idle' });
  persist(loc);
}

export function useCustomerLocation() {
  const snap = useSyncExternalStore(
    (f) => { subs.add(f); return () => { subs.delete(f); }; },
    () => state,
    () => state,
  );
  useEffect(() => { hydrate(); }, []);

  const requestLocation = useCallback(async () => {
    emit({ status: 'requesting' });
    try {
      if (Platform.OS === 'web') {
        if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
          navigator.geolocation.getCurrentPosition(
            (pos) => setCustomerLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude, label: 'Current location', source: 'device' }),
            () => emit({ status: 'denied' }),
            { timeout: 10000 },
          );
        } else emit({ status: 'denied' });
        return;
      }
      const { status: existing, canAskAgain } = await Location.getForegroundPermissionsAsync();
      let final = existing;
      if (existing !== 'granted' && canAskAgain) final = (await Location.requestForegroundPermissionsAsync()).status;
      if (final !== 'granted') return emit({ status: 'denied' });
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setCustomerLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude, label: 'Current location', source: 'device' });
    } catch {
      emit({ status: 'denied' });
    }
  }, []);

  const openSettings = useCallback(() => {
    if (Platform.OS !== 'web') Linking.openSettings().catch(() => {});
  }, []);

  return {
    location: snap.location,
    status: snap.status,
    hydrated: snap.hydrated,
    requestLocation,
    openSettings,
    setLocation: setCustomerLocation,
  };
}

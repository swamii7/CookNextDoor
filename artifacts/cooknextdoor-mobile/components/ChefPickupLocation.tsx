import React, { useState } from 'react';
import { View } from 'react-native';
import * as Location from 'expo-location';
import { searchLocations, type GeoResult } from '@workspace/api-client-react';
import CustomerMap from './CustomerMap';
import { Btn, Card, ErrorBox, Field, P } from './kit';
import { errorText } from '@/lib/market';

export type PickupPin = { lat: number; lng: number };

/** A candidate is never saved until the cook explicitly confirms it. */
export function ChefPickupLocation({ address, onAddressChange, pin, onConfirm }: {
  address: string; onAddressChange: (value: string) => void;
  pin: PickupPin | null; onConfirm: (pin: PickupPin | null) => void;
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeoResult[]>([]);
  const [candidate, setCandidate] = useState<PickupPin | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);
  const choose = (point: PickupPin) => { setCandidate(point); onConfirm(null); };
  const search = async () => {
    setBusy(true); setError(''); setResults([]); setSearched(false);
    try { setResults(await searchLocations({ q: query.trim() })); setSearched(true); }
    catch (e) { setError(errorText(e, 'Address search failed. Try again.')); }
    finally { setBusy(false); }
  };
  const locate = async () => {
    setBusy(true); setError('');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') throw new Error('Location permission denied. Search for your pickup address instead.');
      const result = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      choose({ lat: result.coords.latitude, lng: result.coords.longitude });
    } catch (e) { setError(errorText(e, 'Could not get your location. Search for the address instead.')); }
    finally { setBusy(false); }
  };
  const shown = candidate ?? pin;
  return <Card>
    <Field label="Search pickup address" value={query} onChangeText={setQuery} placeholder="Street, area and city" testID="pickup-search" />
    <Btn label="Search addresses" onPress={() => void search()} disabled={query.trim().length < 3 || busy} />
    {results.map((r, i) => <Btn key={`${r.lat}:${r.lng}:${i}`} label={r.label} variant="ghost" onPress={() => { choose(r); onAddressChange(r.label.slice(0, 200)); setResults([]); setSearched(false); }} />)}
    {searched && results.length === 0 ? <P muted>No matching addresses. Try a nearby landmark or use your location.</P> : null}
    <Btn label={busy ? 'Locating / searching…' : 'Use current location'} variant="outline" disabled={busy} onPress={() => void locate()} />
    <Field label="Exact pickup address (shared after acceptance)" value={address} maxLength={200} multiline onChangeText={(v) => { onAddressChange(v); onConfirm(null); if (pin) setCandidate(pin); }} />
    {shown ? <>
      <View style={{ height: 220, marginVertical: 10 }}><CustomerMap key={`${shown.lat}:${shown.lng}`} markers={[]} userLocation={shown} /></View>
      <P muted>Pickup pin: {shown.lat.toFixed(5)}, {shown.lng.toFixed(5)}</P>
      <P muted>Check the map and exact address before confirming. Search again if the pin is not at your kitchen.</P>
      <Btn label={pin ? 'Pickup location confirmed' : 'Confirm pickup address and pin'} variant="outline" disabled={address.trim().length < 5 || !!pin} onPress={() => { onConfirm(shown); setCandidate(null); }} testID="confirm-pickup-pin" />
    </> : <P muted>Search for your kitchen or share its current location, then confirm the map pin.</P>}
    {error ? <ErrorBox message={error} /> : null}
  </Card>;
}

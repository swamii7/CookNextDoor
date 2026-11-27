import React, { useState } from 'react';
import { View } from 'react-native';
import { useAuth } from '@/lib/auth';
import { useQueryClient } from '@tanstack/react-query';
import { useListMarketAddresses, getListMarketAddressesQueryKey, useAddMarketAddress, useEditMarketAddress, useDeleteMarketAddress, useSearchLocations, MarketAddressInputLabel, type MarketAddress, type GeoResult } from '@workspace/api-client-react';
import { CustomerGate, CustomerScreen } from '@/components/CustomerScreen';
import { Btn, Card, Check, Chip, ErrorBox, Field, H, P, Skeleton } from '@/components/kit';
import CustomerMap from '@/components/CustomerMap';
import { useCustomerLocation } from '@/hooks/useCustomerLocation';
import { errorText } from '@/lib/market';

export default function Addresses() { return <CustomerGate><AddressBook /></CustomerGate>; }
function AddressBook() {
  const { userId } = useAuth();
  const qc = useQueryClient();
  const location = useCustomerLocation();
  const q = useListMarketAddresses({ query: { queryKey: [...getListMarketAddressesQueryKey(), userId] } });
  const del = useDeleteMarketAddress();
  const [editing, setEditing] = useState<MarketAddress | 'new' | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const refresh = () => { void qc.invalidateQueries({ queryKey: getListMarketAddressesQueryKey() }); };
  return <CustomerScreen><H>Saved places</H><P muted>Save a location for pickup-distance checks at checkout.</P>
    {err ? <ErrorBox message={err} /> : null}
    {editing ? <AddressForm key={editing === 'new' ? 'new' : editing.id} initial={editing === 'new' ? null : editing} done={() => { setEditing(null); refresh(); }} cancel={() => setEditing(null)} /> : <Btn label="Add place" onPress={() => setEditing('new')} />}
    {q.isLoading ? <Skeleton /> : q.isError ? <ErrorBox message={errorText(q.error)} onRetry={() => void q.refetch()} /> : !q.data?.length ? <P>No saved places yet.</P> : q.data.map(a => <Card key={a.id}>
      <H size={17}>{a.label}</H><P>{a.address}</P>
      <Btn label="Use for nearby kitchens" variant="outline" onPress={() => location.setLocation({ lat: a.lat, lng: a.lng, label: a.address, source: 'manual' })} />
      <Btn label="Edit" variant="outline" onPress={() => setEditing(a)} />
      {deleting === a.id ? <><P>Remove this saved place? Existing orders are unchanged.</P>
        <Btn label="Confirm removal" variant="danger" loading={del.isPending} onPress={() => del.mutate({ id: a.id }, { onSuccess: () => { setDeleting(null); refresh(); }, onError: e => setErr(errorText(e)) })} />
        <Btn label="Keep place" variant="ghost" onPress={() => setDeleting(null)} /></> : <Btn label="Remove" variant="ghost" onPress={() => setDeleting(a.id)} />}
    </Card>)}
  </CustomerScreen>;
}
function AddressForm({ initial, done, cancel }: { initial: MarketAddress | null; done: () => void; cancel: () => void }) {
  const [label, setLabel] = useState<MarketAddressInputLabel>((initial?.label as MarketAddressInputLabel) ?? 'Home');
  const [address, setAddress] = useState(initial?.address ?? '');
  const [search, setSearch] = useState('');
  const [pin, setPin] = useState<GeoResult | null>(initial ? { label: initial.address, lat: initial.lat, lng: initial.lng } : null);
  const [confirmed, setConfirmed] = useState(false);
  const [err, setErr] = useState('');
  const here = useCustomerLocation();
  const results = useSearchLocations({ q: search }, { query: { enabled: search.trim().length >= 3 } });
  const add = useAddMarketAddress();
  const edit = useEditMarketAddress();
  const pick = (p: GeoResult) => { setPin(p); setAddress(p.label); setSearch(''); setConfirmed(false); };
  return <Card><H size={17}>{initial ? 'Edit place' : 'New place'}</H>
    <View style={{ flexDirection: 'row' }}>{Object.values(MarketAddressInputLabel).map(l => <Chip key={l} label={l} active={label === l} onPress={() => setLabel(l)} />)}</View>
    <Field label="Search for a building or road" value={search} onChangeText={setSearch} />
    {search.length >= 3 ? results.isFetching ? <Skeleton h={40} /> : results.isError ? <ErrorBox message="Address search failed." onRetry={() => void results.refetch()} /> : results.data?.length ? results.data.map((p, i) => <Btn key={i} label={p.label} variant="outline" onPress={() => pick(p)} />) : <P>No matching places. Try a nearby road.</P> : null}
    <Btn label={here.status === 'requesting' ? 'Locating…' : 'Locate me'} variant="outline" onPress={() => void here.requestLocation()} />
    {here.status === 'denied' ? <P>Location access unavailable. Search for your address instead.</P> : null}
    {here.location ? <Btn label="Use selected location" variant="ghost" onPress={() => { setPin({ ...here.location!, label: here.location!.label ?? 'Current location' }); setConfirmed(false); }} /> : null}
    <Field label="Flat, building and road" value={address} onChangeText={v => { setAddress(v); setConfirmed(false); }} maxLength={500} multiline />
    {pin ? <><CustomerMap key={`${pin.lat}:${pin.lng}`} markers={[]} userLocation={pin} /><P muted>Pin: {pin.lat.toFixed(5)}, {pin.lng.toFixed(5)}</P>
      <Check checked={confirmed} onToggle={() => setConfirmed(v => !v)}><P>The pin and address identify my building.</P></Check></> : null}
    {err ? <ErrorBox message={err} /> : null}
    <Btn label="Save place" loading={add.isPending || edit.isPending} onPress={() => {
      if (!pin || !confirmed || address.trim().length < 5) return setErr('Choose a location, add your address and confirm the pin.');
      const data = { label, address: address.trim(), lat: pin.lat, lng: pin.lng };
      const options = { onSuccess: done, onError: (e: unknown) => setErr(errorText(e)) };
      if (initial) edit.mutate({ id: initial.id, data }, options); else add.mutate({ data }, options);
    }} /><Btn label="Cancel" variant="ghost" onPress={cancel} />
  </Card>;
}

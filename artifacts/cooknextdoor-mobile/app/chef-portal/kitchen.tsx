import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { getGetChefProfileQueryKey, useGetChefProfile, useUpdateChefProfile } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { ChefPickupLocation } from '@/components/ChefPickupLocation';
import { normalizePhoneE164, PHONE_ERROR } from '@/lib/parity';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { Btn, Card, ErrorBox, Field, H, P, Skeleton } from '@/components/kit';
import { errorText } from '@/lib/market';
import { useChefId } from '@/context/ChefPortalContext';

export default function KitchenProfile() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { chefId } = useChefId();
  const q = useGetChefProfile(chefId, { query: { queryKey: getGetChefProfileQueryKey(chefId) } });
  const save = useUpdateChefProfile();
  const [f, setF] = useState({ name: '', kitchenName: '', tagline: '', bio: '', address: '', pickupArea: '', pickupInstructions: '', phone: '' });
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const init = useRef(false);

  useEffect(() => {
    const d = q.data;
    if (!d || init.current) return;
    init.current = true;
    setF({ name: d.name ?? '', kitchenName: d.kitchenName ?? '', tagline: d.tagline ?? '', bio: d.bio ?? '', address: d.address, pickupArea: d.pickupArea, pickupInstructions: d.pickupInstructions, phone: d.phone });
    if (d.lat != null && d.lng != null) setPos({ lat: d.lat, lng: d.lng });
  }, [q.data]);

  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const submit = () => {
    setErr(''); setMsg('');
    if (!f.address.trim()) return setErr('Add your pickup address.');
    if (!pos) return setErr('Search for your pickup address or use your location, then confirm the map pin.');
    const phone = normalizePhoneE164(f.phone);
    if (phone === null) return setErr(PHONE_ERROR);
    save.mutate({ id: chefId, data: { ...f, phone, address: f.address.trim(), lat: pos.lat, lng: pos.lng } }, {
      onSuccess: (d) => {
        qc.setQueryData(getGetChefProfileQueryKey(chefId), d);
        void qc.invalidateQueries({ predicate: (x) => typeof x.queryKey[0] === 'string' && /^\/api\/(chefs|dishes)/.test(x.queryKey[0] as string) });
        setMsg('Kitchen profile saved.');
      },
      onError: (e) => setErr(errorText(e, "Couldn't save the profile.")),
    });
  };

  if (q.isLoading) return <View style={{ padding: 16, flex: 1, backgroundColor: c.background }}><Skeleton h={200} /><Skeleton h={300} /></View>;
  if (q.isError) return <View style={{ padding: 16, flex: 1, backgroundColor: c.background }}><ErrorBox message="Couldn't load your profile." onRetry={() => void q.refetch()} /></View>;

  return (
    <KeyboardAwareScrollViewCompat style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
      <ChefPickupLocation address={f.address} onAddressChange={set('address')} pin={pos} onConfirm={setPos} />
      <Field label="Area shown publicly" value={f.pickupArea} onChangeText={set('pickupArea')} placeholder="Dadar West" />
      <Field label="Pickup instructions" value={f.pickupInstructions} onChangeText={set('pickupInstructions')} multiline />
      <Field label="Phone" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
      <Field label="Your name" value={f.name} onChangeText={set('name')} />
      <Field label="Kitchen name" value={f.kitchenName} onChangeText={set('kitchenName')} />
      <Field label="Tagline" value={f.tagline} onChangeText={set('tagline')} />
      <Field label="About your cooking" value={f.bio} onChangeText={set('bio')} multiline />
      {err ? <ErrorBox message={err} /> : null}
      {msg ? <Card tone="shelf"><P>{msg}</P></Card> : null}
      <Btn label="Save profile" onPress={submit} loading={save.isPending} testID="button-save-profile" />
    </KeyboardAwareScrollViewCompat>
  );
}

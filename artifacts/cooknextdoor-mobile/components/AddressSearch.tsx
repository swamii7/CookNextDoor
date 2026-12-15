import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { getSearchLocationsQueryKey, useSearchLocations, type GeoResult } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { ErrorBox, P, Skeleton } from '@/components/kit';

/** Never auto-fetch while typing, on focus, or when connectivity returns. */
export function AddressSearch({ value, onChange, onPick, label = 'Pickup address', place = false }: {
  value: string;
  onChange: (v: string) => void;
  onPick: (r: GeoResult) => void;
  label?: string;
  place?: boolean;
}) {
  const c = useColors();
  const [submitted, setSubmitted] = useState('');
  const q = value.trim();
  const params = { q };
  const r = useSearchLocations(params, {
    query: { queryKey: getSearchLocationsQueryKey(params), enabled: false, retry: false },
  });
  const submit = () => {
    if (q.length < 3 || r.isFetching) return;
    setSubmitted(q);
    void r.refetch();
  };
  const show = q.length >= 3 && submitted === q;
  const kind = place ? 'place' : 'address';
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 13, color: c.foreground, marginBottom: 6 }}>{label}</Text> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: c.border, backgroundColor: c.card, borderRadius: 12, paddingHorizontal: 10 }}>
        <TextInput value={value} onChangeText={v => { setSubmitted(''); onChange(v); }}
          placeholder={place ? 'Bandra West, Mumbai' : 'Search building, street, area'} placeholderTextColor={c.mutedForeground}
          autoCorrect={false} returnKeyType="search" onSubmitEditing={submit}
          style={{ flex: 1, paddingVertical: 10, color: c.foreground, fontFamily: 'Inter_400Regular' }} testID={`input-${kind}-search`} />
        <Pressable accessibilityLabel="Search" accessibilityRole="button" testID={`button-${kind}-search`}
          disabled={q.length < 3 || r.isFetching} onPress={submit} style={{ padding: 12 }}>
          <Feather name="search" size={20} color={q.length < 3 ? c.mutedForeground : c.primary} />
        </Pressable>
      </View>
      {value && q.length < 3 ? <P muted size={12}>Type at least 3 characters.</P> : null}
      {show ? (r.isFetching ? <Skeleton h={40} style={{ marginTop: 6 }} />
        : r.isError ? <ErrorBox message={place ? 'Place search failed.' : 'Address search failed.'} onRetry={submit} />
        : !r.data?.length ? <P muted size={12}>{place ? `No places found for "${q}".` : 'No matches. Try a nearby landmark.'}</P>
        : r.data.map((x, i) => (
          <Pressable key={`${x.lat},${x.lng},${i}`} onPress={() => { setSubmitted(''); onPick(x); }} testID={`${kind}-result-${i}`}
            style={{ flexDirection: 'row', gap: 8, paddingVertical: 10, borderBottomWidth: 1, borderColor: c.border }}>
            <Feather name="map-pin" size={14} color={c.primary} />
            <Text style={{ flex: 1, color: c.foreground, fontFamily: 'Inter_400Regular' }}>{x.label}</Text>
          </Pressable>
        ))) : null}
    </View>
  );
}

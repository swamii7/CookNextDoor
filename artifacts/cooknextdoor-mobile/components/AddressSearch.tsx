import React, { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { getSearchLocationsQueryKey, useSearchLocations } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { ErrorBox, P, Skeleton } from '@/components/kit';

/** Address field wired to the shared geo search (useSearchLocations), like the website chef AddressSearch. */
export function AddressSearch({ value, onChange, onPick, label = 'Pickup address' }: {
  value: string; onChange: (v: string) => void; onPick: (r: { label: string; lat: number; lng: number }) => void; label?: string;
}) {
  const c = useColors();
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState(value);
  useEffect(() => { const t = setTimeout(() => setQ(value.trim()), 400); return () => clearTimeout(t); }, [value]);
  const params = { q };
  const r = useSearchLocations(params, { query: { queryKey: getSearchLocationsQueryKey(params), enabled: q.length >= 3 && q !== picked.trim() } });
  const show = q.length >= 3 && q !== picked.trim();
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 13, color: c.foreground, marginBottom: 6 }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: c.border, backgroundColor: c.card, borderRadius: 12, paddingHorizontal: 10 }}>
        <Feather name="search" size={15} color={c.mutedForeground} />
        <TextInput value={value} onChangeText={onChange} placeholder="Search building, street, area" placeholderTextColor={c.mutedForeground} multiline
          style={{ flex: 1, paddingVertical: 10, color: c.foreground, fontFamily: 'Inter_400Regular' }} testID="input-address-search" />
      </View>
      {show ? (r.isLoading ? <Skeleton h={40} style={{ marginTop: 6 }} />
        : r.isError ? <ErrorBox message="Address search failed." onRetry={() => void r.refetch()} />
        : (r.data ?? []).length === 0 ? <P muted size={12}>No matches. Try a nearby landmark.</P>
        : (r.data ?? []).slice(0, 6).map((x, i) => (
          <Pressable key={`${x.lat},${x.lng},${i}`} onPress={() => { setPicked(x.label); onPick(x); }} testID={`address-result-${i}`}
            style={{ flexDirection: 'row', gap: 8, paddingVertical: 10, borderBottomWidth: 1, borderColor: c.border }}>
            <Feather name="map-pin" size={14} color={c.primary} />
            <Text style={{ flex: 1, color: c.foreground, fontFamily: 'Inter_400Regular' }}>{x.label}</Text>
          </Pressable>
        ))) : null}
    </View>
  );
}

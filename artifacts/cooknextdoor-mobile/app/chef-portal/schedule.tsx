import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { getGetKitchenAvailabilityQueryKey, getListKitchenSlotsQueryKey, useGetKitchenAvailability, useSaveKitchenSettings, type KitchenSettings } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { Btn, Card, Chip, ErrorBox, Field, H, P, Skeleton } from '@/components/kit';
import { errorText, WEEKDAYS } from '@/lib/market';
import { useChefId } from '@/context/ChefPortalContext';
import { ChefDateTimeField, validCalendarDate } from '@/components/ChefDateTimeField';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export default function Schedule() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { chefId } = useChefId();
  const q = useGetKitchenAvailability(chefId, { query: { queryKey: getGetKitchenAvailabilityQueryKey(chefId) } });
  const save = useSaveKitchenSettings();
  const [s, setS] = useState<KitchenSettings | null>(null);
  const [num, setNum] = useState({ slotMinutes: '', slotCapacity: '', dailyLimit: '' });
  const [holiday, setHoliday] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const init = useRef(false);

  useEffect(() => {
    const d = q.data?.settings;
    if (!d || init.current) return;
    init.current = true;
    setS(d);
    setNum({ slotMinutes: String(d.slotMinutes), slotCapacity: String(d.slotCapacity), dailyLimit: String(d.dailyLimit) });
  }, [q.data]);

  if (q.isLoading || (!s && !q.isError)) return <View style={{ padding: 16, flex: 1, backgroundColor: c.background }}><Skeleton h={140} /><Skeleton h={220} /></View>;
  if (q.isError || !s) return <View style={{ padding: 16, flex: 1, backgroundColor: c.background }}><ErrorBox message="Couldn't load your schedule." onRetry={() => void q.refetch()} /></View>;

  const submit = () => {
    setErr(''); setMsg('');
    if (!HHMM.test(s.opensAt) || !HHMM.test(s.closesAt)) return setErr('Use 24-hour times like 09:00 and 21:30.');
    if (s.opensAt >= s.closesAt) return setErr('Closing time must be after opening time.');
    const data: KitchenSettings = { ...s, slotMinutes: Number(num.slotMinutes), slotCapacity: Number(num.slotCapacity), dailyLimit: Number(num.dailyLimit) };
    if ([data.slotMinutes, data.slotCapacity, data.dailyLimit].some((n) => !Number.isInteger(n) || n < 0)) return setErr('Slot length, capacity and daily limit must be whole numbers.');
    save.mutate({ id: chefId, data }, {
      onSuccess: (d) => {
        setS(d);
        void qc.invalidateQueries({ queryKey: getGetKitchenAvailabilityQueryKey(chefId) });
        void qc.invalidateQueries({ queryKey: getListKitchenSlotsQueryKey(chefId) });
        setMsg('Availability saved. Customers see the new pickup windows right away.');
      },
      onError: (e) => setErr(errorText(e, "Couldn't save availability.")),
    });
  };
  const addHoliday = () => {
    if (!validCalendarDate(holiday)) return setErr('Choose a valid holiday date.');
    if (!s.holidays.includes(holiday)) setS({ ...s, holidays: [...s.holidays, holiday].sort() });
    setHoliday(''); setErr('');
  };

  return (
    <KeyboardAwareScrollViewCompat style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
      <Card tone={s.paused ? 'muted' : 'shelf'} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}><H size={16}>{s.paused ? 'Ordering paused' : 'Taking orders'}</H><P muted size={12}>Pause stops new test orders immediately.</P></View>
        <Switch value={!s.paused} onValueChange={(v) => setS({ ...s, paused: !v })} trackColor={{ true: c.heading, false: c.border }} testID="switch-paused" />
      </Card>
      <H size={16}>Open days</H>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 10 }}>
        {WEEKDAYS.map((d, i) => <Chip key={d} label={d} active={s.openDays.includes(i)} onPress={() => setS({ ...s, openDays: s.openDays.includes(i) ? s.openDays.filter((x) => x !== i) : [...s.openDays, i].sort() })} />)}
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><ChefDateTimeField label="Opens (IST)" value={s.opensAt} onChange={(v) => setS({ ...s, opensAt: v })} mode="time" /></View>
        <View style={{ flex: 1 }}><ChefDateTimeField label="Closes (IST)" value={s.closesAt} onChange={(v) => setS({ ...s, closesAt: v })} mode="time" /></View>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><Field label="Slot minutes" value={num.slotMinutes} onChangeText={(v) => setNum({ ...num, slotMinutes: v })} keyboardType="number-pad" /></View>
        <View style={{ flex: 1 }}><Field label="Portions per slot" value={num.slotCapacity} onChangeText={(v) => setNum({ ...num, slotCapacity: v })} keyboardType="number-pad" /></View>
      </View>
      <Field label="Daily portion limit" value={num.dailyLimit} onChangeText={(v) => setNum({ ...num, dailyLimit: v })} keyboardType="number-pad" />
      <H size={16}>Holidays</H>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end', marginTop: 8 }}>
        <View style={{ flex: 1 }}><ChefDateTimeField label="Holiday date" value={holiday} onChange={setHoliday} /></View>
        <Btn label="Add" variant="outline" onPress={addHoliday} style={{ marginBottom: 12 }} />
      </View>
      {s.holidays.map((h) => (
        <View key={h} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
          <Text style={{ color: c.foreground, fontFamily: 'Inter_500Medium' }}>{h}</Text>
          <Pressable onPress={() => setS({ ...s, holidays: s.holidays.filter((x) => x !== h) })} hitSlop={8}><Feather name="x" size={16} color={c.destructive} /></Pressable>
        </View>
      ))}
      {err ? <ErrorBox message={err} /> : null}
      {msg ? <Card tone="shelf"><P>{msg}</P></Card> : null}
      <Btn label="Save availability" onPress={submit} loading={save.isPending} testID="button-save-schedule" style={{ marginTop: 8 }} />
    </KeyboardAwareScrollViewCompat>
  );
}

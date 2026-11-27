import React, { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { Btn, Chip, H, P } from './kit';
import { istDateKey } from '@/lib/market';

export function validCalendarDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

/** Calendar dates and clock times stay literal IST values, independent of device timezone. */
export function ChefDateTimeField({ label, value, onChange, mode = 'date' }: {
  label: string; value: string; onChange: (v: string) => void; mode?: 'date' | 'time';
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(istDateKey(new Date()).slice(0, 7));
  const [hour, setHour] = useState('09');
  const [minute, setMinute] = useState('00');
  const [year, mo] = month.split('-').map(Number);
  const days = new Date(Date.UTC(year, mo, 0)).getUTCDate();
  const offset = new Date(Date.UTC(year, mo - 1, 1)).getUTCDay();
  const shiftMonth = (delta: number) => setMonth(new Date(Date.UTC(year, mo - 1 + delta, 1)).toISOString().slice(0, 7));
  const show = () => {
    setMonth((validCalendarDate(value) ? value : istDateKey(new Date())).slice(0, 7));
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
    setHour(match?.[1] ?? '09'); setMinute(match?.[2] ?? '00'); setOpen(true);
  };
  return <View style={{ marginBottom: 12 }}>
    <P bold size={13}>{label}</P>
    <Btn label={value || (mode === 'date' ? 'Choose date' : 'Choose time')} variant="outline" icon={mode === 'date' ? 'calendar' : 'clock'} onPress={show} />
    <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
      <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 20, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }}>
        <H>{label}</H><P muted>India Standard Time (IST)</P>
        {mode === 'date' ? <>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 16 }}>
            <Btn label="Previous" variant="ghost" onPress={() => shiftMonth(-1)} /><H size={18}>{month}</H><Btn label="Next" variant="ghost" onPress={() => shiftMonth(1)} />
          </View>
          <View style={{ flexDirection: 'row' }}>{['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => <View key={d} style={{ width: '14.28%', alignItems: 'center' }}><P muted>{d}</P></View>)}</View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {Array.from({ length: offset }, (_, i) => <View key={`space-${i}`} style={{ width: '14.28%' }} />)}
            {Array.from({ length: days }, (_, i) => {
              const date = `${month}-${String(i + 1).padStart(2, '0')}`;
              return <View key={date} style={{ width: '14.28%', paddingVertical: 3 }}><Btn label={String(i + 1)} variant={date === value ? 'primary' : 'ghost'} onPress={() => { onChange(date); setOpen(false); }} style={{ paddingHorizontal: 0 }} /></View>;
            })}
          </View>
          <Btn label="Today" variant="outline" onPress={() => { onChange(istDateKey(new Date())); setOpen(false); }} />
        </> : <>
          <P bold>Hour</P><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 12 }}>
            {Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map(h => <Chip key={h} label={h} active={hour === h} onPress={() => setHour(h)} />)}
          </View>
          <P bold>Minute</P><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 12 }}>
            {Array.from(new Set([minute, '00', '15', '30', '45'])).sort().map(m => <Chip key={m} label={m} active={minute === m} onPress={() => setMinute(m)} />)}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
            <Btn label="−1 minute" variant="outline" onPress={() => setMinute(String((Number(minute) + 59) % 60).padStart(2, '0'))} />
            <Btn label="+1 minute" variant="outline" onPress={() => setMinute(String((Number(minute) + 1) % 60).padStart(2, '0'))} />
          </View>
          <Btn label={`Set ${hour}:${minute} IST`} onPress={() => { onChange(`${hour}:${minute}`); setOpen(false); }} />
        </>}
        <Btn label="Cancel" variant="ghost" onPress={() => setOpen(false)} />
      </ScrollView>
    </Modal>
  </View>;
}

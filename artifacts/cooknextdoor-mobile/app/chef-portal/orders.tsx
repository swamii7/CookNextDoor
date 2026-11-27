import React, { useState } from 'react';
import { FlatList, Linking, Pressable, RefreshControl, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetTestAnalyticsQueryKey, getGetTestOrderQueryKey, getListKitchenSlotsQueryKey, getListTestOrdersQueryKey,
  useChangeTestOrder, useListTestOrders, type TestOrder, type TestOrderChangeStatus,
} from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { Btn, Card, Chip, Empty, ErrorBox, H, P, Skeleton, StatusPill, TestBanner } from '@/components/kit';
import { CHEF_NEXT, errorText, inr, isOpenOrder, istDateTime, STATUS_LABEL } from '@/lib/market';

export default function ChefOrders() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<'open' | 'past'>('open');
  const p = { role: 'chef', limit: 50 };
  const q = useListTestOrders(p, { query: { queryKey: getListTestOrdersQueryKey(p), refetchInterval: 15_000 } });
  const list = (q.data?.items ?? []).filter((o) => (tab === 'open' ? isOpenOrder(o) : !isOpenOrder(o)))
    .sort((a, b) => (tab === 'open' ? Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt) : Date.parse(b.scheduledAt) - Date.parse(a.scheduledAt)));
  return (
    <FlatList
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32 }}
      data={list}
      keyExtractor={(o) => String(o.id)}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={c.primary} />}
      ListHeaderComponent={
        <View style={{ marginBottom: 12 }}>
          <TestBanner title="Test orders" body="Do not collect payment. Customers prefer cash or UPI only as a test note." />
          <View style={{ flexDirection: 'row' }}>
            <Chip label="Open" active={tab === 'open'} onPress={() => setTab('open')} testID="tab-open" />
            <Chip label="Past" active={tab === 'past'} onPress={() => setTab('past')} testID="tab-past" />
          </View>
        </View>
      }
      ListEmptyComponent={q.isLoading ? <><Skeleton h={140} /><Skeleton h={140} /></>
        : q.isError ? <ErrorBox message="Couldn't load orders." onRetry={() => void q.refetch()} />
        : <Empty icon="inbox" title={tab === 'open' ? 'No open orders' : 'No past orders'} body="New test orders appear here automatically." />}
      renderItem={({ item }) => <OrderCard o={item} onFail={() => void q.refetch()} />}
    />
  );
}

function OrderCard({ o, onFail }: { o: TestOrder; onFail: () => void }) {
  const c = useColors();
  const qc = useQueryClient();
  const change = useChangeTestOrder();
  const [prep, setPrep] = useState(String(o.prepMinutes));
  const [mode, setMode] = useState<'declined' | 'cancelled' | null>(null);
  const [reason, setReason] = useState('');
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const next = CHEF_NEXT[o.status];
  const canDecline = o.status === 'new';
  const canCancel = ['new', 'accepted', 'cooking'].includes(o.status);

  const send = (status: TestOrderChangeStatus, why: string, ok: string) => {
    setErr(''); setMsg('');
    const pm = Math.max(1, Math.min(1440, Number(prep) || o.prepMinutes));
    change.mutate({ id: o.id, data: { status, reason: why, prepMinutes: pm } }, {
      onSuccess: (u) => {
        qc.setQueryData(getGetTestOrderQueryKey(o.id), u);
        void qc.invalidateQueries({ queryKey: getListTestOrdersQueryKey() });
        void qc.invalidateQueries({ queryKey: getGetTestAnalyticsQueryKey() });
        void qc.invalidateQueries({ queryKey: getListKitchenSlotsQueryKey(o.chefId) });
        setMode(null); setReason(''); setMsg(ok);
      },
      onError: (e) => { setErr(errorText(e, 'Update failed.')); onFail(); },
    });
  };

  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <H size={16}>{o.customerName} · #{o.id}</H>
          <P muted size={13}>Pickup {istDateTime(o.scheduledAt)} IST</P>
          {o.phone ? <Pressable onPress={() => void Linking.openURL(`tel:${o.phone}`)}><Text style={{ color: c.heading, fontFamily: 'Inter_600SemiBold', fontSize: 13 }}>Call {o.phone}</Text></Pressable> : null}
        </View>
        <View style={{ alignItems: 'flex-end' }}><StatusPill status={o.status} /><P bold>{inr(o.subtotal)}</P><P muted size={10}>food value · test</P></View>
      </View>
      {o.items.map((i) => <P key={i.dishId} size={14}>{i.quantity} x {i.name}</P>)}
      <P muted size={12}>Payment preference: {o.paymentPreference === 'upi' ? 'UPI' : 'Cash at pickup'} · Test only, do not collect payment</P>
      {o.instructions ? <View style={{ backgroundColor: c.secondary, borderRadius: 8, padding: 8, marginTop: 6 }}><P size={13}>Instructions: {o.instructions}</P></View> : null}
      {next ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
          <P size={13}>Prep (min)</P>
          <TextInput value={prep} onChangeText={(v) => setPrep(v.replace(/\D/g, ''))} keyboardType="number-pad" testID={`input-prep-${o.id}`}
            style={{ borderWidth: 1, borderColor: c.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, minWidth: 60, color: c.foreground, fontFamily: 'Inter_500Medium' }} />
          {Number(prep) !== o.prepMinutes && o.status !== 'new' ? <Btn label="Update estimate" variant="outline" onPress={() => send(o.status as TestOrderChangeStatus, 'Preparation estimate updated', 'Prep time updated')} testID={`button-update-prep-${o.id}`} /> : null}
        </View>
      ) : null}
      {mode ? (
        <View style={{ marginTop: 10, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: c.destructive }}>
          <TextInput value={reason} onChangeText={setReason} maxLength={500} placeholder={mode === 'declined' ? 'Reason for declining (customer sees this)' : 'Reason for cancelling (customer sees this)'}
            placeholderTextColor={c.mutedForeground} testID={`input-reason-${o.id}`}
            style={{ borderWidth: 1, borderColor: c.border, borderRadius: 8, padding: 10, color: c.foreground, fontFamily: 'Inter_400Regular' }} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <Btn label="Back" variant="outline" onPress={() => setMode(null)} style={{ flex: 1 }} />
            <Btn label={`Confirm ${mode === 'declined' ? 'decline' : 'cancel'}`} variant="danger" loading={change.isPending} style={{ flex: 1 }} testID={`button-confirm-${mode}-${o.id}`}
              onPress={() => (reason.trim().length >= 3 ? send(mode, reason.trim(), mode === 'declined' ? 'Order declined' : 'Order cancelled') : setErr('Add a reason the customer will see (3+ characters).'))} />
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          {canDecline ? <Btn label="Decline" variant="outline" onPress={() => setMode('declined')} testID={`button-decline-${o.id}`} /> : null}
          {canCancel && !canDecline ? <Btn label="Cancel" variant="outline" onPress={() => setMode('cancelled')} testID={`button-cancel-${o.id}`} /> : null}
          {next ? <Btn label={next.label} variant="olive" onPress={() => send(next.status, '', `Marked ${STATUS_LABEL[next.status].toLowerCase()}`)} loading={change.isPending} style={{ flex: 1 }} testID={`button-advance-${o.id}`} /> : null}
        </View>
      )}
      {err ? <ErrorBox message={err} /> : null}
      {msg ? <P bold size={13}>{msg}</P> : null}
      <Pressable onPress={() => setOpen(!open)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 10 }} testID={`toggle-timeline-${o.id}`}>
        <Text style={{ color: c.mutedForeground, fontFamily: 'Inter_600SemiBold', fontSize: 12 }}>Details and timeline</Text>
        <Feather name={open ? 'chevron-up' : 'chevron-down'} size={14} color={c.mutedForeground} />
      </Pressable>
      {open ? (
        <View style={{ marginTop: 6 }}>
          <P muted size={12}>Placed {istDateTime(o.placedAt)} · Prep {o.prepMinutes} min · Customer fee {inr(o.platformFee)} (not chef income)</P>
          {o.events.map((e, i) => (
            <View key={i} style={{ marginTop: 6 }}>
              <P bold size={12}>{STATUS_LABEL[e.status] ?? e.status} · {istDateTime(e.at)}</P>
              {e.note ? <P muted size={12}>{e.note}</P> : null}
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

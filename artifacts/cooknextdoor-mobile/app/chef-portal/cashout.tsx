import React from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getGetChefEarningsQueryKey, getGetChefSummaryQueryKey, useGetChefEarnings, useGetChefSummary, type EarningsPoint } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { Btn, Card, ErrorBox, H, P, Skeleton } from '@/components/kit';
import { inr } from '@/lib/market';
import { useChefId } from '@/context/ChefPortalContext';

/** Earnings and cashout: historical figures only; withdrawal is disabled, as on the website. */
export default function Cashout() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { chefId } = useChefId();
  const e = useGetChefEarnings(chefId, { query: { queryKey: getGetChefEarningsQueryKey(chefId) } });
  const s = useGetChefSummary(chefId, { query: { queryKey: getGetChefSummaryQueryKey(chefId) } });
  if (e.isLoading) return <View style={{ padding: 16, flex: 1, backgroundColor: c.background }}><Skeleton h={180} /><Skeleton h={200} /></View>;
  if (e.isError || !e.data) return <View style={{ padding: 16, flex: 1, backgroundColor: c.background }}><ErrorBox message="Couldn't load earnings." onRetry={() => void e.refetch()} /></View>;
  const d = e.data;
  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32 }}
      refreshControl={<RefreshControl refreshing={e.isRefetching} onRefresh={() => { void e.refetch(); void s.refetch(); }} tintColor={c.primary} />}>
      <View style={{ backgroundColor: c.heading, borderRadius: 20, padding: 20, marginBottom: 12 }}>
        <Text style={{ color: c.accent, fontFamily: 'Inter_700Bold', fontSize: 11, letterSpacing: 2 }}>ESTIMATED EARNINGS</Text>
        <Text style={{ color: c.primaryForeground, fontFamily: 'Inter_700Bold', fontSize: 40, marginTop: 8 }} testID="text-estimated-earnings">{inr(d.availableBalance)}</Text>
        <Text style={{ color: c.primaryForeground, opacity: 0.75, fontFamily: 'Inter_400Regular', fontSize: 13, marginTop: 6 }}>No platform fee or commission is deducted from chefs on new orders. Historical deductions are preserved. This estimate is not a withdrawable balance.</Text>
        <Btn label="Cash out unavailable" icon="lock" disabled onPress={() => undefined} variant="outline" style={{ marginTop: 14 }} testID="button-cashout-disabled" />
        <Text style={{ color: c.primaryForeground, opacity: 0.6, fontSize: 12, marginTop: 6, fontFamily: 'Inter_400Regular' }}>No payment method can be connected yet.</Text>
      </View>
      <Card>
        <H size={16}>Breakdown (INR)</H>
        <Row k="This week" v={inr(d.weeklyTotal)} />
        <Row k="This month" v={inr(d.monthlyTotal)} />
        <Row k="Revenue today" v={s.data ? inr(s.data.revenueToday) : '...'} />
        <Row k="Chef fee on new orders" v={`${d.platformFeePct}%`} />
        <Row k="Next payout" v={d.nextPayout || 'Not scheduled'} />
        <P muted size={12}>Historical foreign-currency orders are excluded.</P>
      </Card>
      <Chart title="This week" pts={d.weeklyChart} />
      <Chart title="This month" pts={d.monthlyChart} />
      <Card>
        <H size={16}>Payout history</H>
        {d.recentPayouts.length === 0 ? <P muted>No transfers have been made.</P> : d.recentPayouts.map((p, i) => <Row key={i} k={`${p.date} · ${p.status}`} v={inr(p.amount)} />)}
      </Card>
      <Card tone="shelf">
        <H size={16}>End-of-day settlement target</H>
        <P size={13}>The plan is to settle each day's completed orders after the kitchen day closes at midnight IST. Automatic settlement and withdrawals are not connected: no bank or UPI account can be linked and no money moves. Test orders never count toward a payout.</P>
      </Card>
      <Card><H size={16}>Payment method</H><P muted>Not available yet. UPI and bank payouts for Indian kitchens are coming later.</P></Card>
    </ScrollView>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}><P muted>{k}</P><P bold>{v}</P></View>;
}
function Chart({ title, pts }: { title: string; pts: EarningsPoint[] }) {
  const c = useColors();
  if (!pts.length) return null;
  const max = Math.max(1, ...pts.map((p) => p.val));
  return (
    <Card>
      <H size={16}>{title}</H>
      <View style={{ flexDirection: 'row', marginTop: 10, gap: 2 }}>
        {pts.map((p, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center' }}>
            <View style={{ height: 70, justifyContent: 'flex-end', width: '70%' }}><View style={{ height: Math.max(2, (p.val / max) * 70), backgroundColor: c.primary, borderRadius: 3 }} /></View>
            {pts.length <= 12 ? <Text style={{ fontSize: 9, color: c.mutedForeground, fontFamily: 'Inter_500Medium' }} numberOfLines={1}>{p.day}</Text> : null}
          </View>
        ))}
      </View>
    </Card>
  );
}

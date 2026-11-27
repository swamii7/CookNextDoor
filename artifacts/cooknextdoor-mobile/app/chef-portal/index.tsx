import React, { useCallback, useState } from 'react';
import { AppState, Alert, Platform, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import { getGetTestAnalyticsQueryKey, getListTestOrdersQueryKey, useGetTestAnalytics, useListTestOrders } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { Btn, Card, Chip, ErrorBox, H, P, Skeleton, StatusPill, TestBanner } from '@/components/kit';
import { inr, isOpenOrder, istDateKey, istDateTime } from '@/lib/market';
import { useChefId } from '@/context/ChefPortalContext';
import { ChefDateTimeField } from '@/components/ChefDateTimeField';

type Icon = React.ComponentProps<typeof Feather>['name'];

export default function ChefDashboard() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { name } = useChefId();
  // Website default: 6 days back to 6 days ahead, so upcoming scheduled pickups are included.
  const RANGES = { 'Last 7 + next 7 days': [6, 6], 'Last 30 days': [29, 0], 'Next 14 days': [0, 13] } as const;
  const [range, setRange] = useState<keyof typeof RANGES | null>('Last 7 + next 7 days');
  const [from, setFrom] = useState(() => istDateKey(new Date(Date.now() - 6 * 86400000)));
  const [to, setTo] = useState(() => istDateKey(new Date(Date.now() + 6 * 86400000)));
  const params = { from, to };
  const invalid = from > to || (Date.parse(to) - Date.parse(from)) / 86400000 > 365;
  const selectRange = (key: keyof typeof RANGES) => {
    setRange(key);
    const [back, ahead] = RANGES[key];
    setFrom(istDateKey(new Date(Date.now() - back * 86400000)));
    setTo(istDateKey(new Date(Date.now() + ahead * 86400000)));
  };
  const an = useGetTestAnalytics(params, { query: { queryKey: getGetTestAnalyticsQueryKey(params), enabled: !invalid, refetchInterval: 30_000, refetchOnMount: 'always' } });
  const op = { role: 'chef', limit: 50 };
  const orders = useListTestOrders(op, { query: { queryKey: getListTestOrdersQueryKey(op), refetchInterval: 20_000 } });
  useFocusEffect(useCallback(() => {
    const refresh = () => { if (!invalid) void an.refetch(); void orders.refetch(); };
    refresh();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    return () => listener.remove();
  }, [an.refetch, orders.refetch, invalid]));
  const open = (orders.data?.items ?? []).filter(isOpenOrder);
  const upcoming = [...open].sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt)).slice(0, 5);
  const days = an.data?.days ?? [];
  const tot = days.reduce((a, d) => ({ orders: a.orders + d.orders, completed: a.completed + d.completed, cancelled: a.cancelled + d.cancelled, gross: a.gross + d.gross }), { orders: 0, completed: 0, cancelled: 0, gross: 0 });
  const max = Math.max(1, ...days.map((d) => d.orders));

  // Same rows as the website CSV export. Native: share sheet (CSV text); web: file download.
  const exportCsv = async () => {
    const fees = days.reduce((n, d) => n + d.fees, 0);
    const rows: (string | number)[][] = [
      ['TEST DATA - not real revenue, not withdrawable'],
      ['Date (IST)', 'Orders', 'Completed', 'Cancelled/declined', 'Gross food value INR', 'Customer platform fee INR (not chef income)', 'Adjustments INR', 'Estimated chef earnings INR'],
      ...days.map((d) => [d.date, d.orders, d.completed, d.cancelled, d.gross, d.fees, 0, d.gross]),
      ['Total', tot.orders, tot.completed, tot.cancelled, tot.gross, fees, 0, tot.gross],
    ];
    const csv = rows.map((r) => r.map((v) => { const t = String(v); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }).join(',')).join('\n');
    const name = `test-orders-${params.from}-to-${params.to}.csv`;
    try {
      if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
      } else {
        await Share.share({ title: name, message: csv });
      }
    } catch { Alert.alert("Couldn't share analytics", 'Please try again.'); }
  };

  const tiles: { label: string; sub: string; icon: Icon; href: string }[] = [
    { label: 'Orders', sub: `${open.length} open`, icon: 'inbox', href: '/chef-portal/orders' },
    { label: 'Menu', sub: 'Dishes, photos, stock', icon: 'book-open', href: '/chef-portal/menu' },
    { label: 'Tiffin plans', sub: 'Plates to cook, subscribers', icon: 'package', href: '/chef-portal/tiffin' },
    { label: 'Availability', sub: 'Days, hours, capacity', icon: 'calendar', href: '/chef-portal/schedule' },
    { label: 'Kitchen profile', sub: 'Pickup location', icon: 'map-pin', href: '/chef-portal/kitchen' },
    { label: 'Ratings and replies', sub: 'Reply or report', icon: 'star', href: '/chef-portal/feedback' },
    { label: 'Test order reviews', sub: 'Respond or report', icon: 'message-square', href: '/chef-portal/reviews' },
    { label: 'Earnings and cashout', sub: 'History · withdrawal disabled', icon: 'lock', href: '/chef-portal/cashout' },
  ];

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32 }}
      refreshControl={<RefreshControl refreshing={an.isRefetching || orders.isRefetching} onRefresh={() => { if (!invalid) void an.refetch(); void orders.refetch(); }} tintColor={c.primary} />}>
      <Image source={require('@/assets/images/brand-mark.png')} style={{ width: 44, height: 40, marginBottom: 8 }} contentFit="contain" accessibilityLabel="Cook Next Door" />
      <P muted>Welcome back{name ? `, ${name}` : ''}</P>
      <H size={26}>Your kitchen</H>
      <View style={{ height: 12 }} />
      <TestBanner title="Test analytics" body="Figures come from test orders only. No real money has moved." />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
        {(Object.keys(RANGES) as (keyof typeof RANGES)[]).map((k) => <Chip key={k} label={k} active={range === k} onPress={() => selectRange(k)} />)}
      </ScrollView>
      <P muted size={12}>Pickup dates {params.from} to {params.to} (IST)</P>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><ChefDateTimeField label="From" value={from} onChange={v => { setFrom(v); setRange(null); }} /></View>
        <View style={{ flex: 1 }}><ChefDateTimeField label="To" value={to} onChange={v => { setTo(v); setRange(null); }} /></View>
      </View>
      {invalid ? <ErrorBox message="Choose dates in order, spanning at most 366 days." /> : an.isLoading ? <Skeleton h={160} /> : an.isError ? <ErrorBox message="Couldn't load analytics." onRetry={() => void an.refetch()} /> : (
        <Card>
          <View style={st.stats}>
            <Stat label="Orders" value={String(tot.orders)} />
            <Stat label="Completed" value={String(tot.completed)} />
            <Stat label="Cancelled" value={String(tot.cancelled)} />
            <Stat label="Test value" value={inr(tot.gross)} />
          </View>
          <P muted size={12}>Gross food value excludes the customer platform fee (not chef income).</P>
          <ScrollView horizontal><View style={[st.chart, { minWidth: days.length * 30 }]}>
            {days.map((d) => (
              <View key={d.date} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                <View style={{ height: 70, justifyContent: 'flex-end', width: '70%' }}>
                  <View style={{ height: Math.max(3, (d.orders / max) * 70), backgroundColor: c.primary, borderRadius: 4 }} />
                </View>
                <Text style={{ fontSize: 10, color: c.mutedForeground, fontFamily: 'Inter_500Medium' }}>{d.date.slice(8)}</Text>
              </View>
            ))}
          </View></ScrollView>
          <Btn label={Platform.OS === 'web' ? 'Download CSV' : 'Share analytics (CSV text)'} icon="share" variant="outline" onPress={() => void exportCsv()} disabled={!an.data || an.isFetching} testID="button-export-csv" style={{ marginTop: 10 }} />
          {(an.data?.top ?? []).slice(0, 3).map((t) => (
            <View key={t.name} style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}><P size={13}>{t.name}</P><P size={13} muted>{t.qty} sold</P></View>
          ))}
        </Card>
      )}
      <Card>
        <H size={16}>Upcoming pickups</H>
        {orders.isLoading ? <Skeleton h={60} /> : orders.isError ? <ErrorBox message="Couldn't load orders." onRetry={() => void orders.refetch()} />
          : upcoming.length === 0 ? <P muted>No open orders right now.</P>
          : upcoming.map((o) => (
            <Pressable key={o.id} onPress={() => router.push('/chef-portal/orders' as never)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderColor: c.border }} testID={`upcoming-${o.id}`}>
              <View style={{ flex: 1 }}><P bold size={13}>#{o.id} · {o.customerName}</P><P muted size={12}>{istDateTime(o.scheduledAt)} · {o.items.reduce((n, i) => n + i.quantity, 0)} portions</P></View>
              <StatusPill status={o.status} />
            </Pressable>
          ))}
      </Card>
      {tiles.map((t) => (
        <Pressable key={t.href} onPress={() => router.push(t.href as never)} testID={`tile-${t.label}`} style={[st.tile, { backgroundColor: c.card, borderColor: c.border }]}>
          <View style={[st.ic, { backgroundColor: c.secondary }]}><Feather name={t.icon} size={18} color={c.heading} /></View>
          <View style={{ flex: 1 }}><P bold>{t.label}</P><P muted size={12}>{t.sub}</P></View>
          <Feather name="chevron-right" size={18} color={c.mutedForeground} />
        </Pressable>
      ))}
    </ScrollView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const c = useColors();
  return (
    <View style={{ width: '50%', paddingVertical: 6 }}>
      <Text style={{ fontFamily: 'Inter_700Bold', fontSize: 20, color: c.heading }}>{value}</Text>
      <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 12, color: c.mutedForeground }}>{label}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  stats: { flexDirection: 'row', flexWrap: 'wrap' },
  chart: { flexDirection: 'row', marginTop: 12, marginBottom: 6 },
  tile: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, borderWidth: 1, marginBottom: 10 },
  ic: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});

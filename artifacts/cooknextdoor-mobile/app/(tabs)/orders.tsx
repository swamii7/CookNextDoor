import React, { useState } from 'react';
import { FlatList, Platform, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { useConsumerOrderEvents } from '@/lib/order-events';
import { getListTestOrdersQueryKey, useListTestOrders } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { Btn, Chip, Empty, ErrorBox, H, Skeleton, StatusPill } from '@/components/kit';
import { errorText, inr, isOpenOrder, istDateTime } from '@/lib/market';

export default function OrdersTab() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { isSignedIn, isLoaded, userId } = useAuth();
  useConsumerOrderEvents();
  const [tab, setTab] = useState<'open' | 'past'>('open');
  const params = { role: 'customer', limit: 50 };
  const q = useListTestOrders(params, { query: { queryKey: [...getListTestOrdersQueryKey(params), userId], enabled: !!isSignedIn, refetchInterval: 20_000 } });
  const top = Platform.OS === 'web' ? 67 : insets.top + 12;

  const header = (
    <View style={{ paddingHorizontal: 16, paddingTop: top, paddingBottom: 8 }}>
      <H size={28}>Test orders</H>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        <Btn label="My tiffin plans" icon="package" variant="ghost" onPress={() => router.push('/tiffin' as never)} testID="link-my-tiffin" />
        <Btn label="Historical purchases" variant="ghost" onPress={() => router.push('/history' as never)} />
      </View>
      <View style={{ flexDirection: 'row', marginTop: 12 }}>
        <Chip label="Open" active={tab === 'open'} onPress={() => setTab('open')} />
        <Chip label="Past" active={tab === 'past'} onPress={() => setTab('past')} />
      </View>
    </View>
  );

  if (isLoaded && !isSignedIn) {
    return <View style={{ flex: 1, backgroundColor: c.background }}>{header}<Empty icon="lock" title="Sign in to see your orders" body="Your test orders are tied to your account." action={<Btn label="Sign in" onPress={() => router.push('/sign-in' as never)} />} /></View>;
  }
  const list = (q.data?.items ?? []).filter((o) => (tab === 'open' ? isOpenOrder(o) : !isOpenOrder(o)));
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <FlatList
        data={list}
        keyExtractor={(o) => String(o.id)}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingBottom: Platform.OS === 'web' ? 120 : 100 }}
        refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={c.primary} />}
        ListEmptyComponent={
          q.isLoading ? <View style={{ padding: 16 }}><Skeleton /><Skeleton /><Skeleton /></View>
            : q.isError ? <View style={{ padding: 16 }}><ErrorBox message={errorText(q.error, "Couldn't load orders.")} onRetry={() => void q.refetch()} /></View>
            : <Empty icon="shopping-bag" title={tab === 'open' ? 'No open orders' : 'No past orders yet'} body="Place a test order from any kitchen nearby." action={<Btn label="Discover kitchens" onPress={() => router.push('/')} />} />
        }
        renderItem={({ item: o }) => (
          <Pressable onPress={() => router.push(`/order/${o.id}`)} testID={`order-${o.id}`} style={[st.row, { backgroundColor: c.card, borderColor: c.border }]}>
            <View style={{ flex: 1, gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={[st.title, { color: c.foreground }]} numberOfLines={1}>{o.kitchenName || o.chefName}</Text>
                <StatusPill status={o.status} />
              </View>
              <Text style={[st.sub, { color: c.mutedForeground }]} numberOfLines={1}>{o.items.map((i) => `${i.quantity} x ${i.name}`).join(', ')}</Text>
              <Text style={[st.sub, { color: c.mutedForeground }]}>Pickup {istDateTime(o.scheduledAt)} · {inr(o.total)}</Text>
              {["accepted", "cooking"].includes(o.status) && <Text testID={`preparing-message-${o.id}`} style={[st.sub, { color: c.foreground }]}>Your order is getting prepared.</Text>}
            </View>
            <Feather name="chevron-right" size={18} color={c.mutedForeground} />
          </Pressable>
        )}
      />
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginBottom: 10, padding: 14, borderRadius: 14, borderWidth: 1, gap: 10 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 15, flexShrink: 1 },
  sub: { fontFamily: 'Inter_400Regular', fontSize: 13 },
});

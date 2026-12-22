import React, { useState } from 'react';
import { FlatList, Platform, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather, FontAwesome } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { getListMarketReviewsQueryKey, getListTestOrdersQueryKey, useListMarketReviews, useListTestOrders, type TestOrder } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { Btn, Chip, Empty, ErrorBox, H, P, StatusPill } from '@/components/kit';
import { OrderListSkeleton } from '@/components/Skeletons';
import { errorText, inr, isOpenOrder, istDateTime } from '@/lib/market';

export default function OrdersTab() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { isSignedIn, isLoaded } = useAuth();
  const [tab, setTab] = useState<'open' | 'past'>('open');
  const params = { role: 'customer', limit: 50 };
  const q = useListTestOrders(params, { query: { queryKey: getListTestOrdersQueryKey(params), enabled: !!isSignedIn, refetchInterval: 20_000 } });
  const top = Platform.OS === 'web' ? 67 : insets.top + 12;

  const header = (
    <View style={{ paddingHorizontal: 16, paddingTop: top, paddingBottom: 8 }}>
      <H size={28}>My orders</H>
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
    return <View style={{ flex: 1, backgroundColor: c.background }}>{header}<Empty icon="lock" title="Sign in to see your orders" body="Your orders are tied to your account." action={<Btn label="Sign in" onPress={() => router.push('/sign-in' as never)} />} /></View>;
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
          q.isLoading ? <OrderListSkeleton />
            : q.isError ? <View style={{ padding: 16 }}><ErrorBox message={errorText(q.error, "Couldn't load orders.")} onRetry={() => void q.refetch()} /></View>
            : <Empty icon="shopping-bag" title={tab === 'open' ? 'No open orders' : 'No past orders yet'} body="Order from a nearby kitchen for pickup." action={<Btn label="Discover kitchens" onPress={() => router.push('/')} />} />
        }
        renderItem={({ item: o }) => (
          <View style={[st.card, { backgroundColor: c.card, borderColor: c.border }]}>
          <Pressable onPress={() => router.push(`/order/${o.id}`)} testID={`order-${o.id}`} style={st.row}>
            <View style={{ flex: 1, gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={[st.title, { color: c.foreground }]} numberOfLines={1}>{o.kitchenName || o.chefName}</Text>
                <StatusPill status={o.status} />
              </View>
              <Text style={[st.sub, { color: c.mutedForeground }]} numberOfLines={1}>{o.items.map((i) => `${i.quantity} x ${i.name}`).join(', ')}</Text>
              <Text style={[st.sub, { color: c.mutedForeground }]}>Pickup {istDateTime(o.scheduledAt)} · {inr(o.total)}</Text>
              <P muted size={12}>{o.isTest === true ? 'Sample order · No payment due' : ['cancelled', 'declined'].includes(o.status) ? 'No payment due' : 'Cash at pickup'}</P>
            </View>
            <Feather name="chevron-right" size={18} color={c.mutedForeground} />
          </Pressable>
          {!o.isTest && o.status === 'completed' ? <CompletedActions order={o} /> : null}
          </View>
        )}
      />
    </View>
  );
}

/** Rate (or your stars) + Reorder on a completed order. Both open the order page, where the existing review form and reorder check live. */
function CompletedActions({ order }: { order: TestOrder }) {
  const c = useColors();
  const { isSignedIn } = useAuth();
  const rp = { role: 'customer', orderId: order.id };
  const q = useListMarketReviews(rp, { query: { queryKey: getListMarketReviewsQueryKey(rp), enabled: !!isSignedIn, staleTime: 60_000 } });
  const review = (q.data?.items ?? []).find((r) => r.orderId === order.id);
  return (
    <View style={st.actions}>
      {q.isLoading ? <View style={[st.action, { backgroundColor: c.muted, borderColor: c.border, width: 110 }]} />
        : review ? (
          <View style={[st.action, { borderColor: c.border }]} accessible accessibilityLabel={`You rated ${review.rating} out of 5`} testID={`my-rating-${order.id}`}>
            <Text style={[st.actionText, { color: c.mutedForeground, fontFamily: 'Inter_500Medium' }]}>You rated</Text>
            {[1, 2, 3, 4, 5].map((n) => <FontAwesome key={n} name={n <= review.rating ? 'star' : 'star-o'} size={14} color={n <= review.rating ? c.accent : c.border} />)}
          </View>
        ) : !q.isError ? (
          <Pressable onPress={() => router.push(`/order/${order.id}?action=review` as never)} testID={`button-rate-order-${order.id}`} accessibilityRole="button"
            style={[st.action, { borderColor: c.accent }]}>
            <Feather name="star" size={15} color={c.foreground} />
            <Text style={[st.actionText, { color: c.foreground }]}>Rate order</Text>
          </Pressable>
        ) : null}
      <Pressable onPress={() => router.push(`/order/${order.id}?action=reorder` as never)} testID={`button-reorder-${order.id}`} accessibilityRole="button"
        style={[st.action, { borderColor: c.primary, backgroundColor: c.primary }]}>
        <Feather name="rotate-ccw" size={15} color={c.primaryForeground} />
        <Text style={[st.actionText, { color: c.primaryForeground }]}>Reorder</Text>
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  card: { marginHorizontal: 16, marginBottom: 10, borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 14, paddingBottom: 14, marginTop: -4 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1 },
  actionText: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 15, flexShrink: 1 },
  sub: { fontFamily: 'Inter_400Regular', fontSize: 13 },
});

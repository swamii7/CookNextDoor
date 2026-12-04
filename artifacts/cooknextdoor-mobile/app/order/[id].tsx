import React, { useState } from 'react';
import { Reorder } from '@/components/Reorder';
import { Alert, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { useConsumerOrderEvents } from '@/lib/order-events';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetTestAnalyticsQueryKey, getGetTestOrderQueryKey, getListKitchenSlotsQueryKey, getListMarketReviewsQueryKey, getListTestOrdersQueryKey,
  useAddTestReview, useChangeTestOrder, useGetTestOrder, useListMarketReviews,
} from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { Btn, Card, Empty, ErrorBox, Field, H, P, Skeleton, StatusPill, TestBanner } from '@/components/kit';
import { errorText, inr, istDateTime, STATUS_FLOW, STATUS_LABEL } from '@/lib/market';

export default function TestOrderDetail() {
  useConsumerOrderEvents();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { isSignedIn, isLoaded, userId } = useAuth();
  const id = Number(useLocalSearchParams<{ id: string }>().id) || 0;
  const orderKey = [...getGetTestOrderQueryKey(id), userId];
  const order = useGetTestOrder(id, { query: { queryKey: orderKey, enabled: !!isSignedIn && id > 0, refetchInterval: 15_000 } });
  const rp = { role: 'customer', orderId: id };
  const reviews = useListMarketReviews(rp, { query: { queryKey: getListMarketReviewsQueryKey(rp), enabled: !!isSignedIn && id > 0 } });
  const change = useChangeTestOrder();
  const addReview = useAddTestReview();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [msg, setMsg] = useState('');

  if (isLoaded && !isSignedIn) return <Empty icon="lock" title="Sign in to view this order" action={<Btn label="Sign in" onPress={() => router.push('/sign-in' as never)} />} />;
  if (order.isLoading || !isLoaded) return <View style={{ padding: 16, backgroundColor: c.background, flex: 1 }}><Skeleton h={100} /><Skeleton h={240} /></View>;
  if (order.isError || !order.data) return <View style={{ padding: 16, backgroundColor: c.background, flex: 1 }}><ErrorBox message={errorText(order.error, "We couldn't load this test order. It may belong to another account.")} onRetry={() => void order.refetch()} /></View>;

  const o = order.data;
  const canCancel = o.status === 'new' || o.status === 'accepted';
  const review = (reviews.data?.items ?? []).find((r) => r.orderId === o.id);
  const step = STATUS_FLOW.indexOf(o.status as (typeof STATUS_FLOW)[number]);
  const stopped = o.status === 'cancelled' || o.status === 'declined';

  const doCancel = () => {
    if (reason.trim().length < 3) return setMsg('Add a short reason (at least 3 characters).');
    Alert.alert('Cancel this test order?', 'The cook will see your reason. This cannot be undone.', [
      { text: 'Keep order', style: 'cancel' },
      {
        text: 'Cancel order', style: 'destructive', onPress: () => change.mutate(
          { id: o.id, data: { status: 'cancelled', reason: reason.trim(), prepMinutes: o.prepMinutes } },
          {
            onSuccess: (u) => {
              qc.setQueryData(orderKey, u);
              void qc.invalidateQueries({ queryKey: getListTestOrdersQueryKey() });
              void qc.invalidateQueries({ queryKey: getGetTestAnalyticsQueryKey() });
              void qc.invalidateQueries({ queryKey: getListKitchenSlotsQueryKey(o.chefId) });
              setCancelOpen(false); setMsg('Test order cancelled.');
            },
            onError: (e) => { void order.refetch(); setMsg(errorText(e, "Couldn't cancel. The cook may have started cooking.")); },
          },
        ),
      },
    ]);
  };

  const submitReview = () => {
    if (rating < 1) return setMsg('Choose a star rating.');
    addReview.mutate({ id: o.id, data: { rating, comment: comment.trim() || undefined } }, {
      onSuccess: () => { void qc.invalidateQueries({ queryKey: getListMarketReviewsQueryKey(rp) }); setMsg('Thanks for rating this kitchen.'); },
      onError: (e) => setMsg(errorText(e, "Couldn't save your rating.")),
    });
  };

  const openMap = () => {
    if (o.pickupLat == null || o.pickupLng == null) return;
    const q = `${o.pickupLat},${o.pickupLng}`;
    const url = Platform.OS === 'ios' ? `maps:0,0?q=${q}` : `https://www.google.com/maps/search/?api=1&query=${q}`;
    void Linking.openURL(url);
  };

  return (
    <KeyboardAwareScrollViewCompat style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
      <TestBanner title={`Test order #${o.id}`} body="Nothing is charged, delivered or paid to the cook." />
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <H size={20}>{o.kitchenName || o.chefName}</H>
          <StatusPill status={o.status} />
        </View>
        <P muted size={13}>Pickup {istDateTime(o.scheduledAt)}</P>
        <P muted size={13}>Payment preference: {o.paymentPreference === 'upi' ? 'UPI' : 'Cash at pickup'} (not collected)</P>
        {["accepted", "cooking"].includes(o.status) && <Text testID="text-preparing-message" style={{ color: c.foreground, fontFamily: 'Inter_600SemiBold', fontSize: 14 }}>Your order is getting prepared.</Text>}
        {!stopped ? (
          <View style={st.track}>
            {STATUS_FLOW.map((s, i) => (
              <View key={s} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                <View style={[st.bar, { backgroundColor: i <= step ? c.primary : c.border }]} />
                <Text style={{ fontSize: 10, fontFamily: 'Inter_500Medium', color: i <= step ? c.foreground : c.mutedForeground, textAlign: 'center' }}>{STATUS_LABEL[s]}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </Card>

      <Card>
        <H size={16}>Pickup</H>
        <P>{o.pickupAddress || o.pickupArea || 'Exact address appears once the cook accepts.'}</P>
        {o.pickupLat != null && o.pickupLng != null ? (
          <Pressable onPress={openMap} style={{ flexDirection: 'row', gap: 6, marginTop: 8, alignItems: 'center' }}>
            <Feather name="map" size={14} color={c.primary} /><Text style={{ color: c.primary, fontFamily: 'Inter_700Bold' }}>Open in maps</Text>
          </Pressable>
        ) : null}
      </Card>

      <Card>
        <H size={16}>Items</H>
        {o.items.map((i) => <View key={i.dishId} style={st.row}><P>{i.quantity} x {i.name}</P><P bold>{inr(i.unitPrice * i.quantity)}</P></View>)}
        <View style={[st.row, { borderTopWidth: 1, borderColor: c.border, paddingTop: 8 }]}><P muted>Subtotal</P><P>{inr(o.subtotal)}</P></View>
        <View style={st.row}><P muted>Platform fee</P><P>{inr(o.platformFee)}</P></View>
        <View style={st.row}><P bold>Total (test)</P><P bold>{inr(o.total)}</P></View>
        {o.instructions ? <P muted size={13}>Instructions: {o.instructions}</P> : null}
      </Card>

      {o.events.length ? (
        <Card>
          <H size={16}>Timeline</H>
          {o.events.map((e, i) => (
            <View key={i} style={{ marginTop: 8 }}>
              <P bold size={13}>{STATUS_LABEL[e.status] ?? e.status} · {istDateTime(e.at)}</P>
              {e.note ? <P muted size={13}>{e.note}</P> : null}
            </View>
          ))}
        </Card>
      ) : null}

      <Reorder key={`${userId}:${o.id}`} order={o} />
      <Btn label="Get help with this test order" variant="outline" onPress={() => router.push({ pathname: '/support', params: { orderId: String(o.id) } } as never)} />
      {msg ? <Card tone="shelf"><P>{msg}</P></Card> : null}

      {canCancel ? (
        cancelOpen ? (
          <Card>
            <H size={16}>Cancel before cooking</H>
            <Field label="Reason" value={reason} onChangeText={setReason} maxLength={300} placeholder="Plans changed" testID="input-cancel-reason" />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Btn label="Keep order" variant="outline" onPress={() => setCancelOpen(false)} style={{ flex: 1 }} />
              <Btn label="Cancel order" variant="danger" onPress={doCancel} loading={change.isPending} style={{ flex: 1 }} testID="button-confirm-cancel" />
            </View>
          </Card>
        ) : <Btn label="Cancel test order" variant="outline" icon="x-circle" onPress={() => setCancelOpen(true)} testID="button-cancel-order" />
      ) : null}

      {o.status === 'completed' ? (
        review ? (
          <Card tone="shelf">
            <H size={16}>Your rating: {review.rating} of 5</H>
            {review.comment ? <P>{review.comment}</P> : null}
            {review.response ? <P muted size={13}>Cook replied: {review.response}</P> : null}
          </Card>
        ) : (
          <Card>
            <H size={16}>Rate this kitchen</H>
            <View style={{ flexDirection: 'row', gap: 8, marginVertical: 10 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable key={n} onPress={() => setRating(n)} testID={`star-${n}`} hitSlop={6}>
                  <Feather name="star" size={30} color={n <= rating ? c.accent : c.border} />
                </Pressable>
              ))}
            </View>
            <Field label="Comment (optional)" value={comment} onChangeText={setComment} maxLength={1000} multiline />
            <Btn label="Submit rating" onPress={submitReview} loading={addReview.isPending} testID="button-submit-review" />
          </Card>
        )
      ) : null}
    </KeyboardAwareScrollViewCompat>
  );
}

const st = StyleSheet.create({
  track: { flexDirection: 'row', gap: 4, marginTop: 14 },
  bar: { height: 4, borderRadius: 2, alignSelf: 'stretch' },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
});

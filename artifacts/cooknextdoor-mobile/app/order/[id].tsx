import React, { useState } from 'react';
import { Reorder } from '@/components/Reorder';
import { Alert, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { OrderHelp, OrderTracker } from '@/components/OrderTracker';
import { OrderDetailSkeleton } from '@/components/Skeletons';
import { buildTracker, trackerLabel } from '@/lib/order-tracker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetTestAnalyticsQueryKey, getGetTestOrderQueryKey, getListKitchenSlotsQueryKey, getListMarketReviewsQueryKey, getListTestOrdersQueryKey,
  useAddTestReview, useChangeTestOrder, useGetTestOrder, useListMarketReviews,
} from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { Btn, Card, Empty, ErrorBox, Field, H, P, StatusPill } from '@/components/kit';
import { errorText, inr, istDateTime } from '@/lib/market';

export default function TestOrderDetail() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { isSignedIn, isLoaded, userId } = useAuth();
  const params = useLocalSearchParams<{ id: string; action?: string }>();
  const id = Number(params.id) || 0;
  // From the orders list: "Rate order" / "Reorder" bring that section to the top of the page.
  const action = params.action === 'review' || params.action === 'reorder' ? params.action : null;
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
  if (order.isLoading || !isLoaded) return <OrderDetailSkeleton />;
  if (order.isError || !order.data) return <View style={{ padding: 16, backgroundColor: c.background, flex: 1 }}><ErrorBox message={errorText(order.error, "We couldn't load this order. It may belong to another account.")} onRetry={() => void order.refetch()} /></View>;

  const o = order.data;
  const canCancel = !o.isTest && (o.status === 'new' || o.status === 'accepted');
  const review = (reviews.data?.items ?? []).find((r) => r.orderId === o.id);
  const tracker = buildTracker({ status: o.status, events: o.events, placedAt: o.placedAt });
  const windowText = `Pickup window ${istDateTime(o.scheduledAt)}`;
  const where = o.pickupAddress || o.pickupArea;
  const kitchen = o.kitchenName || o.chefName;
  const currentInfo =
    o.status === 'new' ? `Waiting for ${kitchen} to accept. ${windowText}.${o.pickupArea ? ` Pickup area: ${o.pickupArea}.` : ''}`
    : o.status === 'accepted' ? `${kitchen} accepted your order. ${windowText}.${where ? ` Pickup at ${where}.` : ''}`
    : o.status === 'cooking' ? `Cook's prep estimate: ${o.prepMinutes} min. ${windowText}.`
    : o.status === 'ready' ? `${where ? `Collect from ${where}. ` : ''}${windowText}.`
    : null;

  const doCancel = () => {
    if (reason.trim().length < 3) return setMsg('Add a short reason (at least 3 characters).');
    Alert.alert('Cancel this order?', 'The cook will see your reason. This cannot be undone.', [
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
              setCancelOpen(false); setMsg('Order cancelled.');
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

  const reviewSection = !o.isTest && o.status === 'completed' ? (
        review ? (
          <Card tone="shelf">
            <H size={16}>Your rating: {review.rating} of 5</H>
            {review.comment ? <P>{review.comment}</P> : null}
            {review.response ? <P muted size={13}>Cook replied: {review.response}</P> : null}
          </Card>
        ) : (
          <Card>
            <H size={16}>Rate this kitchen</H>
            <P muted size={12}>Written reviews may be shown publicly with your first name and last initial.</P>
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
      ) : null;
  const reorderSection = <Reorder key={`${userId}:${o.id}`} order={o} autoStart={action === 'reorder'} />;

  const openMap = () => {
    if (o.pickupLat == null || o.pickupLng == null) return;
    const q = `${o.pickupLat},${o.pickupLng}`;
    const url = Platform.OS === 'ios' ? `maps:0,0?q=${q}` : `https://www.google.com/maps/search/?api=1&query=${q}`;
    void Linking.openURL(url);
  };

  return (
    <KeyboardAwareScrollViewCompat style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
      <H size={20}>Order #{o.id}</H>
      {action === 'review' ? reviewSection : action === 'reorder' ? reorderSection : null}
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <H size={20}>{o.kitchenName || o.chefName}</H>
          <StatusPill status={o.status} label={trackerLabel(o.status)} />
        </View>
        <P muted size={13}>Pickup {istDateTime(o.scheduledAt)}</P>
        <P bold>{o.isTest === true ? "Sample order · No payment due" : ["cancelled", "declined"].includes(o.status)
          ? "No payment due" : o.status === "completed" ? `Cash at pickup · ${inr(o.total)}` : `Pay ${inr(o.total)} in cash at pickup`}</P>
        <OrderTracker steps={tracker.steps} terminal={tracker.terminal} currentInfo={currentInfo} />
        <P muted size={12}>Steps change when the cook updates the order; times are when that happened. Pickup only, no live tracking.</P>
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
        <View style={st.row}><P bold>Total</P><P bold>{inr(o.total)}</P></View>
        {o.instructions ? <P muted size={13}>Instructions: {o.instructions}</P> : null}
      </Card>

      {action !== 'reorder' ? reorderSection : null}
      <OrderHelp orderId={o.id} />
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
        ) : <Btn label="Cancel order" variant="outline" icon="x-circle" onPress={() => setCancelOpen(true)} testID="button-cancel-order" />
      ) : null}

      {action !== 'review' ? reviewSection : null}
    </KeyboardAwareScrollViewCompat>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
});

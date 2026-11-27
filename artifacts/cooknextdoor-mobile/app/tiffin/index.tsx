import React from 'react';
import { Alert, Platform, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  getListKitchenTiffinPlansQueryKey, getListMyTiffinSubscriptionsQueryKey, useCancelTiffinSubscription, useListMyTiffinSubscriptions,
  type TiffinSubscription,
} from '@workspace/api-client-react';
import { useAuth } from '@/lib/auth';
import { useColors } from '@/hooks/useColors';
import { Btn, Card, Empty, ErrorBox, H, P, Skeleton, TestBanner } from '@/components/kit';
import { MEAL_LABEL, clock } from '@/components/Tiffin';
import { dateKeyLabel, errorText, inr, istDateKey } from '@/lib/market';

const STATUS: Record<string, string> = { active: 'Active', cancelled: 'Cancelled', completed: 'Finished' };

export default function MyTiffinPlans() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { isSignedIn, isLoaded } = useAuth();
  const q = useListMyTiffinSubscriptions({ query: { queryKey: getListMyTiffinSubscriptionsQueryKey(), enabled: !!isSignedIn } });

  if (isLoaded && !isSignedIn) {
    return <View style={{ flex: 1, backgroundColor: c.background }}><Empty icon="lock" title="Sign in to see your tiffin plans" action={<Btn label="Sign in" onPress={() => router.push('/sign-in' as never)} />} /></View>;
  }
  const subs = q.data ?? [];
  return (
    <ScrollView
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{ padding: 16, paddingBottom: (Platform.OS === 'web' ? 34 : insets.bottom) + 32 }}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={c.primary} />}
    >
      <TestBanner title="Test tiffin plans" body="No payment is collected and no food is guaranteed." />
      {q.isLoading ? <><Skeleton h={140} /><Skeleton h={140} /></>
        : q.isError ? <ErrorBox message={errorText(q.error, "Couldn't load your tiffin plans.")} onRetry={() => void q.refetch()} />
        : subs.length === 0 ? <Empty icon="package" title="No tiffin plans yet" body="Open a kitchen that offers tiffin plans and subscribe to its lunch or dinner." action={<Btn label="Find kitchens" onPress={() => router.push('/')} />} />
        : subs.map((s) => <SubscriptionCard key={s.id} sub={s} />)}
    </ScrollView>
  );
}

function SubscriptionCard({ sub }: { sub: TiffinSubscription }) {
  const c = useColors();
  const qc = useQueryClient();
  const cancel = useCancelTiffinSubscription();
  const today = istDateKey(new Date());
  const cancelled = new Set(sub.cancelledDates);
  const live = sub.dates.filter((d) => !cancelled.has(d));
  const next = live.find((d) => d >= today);
  const left = live.filter((d) => d >= today).length;
  const cancellable = sub.status === 'active' && live.some((d) => d > today);
  const bad = sub.status === 'cancelled';

  const doCancel = () => cancel.mutate({ id: sub.id }, {
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: getListMyTiffinSubscriptionsQueryKey() });
      void qc.invalidateQueries({ queryKey: getListKitchenTiffinPlansQueryKey(sub.chefId) });
    },
    onError: (e) => Alert.alert("Couldn't cancel", errorText(e)),
  });
  const confirm = () => {
    const msg = "Upcoming meals from tomorrow will be cancelled. Today's meal, if any, stays booked.";
    if (Platform.OS === 'web') { if (window.confirm(msg)) doCancel(); return; }
    Alert.alert('Cancel this tiffin plan?', msg, [{ text: 'Keep plan', style: 'cancel' }, { text: 'Cancel plan', style: 'destructive', onPress: doCancel }]);
  };

  return (
    <Card testID={`tiffin-sub-${sub.id}`}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <H size={17}>{sub.planTitle}</H>
          <P muted size={12}>{sub.kitchenName} · {sub.pickupArea}</P>
        </View>
        <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: bad ? c.muted : c.secondary }}>
          <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 11, color: bad ? c.destructive : c.secondaryForeground }}>{STATUS[sub.status] ?? sub.status}</Text>
        </View>
      </View>
      <View style={{ marginTop: 10, gap: 3 }}>
        <P size={13}>{MEAL_LABEL[sub.meal] ?? sub.meal} · {sub.plates} plate{sub.plates > 1 ? 's' : ''} · pickup {clock(sub.pickupFrom)}–{clock(sub.pickupTo)}</P>
        <P size={13}>{live.length} of {sub.dates.length} meals · {dateKeyLabel(sub.dates[0])} to {dateKeyLabel(sub.dates[sub.dates.length - 1])}</P>
        {sub.status === 'active' && next ? <P size={13} bold>{next === today ? 'Next meal: today' : `Next meal: ${dateKeyLabel(next)}`} · {left} left</P> : null}
        {cancelled.size ? <P size={12} muted>{cancelled.size} meal{cancelled.size > 1 ? 's' : ''} cancelled</P> : null}
        <P size={13} muted>Plan total (test, not charged): {inr(sub.pricePerMeal * sub.plates * live.length)}</P>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <Btn label="View kitchen" variant="outline" onPress={() => router.push(`/chef/${sub.chefId}`)} style={{ flex: 1 }} />
        {cancellable ? <Btn label="Cancel plan" variant="danger" onPress={confirm} loading={cancel.isPending} testID={`cancel-tiffin-${sub.id}`} style={{ flex: 1 }} /> : null}
      </View>
    </Card>
  );
}

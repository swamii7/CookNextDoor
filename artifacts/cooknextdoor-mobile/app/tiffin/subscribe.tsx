import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetMarketProfileQueryKey, getListKitchenTiffinPlansQueryKey, getListMarketAddressesQueryKey, getListMyTiffinSubscriptionsQueryKey,
  useGetMarketProfile, useListKitchenTiffinPlans, useListMarketAddresses, useSubscribeTiffinPlan,
} from '@workspace/api-client-react';
import { useAuth } from '@/lib/auth';
import { useColors } from '@/hooks/useColors';
import { useCustomerLocation } from '@/hooks/useCustomerLocation';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { Btn, Card, Check, Chip, Empty, ErrorBox, Field, H, P, Skeleton, TestBanner } from '@/components/kit';
import { TiffinPlanSummary, clock } from '@/components/Tiffin';
import { dateKeyLabel, errorText, inr, istDateKey, newRequestKey, RADIUS_KM } from '@/lib/market';

const MEAL_COUNTS = [5, 7, 14, 30];
const START_DAYS = 14;

export default function TiffinSubscribeScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { isSignedIn, userId } = useAuth();
  const signed = !!isSignedIn;
  const params = useLocalSearchParams<{ chefId: string; planId: string }>();
  const chefId = Number(params.chefId), planId = Number(params.planId);

  const plans = useListKitchenTiffinPlans(chefId, { query: { queryKey: getListKitchenTiffinPlansQueryKey(chefId), enabled: chefId > 0, refetchInterval: 30_000 } });
  const profile = useGetMarketProfile({ query: { queryKey: getGetMarketProfileQueryKey(), enabled: signed } });
  const addresses = useListMarketAddresses({ query: { queryKey: getListMarketAddressesQueryKey(), enabled: signed } });
  const here = useCustomerLocation();
  const subscribe = useSubscribeTiffinPlan();
  const plan = plans.data?.find((p) => p.id === planId);

  const [start, setStart] = useState('');
  const [meals, setMeals] = useState(5);
  const [plates, setPlates] = useState(1);
  const [placeId, setPlaceId] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [instructions, setInstructions] = useState('');
  const [ack, setAck] = useState(false);
  const [err, setErr] = useState('');

  const initFor = useRef<string | null>(null);
  useEffect(() => {
    if (profile.data && initFor.current !== userId) {
      initFor.current = userId ?? null;
      setName(profile.data.name); setPhone(profile.data.phone);
    }
  }, [profile.data, userId]);
  useEffect(() => { if (!placeId && addresses.data?.length) setPlaceId(String(addresses.data[0].id)); }, [addresses.data, placeId]);

  const avail = plan?.availability ?? [];
  // Start dates: serving days within the next two weeks.
  const startOptions = useMemo(() => {
    const latest = istDateKey(new Date(Date.now() + START_DAYS * 86_400_000));
    return avail.filter((a) => a.date <= latest);
  }, [avail]);
  const booked = useMemo(() => {
    const i = avail.findIndex((a) => a.date === start);
    return i < 0 ? [] : avail.slice(i, i + meals);
  }, [avail, start, meals]);
  const full = booked.filter((a) => a.remaining < plates);
  useEffect(() => {
    if (!start || !startOptions.some((o) => o.date === start)) {
      const first = startOptions.find((o) => o.remaining >= plates);
      setStart(first?.date ?? '');
    }
  }, [startOptions, start, plates]);

  const saved = addresses.data ?? [];
  const loc = placeId === 'device'
    ? (here.location ? { lat: here.location.lat, lng: here.location.lng, label: here.location.label || 'Chosen place' } : null)
    : (() => { const a = saved.find((x) => String(x.id) === placeId); return a ? { lat: a.lat, lng: a.lng, label: `${a.label}: ${a.address}` } : null; })();

  const keyRef = useRef<{ sig: string; key: string }>({ sig: '', key: '' });
  const keyFor = (payload: unknown) => {
    const sig = JSON.stringify([userId, payload]);
    if (keyRef.current.sig !== sig) keyRef.current = { sig, key: newRequestKey() };
    return keyRef.current.key;
  };

  if (plans.isLoading) return <View style={{ flex: 1, padding: 16, backgroundColor: c.background }}><Skeleton h={120} /><Skeleton h={200} /></View>;
  if (plans.isError) return <View style={{ flex: 1, padding: 16, backgroundColor: c.background }}><ErrorBox message={errorText(plans.error, "Couldn't load this plan.")} onRetry={() => void plans.refetch()} /></View>;
  if (!plan) return <View style={{ flex: 1, backgroundColor: c.background }}><Empty icon="package" title="Plan not available" body="This kitchen no longer offers this tiffin plan." action={<Btn label="Back" onPress={() => router.back()} />} /></View>;

  const total = plan.pricePerMeal * plates * booked.length;
  const notEnough = booked.length < meals;

  const submit = () => {
    setErr('');
    if (!signed) return setErr('Sign in to subscribe.');
    if (!start) return setErr('Choose a start date.');
    if (notEnough) return setErr('Not enough serving days are open for that many meals. Choose fewer meals.');
    if (full.length) return setErr(`Not enough plates left on ${full.slice(0, 2).map((f) => dateKeyLabel(f.date)).join(', ')}. Choose fewer plates or another start date.`);
    if (!loc) return setErr(`Choose a saved place or use your current location so we can check you are within ${RADIUS_KM} km.`);
    if (name.trim().length < 2) return setErr('Add your name.');
    if (phone.replace(/\D/g, '').length < 10) return setErr('Add a 10-digit mobile number the cook can reach.');
    if (!ack) return setErr('Tick the test confirmation to continue.');
    const payload = { planId, startDate: start, meals, plates, name: name.trim(), phone: phone.trim(), instructions: instructions.trim(), lat: loc.lat, lng: loc.lng };
    subscribe.mutate({ data: { ...payload, requestKey: keyFor(payload) } }, {
      onSuccess: () => {
        void qc.invalidateQueries({ queryKey: getListMyTiffinSubscriptionsQueryKey() });
        void qc.invalidateQueries({ queryKey: getListKitchenTiffinPlansQueryKey(chefId) });
        router.replace('/tiffin' as never);
      },
      onError: (e) => { setErr(errorText(e, "Couldn't start this plan. Please try again.")); void plans.refetch(); },
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <KeyboardAwareScrollViewCompat contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 140 }} keyboardShouldPersistTaps="handled">
        <TestBanner title="Test tiffin plan" body="No payment is collected and the cook isn't obliged to cook. This tries out how tiffin plans will work." />
        <Card tone="shelf">
          <H size={20}>{plan.title}</H>
          <View style={{ height: 6 }} />
          <TiffinPlanSummary plan={plan} />
          {plan.description ? <View style={{ marginTop: 8 }}><P>{plan.description}</P></View> : null}
          <View style={{ marginTop: 10 }}><P bold>{inr(plan.pricePerMeal)} per plate, per meal</P></View>
        </Card>

        <Card>
          <H size={16}>How many meals?</H>
          <View style={st.chips}>
            {MEAL_COUNTS.map((n) => <Chip key={n} label={n === 7 ? '7 meals' : n === 30 ? '30 meals' : `${n} meals`} active={meals === n} onPress={() => setMeals(n)} testID={`meals-${n}`} />)}
          </View>
          <P muted size={12}>Only the cook's serving days count. Holidays are skipped.</P>
          <View style={{ height: 14 }} />
          <H size={16}>Plates per meal</H>
          <View style={st.stepper}>
            <Pressable onPress={() => setPlates((n) => Math.max(1, n - 1))} style={[st.step, { borderColor: c.border }]} testID="plates-minus" accessibilityLabel="Fewer plates"><Feather name="minus" size={18} color={c.foreground} /></Pressable>
            <Text style={[st.stepVal, { color: c.foreground }]} testID="plates-value">{plates}</Text>
            <Pressable onPress={() => setPlates((n) => Math.min(5, n + 1))} style={[st.step, { borderColor: c.border }]} testID="plates-plus" accessibilityLabel="More plates"><Feather name="plus" size={18} color={c.foreground} /></Pressable>
          </View>
        </Card>

        <Card>
          <H size={16}>Start date</H>
          <P muted size={12}>Plans start from tomorrow. Pickup {clock(plan.pickupFrom)}–{clock(plan.pickupTo)} each serving day.</P>
          {startOptions.length === 0 ? <View style={{ marginTop: 8 }}><P muted>No serving days are open in the next two weeks.</P></View> : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
              {startOptions.map((o) => <Chip key={o.date} label={`${dateKeyLabel(o.date)}${o.remaining < plates ? ' (full)' : ''}`} active={start === o.date} onPress={() => setStart(o.date)} testID={`start-${o.date}`} />)}
            </ScrollView>
          )}
          {booked.length ? (
            <View style={[st.note, { borderColor: full.length || notEnough ? c.destructive : c.border }]}>
              <P size={13}>
                {booked.length} meal{booked.length === 1 ? '' : 's'}: {dateKeyLabel(booked[0].date)} to {dateKeyLabel(booked[booked.length - 1].date)}
              </P>
              {notEnough ? <P size={12} muted>Only {booked.length} serving days are open in the next six weeks.</P> : null}
              {full.length ? <P size={12} muted>Full on {full.map((f) => dateKeyLabel(f.date)).slice(0, 3).join(', ')}{full.length > 3 ? ' and more' : ''}.</P> : null}
            </View>
          ) : null}
        </Card>

        <Card>
          <H size={16}>Your location and contact</H>
          <View style={{ height: 8 }} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
            {saved.map((a) => <Chip key={a.id} label={a.label} active={placeId === String(a.id)} onPress={() => setPlaceId(String(a.id))} />)}
            <Chip label={here.status === 'requesting' ? 'Locating...' : here.location ? (here.location.label || 'Chosen place') : 'Use current location'} active={placeId === 'device'}
              onPress={() => { setPlaceId('device'); if (!here.location) void here.requestLocation(); }} testID="place-device" />
          </View>
          {loc ? <P muted size={12}>The kitchen must be within {RADIUS_KM} km of {loc.label}.</P> : null}
          <View style={{ height: 10 }} />
          <Field label="Name" value={name} onChangeText={setName} maxLength={80} testID="input-name" />
          <Field label="Mobile" value={phone} onChangeText={setPhone} maxLength={30} keyboardType="phone-pad" testID="input-phone" />
          <Field label="Note for the cook (optional)" value={instructions} onChangeText={setInstructions} maxLength={300} multiline placeholder="Less spicy, no onion on Tuesdays" />
          <Check checked={ack} onToggle={() => setAck((v) => !v)} testID="checkbox-test-tiffin">
            <P>I understand this is a <Text style={{ fontFamily: 'Inter_700Bold' }}>test plan</Text>. Nothing is charged and no food is guaranteed.</P>
          </Check>
        </Card>

        <Card>
          <View style={st.row}><P muted>{inr(plan.pricePerMeal)} × {plates} plate{plates > 1 ? 's' : ''} × {booked.length} meals</P><P bold>{inr(total)}</P></View>
          <View style={st.row}><P bold>Plan total (test)</P><P bold>{inr(total)}</P></View>
          <P muted size={11}>Not charged. The server recalculates this from the cook's current price.</P>
        </Card>
      </KeyboardAwareScrollViewCompat>
      <View style={[st.footer, { backgroundColor: c.card, borderColor: c.border, paddingBottom: insets.bottom + 12 }]}>
        {err ? <Text style={{ color: c.destructive, fontFamily: 'Inter_500Medium', marginBottom: 8 }} testID="text-tiffin-error">{err}</Text> : null}
        {signed
          ? <Btn label="Start test tiffin plan" onPress={submit} loading={subscribe.isPending} testID="button-subscribe-tiffin" />
          : <Btn label="Sign in to subscribe" onPress={() => router.push('/sign-in' as never)} testID="button-sign-in-tiffin" />}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 10 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 10 },
  step: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepVal: { fontSize: 20, fontFamily: 'Inter_700Bold', minWidth: 24, textAlign: 'center' },
  note: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 12, padding: 12, marginTop: 12, gap: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6, gap: 8 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, borderTopWidth: 1 },
});

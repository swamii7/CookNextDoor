import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetKitchenAvailabilityQueryKey, getGetMarketProfileQueryKey, getGetTestAnalyticsQueryKey,
  getGetChefQueryKey, getListKitchenSlotsQueryKey, getListMarketAddressesQueryKey, getListTestOrdersQueryKey,
  useGetKitchenAvailability, useGetMarketProfile, useGetChef, useListKitchenSlots, useListMarketAddresses, usePlaceTestOrder,
} from '@workspace/api-client-react';
import { useCart } from '@/context/CartContext';
import { useColors } from '@/hooks/useColors';
import { useCustomerLocation } from '@/hooks/useCustomerLocation';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { Btn, Card, Check, Chip, Empty, ErrorBox, Field, H, P, Skeleton } from '@/components/kit';
import { rupeeCart, checkSlot, dateKeyLabel, errorStatus, errorText, groupByIstDate, inr, istDateTime, istTime, newRequestKey, RADIUS_KM } from '@/lib/market';

export default function CheckoutScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { isSignedIn, userId } = useAuth();
  const { items, subtotal, chefId, clearCart, updatePrice } = useCart();
  const cid = chefId ?? 0;
  const signed = !!isSignedIn;

  const kitchen = useGetKitchenAvailability(cid, { query: { queryKey: getGetKitchenAvailabilityQueryKey(cid), enabled: cid > 0 } });
  const slots = useListKitchenSlots(cid, { query: { queryKey: getListKitchenSlotsQueryKey(cid), enabled: cid > 0, refetchInterval: 30_000 } });
  const live = useGetChef(cid, { query: { queryKey: getGetChefQueryKey(cid), enabled: cid > 0, refetchInterval: 30_000 } });
  const profile = useGetMarketProfile({ query: { queryKey: getGetMarketProfileQueryKey(), enabled: signed } });
  const addresses = useListMarketAddresses({ query: { queryKey: getListMarketAddressesQueryKey(), enabled: signed } });
  const here = useCustomerLocation();
  const place = usePlaceTestOrder();

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15_000); return () => clearInterval(t); }, []);
  const [pickDate, setPickDate] = useState('');
  const [slot, setSlot] = useState('');
  const [placeId, setPlaceId] = useState<string>('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [instructions, setInstructions] = useState('');
  const [ack, setAck] = useState(false);
  useEffect(() => setAck(false), [subtotal, cid, userId]);
  const [err, setErr] = useState('');

  const initFor = useRef<string | null>(null);
  useEffect(() => {
    if (profile.data && initFor.current !== userId) {
      initFor.current = userId ?? null;
      setName(profile.data.name); setPhone(profile.data.phone);
    }
  }, [profile.data, userId]);
  useEffect(() => {
    if (!placeId && addresses.data?.length) setPlaceId(String(addresses.data[0].id));
  }, [addresses.data, placeId]);

  const lines = useMemo(() => items.map((i) => ({ dishId: i.dishId, quantity: i.quantity, name: i.name })), [items]);
  const slotList = useMemo(() => (slots.isError ? [] : slots.data ?? []), [slots.data, slots.isError]);
  const days = useMemo(() => groupByIstDate(slotList), [slotList]);
  const anyOpen = slotList.some((s) => checkSlot(s, lines, now).ok);

  useEffect(() => {
    if (!days.some((d) => d.date === pickDate)) {
      const first = days.find((d) => d.slots.some((x) => checkSlot(x, lines, Date.now()).ok)) ?? days[0];
      setPickDate(first?.date ?? '');
    }
  }, [days, pickDate, lines]);
  useEffect(() => {
    if (!slot) return;
    const s = slotList.find((x) => x.at === slot);
    if (!s || !checkSlot(s, lines, now).ok) setSlot('');
  }, [slot, slotList, lines, now]);

  const changed = useMemo(() => items.flatMap((i) => {
    const d = live.data?.dishes.find((x) => x.id === i.dishId);
    return d && d.price !== i.price ? [{ item: i, price: d.price }] : [];
  }), [items, live.data]);
  const unavailable = useMemo(() => items.filter((i) => {
    const d = live.data?.dishes.find((x) => x.id === i.dishId);
    return live.data && (!d || !d.published || d.quantityAvailable < i.quantity);
  }), [items, live.data]);

  const saved = addresses.data ?? [];
  const loc = placeId === 'device'
    ? (here.location ? { lat: here.location.lat, lng: here.location.lng, label: here.location.label || 'Chosen place' } : null)
    : (() => { const a = saved.find((x) => String(x.id) === placeId); return a ? { lat: a.lat, lng: a.lng, label: `${a.label}: ${a.address}` } : null; })();

  const inRupees = rupeeCart(items);
  const blocked = !items.length ? 'Your cart is empty.'
    : !inRupees ? 'Orders support INR-priced dishes only. Remove older items to continue.'
    : live.isLoading ? "Checking current prices…"
    : live.isError || !live.data ? "Could not verify prices. Return to the cart and retry."
    : kitchen.isLoading ? 'Checking the kitchen schedule...'
    : kitchen.isError || !kitchen.data ? "We couldn't confirm the kitchen schedule. Retry before placing an order."
    : kitchen.data.settings.paused ? (kitchen.data.reason || 'This kitchen has paused ordering.')
    : slots.isLoading ? 'Loading pickup windows...'
    : slots.isError ? "We couldn't load pickup windows. Retry."
    : slotList.length === 0 ? (kitchen.data.reason || 'This kitchen has no pickup windows in the next 7 days.')
    : !anyOpen ? `No pickup window can take this cart in the next 7 days. ${checkSlot(slotList[slotList.length - 1], lines, now).reason ?? ''}`.trim()
    : changed.length ? 'Prices changed. Accept the new prices first.'
    : unavailable.length ? 'Some portions are unavailable. Update your cart.'
    : null;

  // Idempotency key per exact payload, mirroring the website.
  const keyRef = useRef<{ sig: string; key: string }>({ sig: '', key: '' });
  const keyFor = (payload: unknown) => {
    const sig = JSON.stringify([userId, payload]);
    if (keyRef.current.sig !== sig) keyRef.current = { sig, key: newRequestKey() };
    return keyRef.current.key;
  };

  const submit = () => {
    setErr('');
    if (!signed) return setErr('Sign in to place an order.');
    if (blocked) return setErr(blocked);
    if (!slot) return setErr('Choose a pickup window.');
    if (!loc) return setErr('Choose a saved place or use your current location so we can check you are within 15 km.');
    if (!name.trim()) return setErr('Add your name.');
    if (phone.replace(/\D/g, '').length < 10) return setErr('Add a 10-digit mobile number the cook can reach.');
    if (!ack) return setErr('Confirm you’ll pay in cash at pickup to continue.');
    const chk = checkSlot(slotList.find((s) => s.at === slot), lines, Date.now());
    if (!chk.ok) { setSlot(''); return setErr(`That pickup window is no longer available: ${chk.reason}`); }
    const payload = {
      chefId: cid, scheduledAt: slot, paymentPreference: 'cash' as const, cashAtPickupConfirmed: ack,
      items: items.map((i) => ({ dishId: i.dishId, quantity: i.quantity, expectedPrice: i.price })),
      name: name.trim(), phone: phone.trim(), instructions: instructions.trim(), lat: loc.lat, lng: loc.lng,
    };
    place.mutate({ data: { ...payload, requestKey: keyFor(payload) } }, {
      onSuccess: (order) => {
        void qc.invalidateQueries({ queryKey: getListTestOrdersQueryKey() });
        void qc.invalidateQueries({ queryKey: getGetTestAnalyticsQueryKey() });
        void qc.invalidateQueries({ queryKey: getListKitchenSlotsQueryKey(cid) });
        keyRef.current = { sig: '', key: '' };
        clearCart();
        router.replace(`/order/${order.id}`);
      },
      onError: (e) => {
        if (errorStatus(e) === 409) { void live.refetch(); void slots.refetch(); }
        setErr(errorText(e, "We couldn't place the order. Your details are kept; try again."));
      },
    });
  };

  const acceptPrices = () => {
    changed.forEach(({ item, price }) => updatePrice(item.dishId, price));
  };

  if (!items.length) {
    return <View style={{ flex: 1, backgroundColor: c.background }}><Empty icon="shopping-bag" title="Nothing to check out" body="No fee is charged on an empty cart." action={<Btn label="Find a kitchen" onPress={() => router.replace('/')} />} /></View>;
  }

  if (!inRupees) {
    return <Empty icon="shopping-bag" title="Rupee prices required" body="Remove items without a rupee price before checkout." action={<Btn label="Review cart" onPress={() => router.replace('/cart')} />} />;
  }
  const day = days.find((d) => d.date === pickDate);
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <KeyboardAwareScrollViewCompat contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 140 }} keyboardShouldPersistTaps="handled">
        {!signed ? (
          <Card tone="shelf"><P bold>Sign in to place an order.</P><View style={{ marginTop: 10 }}><Btn label="Sign in" onPress={() => router.push('/sign-in' as never)} /></View></Card>
        ) : null}

        <Section n={1} title="Pickup from the kitchen" icon="home">
          <P muted size={13}>Exact address is shown once the cook accepts. Delivery is unavailable; no courier is connected.</P>
          {kitchen.data ? (
            <Text style={{ marginTop: 8, fontFamily: 'Inter_600SemiBold', color: kitchen.data.available ? c.success : c.primary }}>
              {kitchen.data.available ? 'Open now' : kitchen.data.settings.paused ? 'Paused' : 'Closed right now; schedule a later window below.'}
            </Text>
          ) : null}
        </Section>

        <Section n={2} title="Pickup window" icon="calendar">
          <P muted size={13}>Next 7 days, India time. Times are the cook's estimate.</P>
          {slots.isLoading ? <View style={{ marginTop: 10 }}><Skeleton h={40} /><Skeleton h={90} /></View>
            : slots.isError ? <ErrorBox message="Couldn't load pickup windows." onRetry={() => void slots.refetch()} />
            : days.length === 0 ? <Text style={[st.note, { color: c.mutedForeground, borderColor: c.border }]} testID="empty-slots">No pickup windows open this week. The kitchen may be paused, on holiday or fully booked.</Text>
            : (
              <>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 10 }}>
                  {days.map((d) => {
                    const open = d.slots.filter((x) => checkSlot(x, lines, now).ok).length;
                    return <Chip key={d.date} label={`${dateKeyLabel(d.date)} (${open})`} active={d.date === pickDate} onPress={() => { setPickDate(d.date); setSlot(''); }} testID={`date-${d.date}`} />;
                  })}
                </ScrollView>
                <View style={st.grid}>
                  {(day?.slots ?? []).map((x) => {
                    const ok = checkSlot(x, lines, now);
                    const on = slot === x.at;
                    return (
                      <Pressable key={x.at} disabled={!ok.ok} onPress={() => setSlot(x.at)} testID={`slot-${x.at}`}
                        style={[st.slot, { borderColor: on ? c.primary : c.border, backgroundColor: on ? c.primary : c.card, opacity: ok.ok ? 1 : 0.45 }]}>
                        <Text style={{ fontFamily: 'Inter_700Bold', color: on ? c.primaryForeground : c.foreground }}>{istTime(x.at)}</Text>
                        <Text style={{ fontSize: 11, fontFamily: 'Inter_400Regular', color: on ? c.primaryForeground : c.mutedForeground }}>{ok.ok ? `${x.remaining} portions left` : 'Unavailable'}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
        </Section>

        <Section n={3} title="Your location and contact" icon="map-pin">
          <Btn label="Manage saved places" variant="ghost" onPress={() => router.push('/addresses' as never)} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
            {saved.map((a) => <Chip key={a.id} label={a.label} active={placeId === String(a.id)} onPress={() => setPlaceId(String(a.id))} />)}
            <Chip label={here.status === 'requesting' ? 'Locating...' : here.location ? (here.location.label || 'Chosen place') : 'Use current location'} active={placeId === 'device'}
              onPress={() => { setPlaceId('device'); if (!here.location) void here.requestLocation(); }} testID="place-device" />
          </View>
          {here.status === 'denied' && placeId === 'device' ? <P muted size={12}>Location permission was denied. Choose a saved place, or allow location in Settings.</P> : null}
          {loc ? <P muted size={12}>Kitchens must be within {RADIUS_KM} km of {loc.label}.</P> : null}
          <View style={{ height: 10 }} />
          <Field label="Name" value={name} onChangeText={setName} maxLength={80} testID="input-name" />
          <Field label="Mobile" value={phone} onChangeText={setPhone} maxLength={30} keyboardType="phone-pad" testID="input-phone" />
          <Field label="Preparation instructions (optional)" value={instructions} onChangeText={setInstructions} maxLength={500} multiline placeholder="Less oil, no coriander, extra chutney" />
        </Section>

        <Section n={4} title="Cash at pickup" icon="credit-card">
          <P muted size={13}>Pay the cook when you collect your food. No online payment or delivery.</P>
          <View style={{ height: 10 }} />
          <Check checked={ack} onToggle={() => setAck((v) => !v)} testID="checkbox-cash-pickup">
            <P>I’ll collect my order and pay the cook in cash.</P>
          </Check>
        </Section>

        <Card>
          <H size={17}>Your tiffin</H>
          <P muted size={12}>From {items[0].kitchenName || items[0].chefName}</P>
          <View style={{ height: 8 }} />
          {items.map((i) => (
            <View key={i.dishId} style={st.row}>
              <P>{i.quantity} x {i.name}</P><P bold>{inr(i.price * i.quantity)}</P>
            </View>
          ))}
          {changed.length ? (
            <View style={[st.note, { borderColor: c.accent }]}>
              <P bold>Prices changed</P>
              {changed.map((x) => <P key={x.item.dishId} size={12}>{x.item.name}: {inr(x.item.price)} to {inr(x.price)}</P>)}
              <Pressable onPress={acceptPrices} testID="button-accept-prices"><Text style={{ color: c.primary, fontFamily: 'Inter_700Bold', marginTop: 6 }}>Accept new prices</Text></Pressable>
            </View>
          ) : null}
          <View style={[st.row, { borderTopWidth: 1, borderColor: c.border, paddingTop: 8, marginTop: 4 }]}><P muted>Food subtotal</P><P bold>{inr(subtotal)}</P></View>
          <View style={st.row}><P muted>Platform fee</P><P bold>{inr(0)}</P></View>
          <View style={st.row}><P bold>Total</P><P bold>{inr(subtotal)}</P></View>
          <P bold>Pay {inr(subtotal)} in cash at pickup</P>
          {slot ? <P size={12}>Pickup {istDateTime(slot)}</P> : null}
        </Card>
        {(kitchen.isError || slots.isError) ? <Btn label="Retry schedule check" variant="outline" onPress={() => { void kitchen.refetch(); void slots.refetch(); }} /> : null}
      </KeyboardAwareScrollViewCompat>
      <View style={[st.footer, { backgroundColor: c.card, borderColor: c.border, paddingBottom: insets.bottom + 12 }]}>
        {err || (blocked && !live.isLoading) ? <Text style={{ color: c.destructive, fontFamily: 'Inter_500Medium', marginBottom: 8 }} testID="text-checkout-error">{err || blocked}</Text> : null}
        <Btn label={`Place order · ${inr(subtotal)}`} onPress={submit} loading={place.isPending} disabled={!signed} testID="button-place-order" />
      </View>
    </View>
  );
}

function Section({ n, title, icon, children }: { n: number; title: string; icon: React.ComponentProps<typeof Feather>['name']; children: React.ReactNode }) {
  const c = useColors();
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <View style={[st.num, { backgroundColor: c.secondary }]}><Text style={{ fontFamily: 'Inter_700Bold', color: c.heading }}>{n}</Text></View>
        <Feather name={icon} size={16} color={c.heading} />
        <H size={16}>{title}</H>
      </View>
      {children}
    </Card>
  );
}

const st = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slot: { width: '31%', paddingVertical: 10, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
  note: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 12, padding: 12, marginTop: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  num: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, borderTopWidth: 1 },
});

import React, { useEffect, useRef, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useUser } from '@/lib/auth';
import { useApplyAsChef } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useCustomerLocation } from '@/hooks/useCustomerLocation';
import CustomerMap from '@/components/CustomerMap';
import { AddressSearch } from '@/components/AddressSearch';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { Btn, Card, ErrorBox, Field, H, P } from '@/components/kit';
import { normalizePhoneE164, PHONE_ERROR } from '@/lib/parity';
import { errorText } from '@/lib/market';

const STEPS = ['Profile', 'Kitchen', 'Review'];

/** Native chef application via the generated applyAsChef mutation (POST /api/chef/apply). */
export function ChefApply({ onSubmitted }: { onSubmitted: () => void }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useUser();
  const apply = useApplyAsChef();
  const dev = useCustomerLocation();
  const [step, setStep] = useState(0);
  const [f, setF] = useState({
    name: user?.fullName ?? '', kitchenName: '', contactEmail: user?.primaryEmailAddress?.emailAddress ?? '', tagline: '', bio: '', yearsCooking: '',
    address: '', pickupArea: '', pickupInstructions: '', phone: '',
  });
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [cert, setCert] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const wantPin = useRef(false);
  useEffect(() => {
    if (wantPin.current && dev.status === 'granted' && dev.location?.source === 'device') { wantPin.current = false; setPos({ lat: dev.location.lat, lng: dev.location.lng }); }
  }, [dev.location, dev.status]);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.contactEmail.trim()) && f.contactEmail.trim().length <= 254;
  const phoneValid = /^\+?[\d\s().-]+$/.test(f.phone.trim()) && !!normalizePhoneE164(f.phone);
  const profileValid = f.name.trim().length >= 2 && f.name.trim().length <= 80 && emailValid && phoneValid;
  const kitchenValid = !!pos && f.address.trim().length >= 5;

  const next = () => {
    setErr('');
    if (step === 0 && !profileValid) return setErr(!emailValid ? 'Enter a valid contact email.' : !phoneValid ? PHONE_ERROR : 'Enter your name (2 to 80 characters).');
    if (step === 1 && !kitchenValid) return setErr('Search and choose your pickup address, or use your current location, so the pin is set.');
    setStep(step + 1);
  };

  const submit = () => {
    if (!profileValid) { setStep(0); return setErr('Complete your name, contact email and phone number.'); }
    if (!kitchenValid || !pos) { setStep(1); return; }
    const phone = normalizePhoneE164(f.phone);
    if (phone === null) return setErr(PHONE_ERROR);
    setErr('');
    apply.mutate({ data: {
      name: f.name.trim(), kitchenName: f.kitchenName.trim(), contactEmail: f.contactEmail.trim(), tagline: f.tagline.trim(), bio: f.bio.trim(),
      yearsCooking: f.yearsCooking ? Math.min(80, parseInt(f.yearsCooking, 10) || 0) : 0, address: f.address.trim(), lat: pos.lat, lng: pos.lng,
      pickupArea: f.pickupArea.trim(), pickupInstructions: f.pickupInstructions.trim(), phone, foodHandlerCertified: cert,
    } }, {
      onSuccess: () => { setDone(true); onSubmitted(); },
      onError: (e) => setErr(errorText(e, 'Something went wrong. Please try again.')),
    });
  };

  if (done) {
    return (
      <View style={{ flex: 1, backgroundColor: c.background, padding: 24, justifyContent: 'center' }}>
        <H size={26}>Application received</H>
        <P muted>We are opening your kitchen. Your dashboard unlocks as soon as it is approved.</P>
        <Btn label="Refresh kitchen access" onPress={onSubmitted} style={{ marginTop: 16 }} />
        <Btn label="Back to the app" variant="ghost" onPress={() => router.replace('/')} />
      </View>
    );
  }

  return (
    <KeyboardAwareScrollViewCompat style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
      <Text style={{ color: c.primary, fontFamily: 'Inter_700Bold', fontSize: 11, letterSpacing: 1.5 }}>BECOME A NEIGHBOURHOOD CHEF</Text>
      <H size={26}>{step === 0 ? 'About you' : step === 1 ? 'Your kitchen' : 'Review and submit'}</H>
      <View style={{ flexDirection: 'row', gap: 6, marginVertical: 14 }}>
        {STEPS.map((s, i) => (
          <View key={s} style={{ flex: 1 }}>
            <View style={{ height: 4, borderRadius: 2, backgroundColor: i <= step ? c.primary : c.border }} />
            <Text style={{ fontSize: 11, marginTop: 4, color: i <= step ? c.primary : c.mutedForeground, fontFamily: 'Inter_600SemiBold' }}>{i + 1}. {s}</Text>
          </View>
        ))}
      </View>

      {step === 0 ? (
        <>
          <Field label="Your name" value={f.name} onChangeText={set('name')} maxLength={80} testID="apply-name" />
          <Field label="Contact email" value={f.contactEmail} onChangeText={set('contactEmail')} autoCapitalize="none" keyboardType="email-address" testID="apply-email" />
          <Field label="Phone" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" placeholder="98200 12345" testID="apply-phone" />
          <Field label="Kitchen name (optional)" value={f.kitchenName} onChangeText={set('kitchenName')} maxLength={100} />
          <Field label="Tagline (optional)" value={f.tagline} onChangeText={set('tagline')} maxLength={120} />
          <Field label="About your cooking (optional)" value={f.bio} onChangeText={set('bio')} maxLength={1000} multiline />
          <Field label="Years cooking (optional)" value={f.yearsCooking} onChangeText={(v) => set('yearsCooking')(v.replace(/\D/g, ''))} keyboardType="number-pad" />
        </>
      ) : step === 1 ? (
        <>
          <AddressSearch value={f.address} onChange={set('address')} onPick={(r) => { setF((x) => ({ ...x, address: r.label })); setPos({ lat: r.lat, lng: r.lng }); }} />
          <Btn label={dev.status === 'requesting' ? 'Locating...' : 'Use my current location for the pin'} variant="outline" icon="crosshair" onPress={() => { wantPin.current = true; void dev.requestLocation(); }} />
          {pos ? (
            <View style={{ height: 180, borderRadius: 12, overflow: 'hidden', marginVertical: 10 }}>
              <CustomerMap markers={[{ id: 'kitchen', lat: pos.lat, lng: pos.lng, title: f.kitchenName || 'Your kitchen', kind: 'dish' }]} userLocation={pos} />
            </View>
          ) : <P muted size={12}>No pin yet. Customers only see the approximate area until you accept.</P>}
          <Field label="Area shown publicly" value={f.pickupArea} onChangeText={set('pickupArea')} placeholder="Dadar West" />
          <Field label="Pickup instructions" value={f.pickupInstructions} onChangeText={set('pickupInstructions')} multiline />
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}><P bold>Food handler certified</P><P muted size={12}>Tick if you hold a food handling certificate.</P></View>
            <Switch value={cert} onValueChange={setCert} trackColor={{ true: c.heading, false: c.border }} testID="apply-cert" />
          </Card>
        </>
      ) : (
        <Card>
          <P bold>{f.name}{f.kitchenName ? ` · ${f.kitchenName}` : ''}</P>
          <P muted size={13}>{f.contactEmail} · {normalizePhoneE164(f.phone)}</P>
          <P size={13}>{f.address}</P>
          <P muted size={13}>Public area: {f.pickupArea || 'Not set'}</P>
          <P muted size={13}>Food handler certified: {cert ? 'Yes' : 'No'}</P>
          {f.tagline ? <P size={13}>{f.tagline}</P> : null}
        </Card>
      )}

      {err ? <ErrorBox message={err} /> : null}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
        {step > 0 ? <Btn label="Back" variant="outline" onPress={() => { setErr(''); setStep(step - 1); }} style={{ flex: 1 }} /> : <Btn label="Not now" variant="ghost" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={{ flex: 1 }} />}
        {step < 2 ? <Btn label="Continue" onPress={next} style={{ flex: 1 }} testID="apply-next" /> : <Btn label="Submit application" onPress={submit} loading={apply.isPending} style={{ flex: 1 }} testID="apply-submit" />}
      </View>
    </KeyboardAwareScrollViewCompat>
  );
}

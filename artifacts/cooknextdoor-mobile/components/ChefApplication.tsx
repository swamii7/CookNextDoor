import React, { useState } from 'react';
import { Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { getGetChefSessionQueryKey, useApplyAsChef } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { KeyboardAwareScrollViewCompat } from './KeyboardAwareScrollViewCompat';
import { Btn, Card, ErrorBox, Field, H, P } from './kit';
import { ChefPickupLocation, type PickupPin } from './ChefPickupLocation';
import { errorText } from '@/lib/market';
import { normalizePhoneE164, PHONE_ERROR } from '@/lib/parity';

export function ChefApplication() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const apply = useApplyAsChef();
  const [f, setF] = useState({ name: '', kitchenName: '', contactEmail: '', phone: '', address: '', pickupArea: '', pickupInstructions: '', tagline: '', bio: '', yearsCooking: '0' });
  const [pin, setPin] = useState<PickupPin | null>(null);
  const [trained, setTrained] = useState(false);
  const [error, setError] = useState('');
  const set = (key: keyof typeof f) => (v: string) => setF(prev => ({ ...prev, [key]: v }));
  const submit = async () => {
    setError('');
    if (f.name.trim().length < 2) return setError('Enter your full name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.contactEmail.trim())) return setError('Enter a valid contact email.');
    const phone = normalizePhoneE164(f.phone);
    if (!phone || !/^\+?[\d\s().-]+$/.test(f.phone.trim())) return setError(PHONE_ERROR);
    if (!pin || f.address.trim().length < 5) return setError('Confirm your pickup address and map pin.');
    const years = Number(f.yearsCooking);
    if (!Number.isInteger(years) || years < 0 || years > 80) return setError('Years cooking must be between 0 and 80.');
    try {
      await apply.mutateAsync({ data: { ...f, phone, name: f.name.trim(), contactEmail: f.contactEmail.trim(), address: f.address.trim(), yearsCooking: years, foodHandlerCertified: trained, ...pin } });
      await qc.invalidateQueries({ queryKey: getGetChefSessionQueryKey() });
    } catch (e) { setError(errorText(e, 'Could not submit your application.')); }
  };
  return <KeyboardAwareScrollViewCompat style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }} keyboardShouldPersistTaps="handled">
    <H>Open your kitchen</H>
    <P muted>Applications are accepted automatically for now. You can manage your kitchen here after submitting.</P>
    <Field label="Full name *" value={f.name} onChangeText={set('name')} maxLength={80} />
    <Field label="Kitchen name" value={f.kitchenName} onChangeText={set('kitchenName')} maxLength={100} />
    <Field label="Contact email *" value={f.contactEmail} onChangeText={set('contactEmail')} autoCapitalize="none" keyboardType="email-address" maxLength={254} />
    <Field label="Contact phone *" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" placeholder="+91…" maxLength={30} />
    <ChefPickupLocation address={f.address} onAddressChange={set('address')} pin={pin} onConfirm={setPin} />
    <Field label="Public pickup area" value={f.pickupArea} onChangeText={set('pickupArea')} maxLength={120} />
    <Field label="Pickup instructions" value={f.pickupInstructions} onChangeText={set('pickupInstructions')} maxLength={500} multiline />
    <Field label="Tagline" value={f.tagline} onChangeText={set('tagline')} maxLength={120} />
    <Field label="About your cooking" value={f.bio} onChangeText={set('bio')} maxLength={1000} multiline />
    <Field label="Years cooking" value={f.yearsCooking} onChangeText={set('yearsCooking')} keyboardType="number-pad" />
    <Card><View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><P>FSSAI registration or food-safety training (self-declared)</P></View><Switch accessibilityLabel="FSSAI registration or training declaration" value={trained} onValueChange={setTrained} /></View>
      <P muted>This declaration and application acceptance do not verify an FSSAI licence. Licence verification requires a separate review.</P>
      <P muted>Only test ordering is available. Payments and payouts are not activated.</P>
    </Card>
    {error ? <ErrorBox message={error} /> : null}
    <Btn label="Submit application" onPress={() => void submit()} loading={apply.isPending} testID="submit-chef-application" />
  </KeyboardAwareScrollViewCompat>;
}

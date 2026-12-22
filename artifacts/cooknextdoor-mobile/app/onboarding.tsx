import React, { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { useUser as useClerkUser } from '@clerk/expo';
import { useSaveMarketProfile, type MarketProfile } from '@workspace/api-client-react';
import { AUTH_MODE, useAuth, useUser } from '@/lib/auth';
import { myProfileKey } from '@/hooks/useMyProfile';
import { useColors } from '@/hooks/useColors';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { Btn, Field } from '@/components/kit';
import { errorText } from '@/lib/market';
import { EMAIL_ERROR, isEmailOrBlank, normalizePhoneE164, PHONE_ERROR } from '@/lib/parity';

type Extras = (name: string) => Promise<void>;
/** Clerk accounts also keep the name on the Clerk user. Best effort. */
function useClerkExtras(): Extras {
  const { user } = useClerkUser();
  return async (name) => {
    if (!user) return;
    const [firstName, ...rest] = name.split(/\s+/);
    try {
      await user.update({ firstName, lastName: rest.join(' ') || undefined });
    } catch { /* name fields may be off in Clerk; the app uses the saved profile name */ }
  };
}
const useNoExtras = (): Extras => async () => {};
const useExtras = AUTH_MODE === 'clerk' ? useClerkExtras : useNoExtras;

export default function Onboarding() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { userId, signOut } = useAuth();
  const { user } = useUser();
  const qc = useQueryClient();
  const save = useSaveMarketProfile();
  const saveExtras = useExtras();
  const signInPhone = user?.phone ?? '';
  const [name, setName] = useState(user?.firstName ? (user.fullName ?? user.firstName) : '');
  const [phone, setPhone] = useState(signInPhone.replace(/^\+91/, ''));
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const topPad = Platform.OS === 'web' ? 67 : insets.top + 16;

  const submit = async () => {
    const n = name.trim().replace(/\s+/g, ' ');
    const normalized = normalizePhoneE164(phone);
    if (n.length < 2) return setError('Enter your name.');
    if (!normalized) return setError(PHONE_ERROR);
    if (!isEmailOrBlank(email)) return setError(EMAIL_ERROR);
    setError('');
    setBusy(true);
    try {
      const saved = await save.mutateAsync({ data: { name: n, phone: normalized, ...(email.trim() ? { email: email.trim() } : {}) } });
      await saveExtras(n);
      // Setting the cached profile opens the app (the root layout watches it).
      qc.setQueryData<MarketProfile>(myProfileKey(userId), saved);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <KeyboardAwareScrollViewCompat
        contentContainerStyle={{ padding: 24, paddingTop: topPad, paddingBottom: 48 + (Platform.OS === 'web' ? 34 : insets.bottom) }}
        keyboardShouldPersistTaps="handled"
        bottomOffset={20}
      >
        <View style={[st.hero, { backgroundColor: c.secondary, borderRadius: c.radius * 2 }]}>
          <Image source={require('@/assets/images/brand-mark.png')} style={st.mark} contentFit="contain" accessibilityLabel="Cook Next Door" />
        </View>
        <Text style={[st.title, { color: c.heading }]}>What’s your name?</Text>
        <Text style={[st.sub, { color: c.mutedForeground }]}>Cooks see it when you order.</Text>

        <Field label="Full name" value={name} onChangeText={setName} maxLength={80} autoFocus autoComplete="name" textContentType="name" autoCapitalize="words" placeholder="e.g. Priya Sharma" testID="input-onboarding-name" />
        {/* Mobile comes from the OTP sign-in; only email sign-ins need to type it. */}
        {signInPhone ? null : <Field label="Mobile number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={30} autoComplete="tel" placeholder="98765 43210" testID="input-onboarding-phone" />}

        <Field label="Email (optional)" value={email} onChangeText={setEmail} maxLength={254} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" autoCapitalize="none" autoCorrect={false} returnKeyType="done" onSubmitEditing={() => void submit()} placeholder="you@example.com" testID="input-onboarding-email" />

        {error ? <Text style={[st.error, { color: c.destructive }]} testID="onboarding-error">{error}</Text> : null}
        <Btn label="Continue" loading={busy} onPress={() => void submit()} testID="button-onboarding-continue" style={{ marginTop: 8 }} />
        <Btn label="Use a different account" variant="ghost" disabled={busy} onPress={() => void signOut()} testID="button-onboarding-signout" style={{ marginTop: 8 }} />
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const st = StyleSheet.create({
  hero: { alignItems: 'center', paddingVertical: 18, marginBottom: 24 },
  mark: { width: 60, height: 60 },
  title: { fontSize: 26, lineHeight: 32, fontFamily: 'Inter_700Bold', marginBottom: 8 },
  sub: { fontSize: 15, lineHeight: 22, fontFamily: 'Inter_400Regular', marginBottom: 20 },
  error: { fontSize: 13, fontFamily: 'Inter_500Medium', marginBottom: 8 },
});

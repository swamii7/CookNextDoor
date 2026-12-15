import { Image } from 'expo-image';
import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, Platform, ActivityIndicator } from 'react-native';
import { useNavigation, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSignIn, useSignUp } from '@clerk/expo/legacy';
import { AUTH_MODE } from '@/lib/auth';
import { TestSignInScreen, AuthUnavailableScreen } from '@/components/TestSignIn';
import { useColors } from '@/hooks/useColors';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { INDIAN_MOBILE, toE164, formatLocal, requestCode, phoneError } from '@/lib/phoneAuth';

function ClerkPhoneSignInScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [digits, setDigits] = useState('');
  const [touched, setTouched] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);

  const valid = INDIAN_MOBILE.test(digits);
  const disabled = !signIn || !signUp || !valid || busy;
  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const onChange = (text: string) => {
    setRequestError(null);
    const local = text.replace(/[\s()-]/g, '').replace(/^\+91|^91(?=\d{10}$)/, '');
    setDigits(local);
    if (local.length >= 10) setTouched(true);
  };

  const onContinue = async () => {
    if (disabled || sending.current) return;
    sending.current = true;
    setBusy(true);
    setRequestError(null);
    try {
      await requestCode(toE164(digits), signIn, signUp);
      if (navigation.isFocused()) router.push('/verify-phone' as never);
    } catch (error) {
      setRequestError(phoneError(error));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };

  return (
    <View style={[s.container, { backgroundColor: c.background, paddingTop: topPad }]}>
      <KeyboardAwareScrollViewCompat contentContainerStyle={[s.scroll, { paddingBottom: 48 + (Platform.OS === 'web' ? 34 : insets.bottom) }]} keyboardShouldPersistTaps="handled">
        <View style={s.topRow}>
          <Pressable disabled={busy} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={10} testID="phone-close" accessibilityLabel="Close">
            <Ionicons name="close" size={24} color={c.foreground} />
          </Pressable>
        </View>

        <View style={[s.hero, { backgroundColor: c.secondary, borderRadius: c.radius * 2 }]}>
          <Image source={require('@/assets/images/brand-mark.png')} style={s.mark} contentFit="contain" accessibilityLabel="Cook Next Door" />
          <Text style={[s.kicker, { color: c.secondaryForeground }]}>COOK NEXT DOOR</Text>
        </View>

        <Text style={[s.title, { color: c.heading }]}>Your number, your neighbourhood table</Text>
        <Text style={[s.sub, { color: c.mutedForeground }]}>Sign in or join with your mobile number. We’ll text you a six-digit code.</Text>

        <Text style={[s.label, { color: c.foreground }]}>Mobile number</Text>
        <View style={[s.phoneRow, { backgroundColor: c.card, borderColor: touched && digits && !valid ? c.destructive : c.border, borderRadius: c.radius }]}>
          <View style={[s.prefix, { borderRightColor: c.border }]}><Text style={[s.prefixText, { color: c.foreground }]}>+91</Text></View>
          <TextInput
            style={[s.input, { color: c.foreground }]}
            value={formatLocal(digits)}
            onChangeText={onChange}
            onBlur={() => setTouched(true)}
            placeholder="98765 43210"
            placeholderTextColor={c.mutedForeground}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            autoComplete="tel"
            editable={!busy}
            returnKeyType="done"
            onSubmitEditing={onContinue}
            testID="phone-input"
            accessibilityLabel="Mobile number without country code"
          />
        </View>
        {touched && digits.length > 0 && !valid && (
          <Text style={[s.error, { color: c.destructive }]}>Enter a 10-digit Indian mobile number starting with 6, 7, 8 or 9.</Text>
        )}
        {requestError && <Text style={[s.error, { color: c.destructive }]} testID="phone-request-error">{requestError}</Text>}

        <Pressable
          style={[s.button, { backgroundColor: c.primary, borderRadius: c.radius }, disabled && { opacity: 0.45 }]}
          onPress={onContinue}
          disabled={disabled}
          testID="phone-continue"
          accessibilityState={{ disabled }}
        >
          {busy ? <ActivityIndicator color={c.primaryForeground} /> : (
            <Text style={[s.buttonText, { color: c.primaryForeground }]}>Send code</Text>
          )}
        </Pressable>

        <View style={s.divider}>
          <View style={[s.line, { backgroundColor: c.border }]} />
          <Text style={[s.dividerText, { color: c.mutedForeground }]}>or</Text>
          <View style={[s.line, { backgroundColor: c.border }]} />
        </View>

        <Pressable disabled={busy} style={[s.emailBtn, { borderColor: c.heading, borderRadius: c.radius }]} onPress={() => router.push('/email-sign-in' as never)} testID="link-email-sign-in">
          <Ionicons name="mail-outline" size={20} color={c.heading} />
          <Text style={[s.emailText, { color: c.heading }]}>Use email instead</Text>
        </Pressable>

        <View style={s.footer}>
          <Text style={[s.footerText, { color: c.mutedForeground }]}>New here? </Text>
          <Pressable disabled={busy} hitSlop={10} onPress={() => router.push('/sign-up' as never)} testID="link-sign-up"><Text style={[s.link, { color: c.primary }]}>Join with email</Text></Pressable>
        </View>

      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: 24 },
  topRow: { alignItems: 'flex-end', marginBottom: 8 },
  hero: { alignItems: 'center', paddingVertical: 22, marginBottom: 24 },
  mark: { width: 72, height: 72 },
  kicker: { marginTop: 8, fontSize: 12, letterSpacing: 2.4, fontFamily: 'Inter_700Bold' },
  title: { fontSize: 28, lineHeight: 34, fontFamily: 'Inter_700Bold', marginBottom: 8 },
  sub: { fontSize: 15, lineHeight: 22, fontFamily: 'Inter_400Regular', marginBottom: 20 },
  label: { fontSize: 14, fontFamily: 'Inter_600SemiBold', marginBottom: 8 },
  phoneRow: { flexDirection: 'row', alignItems: 'center', height: 56, borderWidth: 1.5, overflow: 'hidden' },
  prefix: { paddingHorizontal: 16, height: '100%', justifyContent: 'center', borderRightWidth: 1 },
  prefixText: { fontSize: 17, fontFamily: 'Inter_600SemiBold' },
  input: { flex: 1, height: '100%', paddingHorizontal: 14, fontSize: 18, letterSpacing: 1, fontFamily: 'Inter_500Medium' },
  error: { fontSize: 13, fontFamily: 'Inter_500Medium', marginTop: 8, marginLeft: 4 },
  button: { height: 54, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
  buttonText: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 24 },
  line: { flex: 1, height: 1 },
  dividerText: { paddingHorizontal: 16, fontSize: 14, fontFamily: 'Inter_500Medium' },
  emailBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, height: 54, borderWidth: 1.5 },
  emailText: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 28 },
  footerText: { fontSize: 15, fontFamily: 'Inter_400Regular' },
  link: { fontSize: 15, fontFamily: 'Inter_600SemiBold' },
});

export default function PhoneSignInScreen() {
  if (AUTH_MODE === 'local') return <TestSignInScreen />;
  if (AUTH_MODE === 'unavailable') return <AuthUnavailableScreen />;
  return <ClerkPhoneSignInScreen />;
}

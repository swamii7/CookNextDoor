import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, Platform, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useGetMobileSmsStatus, useRequestMobileSmsCode, useVerifyMobileSmsCode } from '@workspace/api-client-react';
import { AUTH_MODE } from '@/lib/auth';
import { TestSignInScreen, AuthUnavailableScreen } from '@/components/TestSignIn';
import { useColors } from '@/hooks/useColors';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { getConfirmedRequest, markCodeRequested, clearCodeRequest } from '@/lib/phoneAuth';

const RESEND_SECONDS = 30;
const E164_IN = /^\+91[6-9][0-9]{9}$/;

function ClerkVerifyPhoneScreen() {
  const router = useRouter();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ phone?: string }>();
  const phone = typeof params.phone === 'string' && E164_IN.test(params.phone) ? params.phone : null;
  const status = useGetMobileSmsStatus();
  const resend = useRequestMobileSmsCode();
  const verify = useVerifyMobileSmsCode();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());

  // Only a server-confirmed request (made in this app session) unlocks this screen.
  const confirmed = phone ? getConfirmedRequest(phone) : null;
  const ready = status.data?.enabled === true && !!confirmed;
  const remaining = confirmed ? Math.max(0, RESEND_SECONDS - Math.floor((now - confirmed.at) / 1000)) : 0;

  useEffect(() => {
    if (!ready || remaining <= 0) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [ready, remaining]);

  const changePhone = () => { clearCodeRequest(); router.replace('/sign-in' as never); };
  const canVerify = ready && /^[0-9]{6}$/.test(code) && !verify.isPending;
  const canResend = ready && remaining === 0 && !resend.isPending;

  const onVerify = () => {
    if (!canVerify || !phone) return;
    setError(null);
    // TODO: once the SMS provider + session exchange exists, finalize the session from the response and router.replace('/').
    verify.mutate({ data: { phone, code } }, { onError: () => setError('That code couldn’t be verified. Nothing was signed in.') });
  };
  const onResend = () => {
    if (!canResend || !phone) return;
    resend.mutate({ data: { phone } }, {
      onSuccess: () => { markCodeRequested(phone); setNow(Date.now()); },
      onError: () => setError('We couldn’t resend a code. No code was sent.'),
    });
  };

  const display = phone ? `+91 ${phone.slice(3, 8)} ${phone.slice(8)}` : 'No number entered';

  return (
    <View style={[s.container, { backgroundColor: c.background, paddingTop: Platform.OS === 'web' ? 67 : insets.top }]}>
      <KeyboardAwareScrollViewCompat contentContainerStyle={[s.scroll, { paddingBottom: 48 + (Platform.OS === 'web' ? 34 : insets.bottom) }]} keyboardShouldPersistTaps="handled">
        <Pressable onPress={changePhone} hitSlop={10} style={s.back} testID="verify-back" accessibilityLabel="Back to phone number">
          <Ionicons name="arrow-back" size={24} color={c.foreground} />
        </Pressable>

        <Text style={[s.title, { color: c.heading }]}>Enter your code</Text>
        <View style={s.phoneLine}>
          <Text style={[s.sub, { color: c.mutedForeground }]}>{ready ? 'Sent to ' : 'For '}<Text style={{ color: c.foreground, fontFamily: 'Inter_600SemiBold' }}>{display}</Text></Text>
          <Pressable onPress={changePhone} hitSlop={8} testID="verify-change-phone"><Text style={[s.link, { color: c.primary }]}>Change</Text></Pressable>
        </View>

        {!ready && (
          <View style={[s.note, { backgroundColor: c.card, borderColor: c.accent, borderRadius: c.radius }]} testID="verify-not-configured">
            <Ionicons name="construct-outline" size={22} color={c.heading} />
            <View style={{ flex: 1 }}>
              <Text style={[s.noteTitle, { color: c.foreground }]}>SMS setup pending — no code was sent</Text>
              <Text style={[s.noteBody, { color: c.mutedForeground }]}>
                {status.isLoading ? 'Checking SMS sign-in…' : 'Phone verification isn’t configured yet, so there’s nothing to enter here. Please sign in with email for now.'}
              </Text>
            </View>
          </View>
        )}

        <TextInput
          style={[s.code, { backgroundColor: c.card, borderColor: c.border, color: c.foreground, borderRadius: c.radius }, !ready && { opacity: 0.5 }]}
          value={code}
          onChangeText={(t) => { setError(null); setCode(t.replace(/\D/g, '').slice(0, 6)); }}
          placeholder="••••••"
          placeholderTextColor={c.mutedForeground}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          maxLength={6}
          editable={ready}
          testID="verify-code-input"
          accessibilityLabel="Six-digit verification code"
        />
        {error && <Text style={[s.error, { color: c.destructive }]}>{error}</Text>}

        <Pressable style={[s.button, { backgroundColor: c.primary, borderRadius: c.radius }, !canVerify && { opacity: 0.45 }]} onPress={onVerify} disabled={!canVerify} testID="verify-submit" accessibilityState={{ disabled: !canVerify }}>
          {verify.isPending ? <ActivityIndicator color={c.primaryForeground} /> : <Text style={[s.buttonText, { color: c.primaryForeground }]}>Verify</Text>}
        </Pressable>

        <Pressable style={s.secondary} onPress={onResend} disabled={!canResend} testID="verify-resend">
          <Text style={[s.link, { color: canResend ? c.primary : c.mutedForeground }]}>
            {!ready ? 'Resend unavailable' : remaining > 0 ? `Resend code in ${remaining}s` : 'Resend code'}
          </Text>
        </Pressable>

        <Pressable style={[s.emailBtn, { borderColor: c.heading, borderRadius: c.radius }]} onPress={() => router.replace('/email-sign-in' as never)} testID="verify-email-sign-in">
          <Ionicons name="mail-outline" size={20} color={c.heading} />
          <Text style={[s.emailText, { color: c.heading }]}>Sign in with email instead</Text>
        </Pressable>
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: 24 },
  back: { marginBottom: 20, alignSelf: 'flex-start' },
  title: { fontSize: 28, fontFamily: 'Inter_700Bold', marginBottom: 8 },
  phoneLine: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20, flexWrap: 'wrap' },
  sub: { fontSize: 15, fontFamily: 'Inter_400Regular' },
  note: { flexDirection: 'row', gap: 12, padding: 14, borderWidth: 1, marginBottom: 20, alignItems: 'flex-start' },
  noteTitle: { fontSize: 15, fontFamily: 'Inter_600SemiBold', marginBottom: 2 },
  noteBody: { fontSize: 14, lineHeight: 20, fontFamily: 'Inter_400Regular' },
  code: { height: 64, borderWidth: 1.5, textAlign: 'center', fontSize: 28, letterSpacing: 12, fontFamily: 'Inter_600SemiBold' },
  error: { fontSize: 13, fontFamily: 'Inter_500Medium', marginTop: 8 },
  button: { height: 54, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
  buttonText: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
  secondary: { height: 48, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  link: { fontSize: 15, fontFamily: 'Inter_600SemiBold' },
  emailBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, height: 54, borderWidth: 1.5, marginTop: 16 },
  emailText: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
});

export default function VerifyPhoneScreen() {
  if (AUTH_MODE === 'local') return <TestSignInScreen />;
  if (AUTH_MODE === 'unavailable') return <AuthUnavailableScreen />;
  return <ClerkVerifyPhoneScreen />;
}

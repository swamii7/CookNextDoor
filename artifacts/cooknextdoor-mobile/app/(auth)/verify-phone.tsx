import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, Platform, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSignIn, useSignUp } from '@clerk/expo/legacy';
import { AUTH_MODE } from '@/lib/auth';
import { TestSignInScreen, AuthUnavailableScreen } from '@/components/TestSignIn';
import { useColors } from '@/hooks/useColors';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { getChallenge, clearChallenge, submitChallenge, secondsLeft, phoneError } from '@/lib/phoneAuth';

function ClerkVerifyPhoneScreen() {
  const router = useRouter();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { signIn, setActive } = useSignIn();
  const { signUp } = useSignUp();
  const lock = useRef(false);
  const [busy, setBusy] = useState<'verify' | 'resend' | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());

  const confirmed = getChallenge();
  const phone = confirmed?.phone;
  const ready = !!confirmed && !!signIn && !!signUp;
  const remaining = confirmed ? secondsLeft(confirmed, now) : 0;

  useEffect(() => {
    if (remaining <= 0) return;
    const timer = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(timer);
  }, [now, remaining]);

  const changePhone = () => { clearChallenge(); router.replace('/sign-in' as never); };
  const canVerify = ready && /^[0-9]{6}$/.test(code) && !busy;
  const canResend = ready && remaining === 0 && !busy;

  const submit = async (action: 'verify' | 'resend') => {
    if (lock.current || !(action === 'verify' ? canVerify : canResend) || !ready) return;
    lock.current = true;
    setBusy(action);
    setError(null);
    try {
      const session = await submitChallenge(confirmed, signIn, signUp, action === 'verify' ? code : undefined);
      if (session) {
        await setActive({ session });
        clearChallenge();
        // The root layout now opens profile setup or home for the signed-in account.
      } else {
        setCode('');
        setNow(Date.now());
      }
    } catch (err) {
      setError(phoneError(err));
    } finally {
      lock.current = false;
      setBusy(null);
    }
  };

  const display = phone ? `+91 ${phone.slice(3, 8)} ${phone.slice(8)}` : 'No number entered';

  return (
    <View style={[s.container, { backgroundColor: c.background, paddingTop: Platform.OS === 'web' ? 67 : insets.top }]}>
      <KeyboardAwareScrollViewCompat contentContainerStyle={[s.scroll, { paddingBottom: 48 + (Platform.OS === 'web' ? 34 : insets.bottom) }]} keyboardShouldPersistTaps="handled">
        <Pressable disabled={!!busy} onPress={changePhone} hitSlop={10} style={s.back} testID="verify-back" accessibilityLabel="Back to phone number">
          <Ionicons name="arrow-back" size={24} color={c.foreground} />
        </Pressable>

        {!confirmed ? <>
          <Text style={[s.title, { color: c.heading }]}>{error ? 'Signup incomplete' : 'Request a code'}</Text>
          <Text accessibilityRole="alert" style={[s.sub, { color: c.foreground }]}>
            {error || 'Enter your mobile number first to request a code.'}
          </Text>
          <Pressable testID="phone-restart" onPress={changePhone} style={[s.button, { backgroundColor: c.primary, borderRadius: c.radius }]}>
            <Text style={[s.buttonText, { color: c.primaryForeground }]}>Back to phone sign-in</Text>
          </Pressable>
        </> : <>
            <Text style={[s.title, { color: c.heading }]}>Enter your code</Text>
            <View style={s.phoneLine}>
              <Text style={[s.sub, { color: c.mutedForeground }]}>{ready ? 'Sent to ' : 'For '}<Text style={{ color: c.foreground, fontFamily: 'Inter_600SemiBold' }}>{display}</Text></Text>
              <Pressable disabled={!!busy} onPress={changePhone} hitSlop={8} testID="verify-change-phone"><Text style={[s.link, { color: c.primary }]}>Change</Text></Pressable>
            </View>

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
              editable={ready && !busy}
              testID="verify-code-input"
              accessibilityLabel="Six-digit verification code"
            />
            {error && <Text accessibilityRole="alert" style={[s.error, { color: c.destructive }]}>{error}</Text>}

            <Pressable style={[s.button, { backgroundColor: c.primary, borderRadius: c.radius }, !canVerify && { opacity: 0.45 }]} onPress={() => submit('verify')} disabled={!canVerify} testID="verify-submit" accessibilityState={{ disabled: !canVerify }}>
              {busy === 'verify' ? <ActivityIndicator color={c.primaryForeground} /> : <Text style={[s.buttonText, { color: c.primaryForeground }]}>Verify</Text>}
            </Pressable>

            <Pressable style={s.secondary} onPress={() => submit('resend')} disabled={!canResend} testID="verify-resend">
              <Text style={[s.link, { color: canResend ? c.primary : c.mutedForeground }]}>
                {busy === 'resend' ? 'Sending…' : !ready ? 'Resend unavailable' : remaining > 0 ? `Resend code in ${remaining}s` : 'Resend code'}
              </Text>
            </Pressable>
        </>}

        <Pressable disabled={!!busy} style={[s.emailBtn, { borderColor: c.heading, borderRadius: c.radius }]} onPress={() => router.replace('/email-sign-in' as never)} testID="verify-email-sign-in">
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

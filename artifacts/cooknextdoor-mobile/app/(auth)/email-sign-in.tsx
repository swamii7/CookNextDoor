import { Image } from 'expo-image';
import React, { useRef, useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, Platform, ActivityIndicator } from 'react-native';
import { useSignIn } from '@clerk/expo/legacy';
import { sendEmailCode, verifyEmailCode, emailError, isReviewerEmail, reviewerSignIn } from '@/lib/emailAuth';
import { useSSO } from '@clerk/expo';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import { AUTH_MODE, SHOW_GOOGLE_AUTH } from '@/lib/auth';
import { TestSignInScreen, AuthUnavailableScreen } from '@/components/TestSignIn';
import { useColors } from '@/hooks/useColors';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

const useWarmUpBrowser = () => {
  useEffect(() => {
    if (!SHOW_GOOGLE_AUTH || Platform.OS !== 'android') return;
    void WebBrowser.warmUpAsync();
    return () => {
      void WebBrowser.coolDownAsync();
    };
  }, []);
};

WebBrowser.maybeCompleteAuthSession();

function ClerkSignInScreen() {
  useWarmUpBrowser();
  const { signIn, setActive } = useSignIn();
  const { startSSOFlow } = useSSO();
  const router = useRouter();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  
  const [emailAddress, setEmailAddress] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [remaining, setRemaining] = useState(0);
  const lock = useRef(false);
  const [code, setCode] = useState('');
  const [reviewer, setReviewer] = useState(false);

  const handleGoogleSignIn = useCallback(async () => {
    try {
      const { createdSessionId, setActive } = await startSSOFlow({
        strategy: 'oauth_google',
        redirectUrl: AuthSession.makeRedirectUri({ scheme: 'cooknextdoor-mobile' }),
      });
      if (createdSessionId && setActive) {
        await setActive({
          session: createdSessionId,
          navigate: ({ session }: any) => {
            if (session?.currentTask) return;
            // The root layout opens profile setup or home once signed in.
          }
        });
      }
    } catch (err) {
      console.error('OAuth error:', err);
    }
  }, [startSSOFlow, router]);

  useEffect(() => {
    if (!remaining) return;
    const timer = setTimeout(() => setRemaining(remaining - 1), 1000);
    return () => clearTimeout(timer);
  }, [remaining]);

  const disabled = busy || !signIn || (sent ? code.length !== 6 : !emailAddress.trim());
  const submit = async (resend = false) => {
    if (!signIn || lock.current || (resend ? remaining > 0 : disabled)) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      if (!sent && await isReviewerEmail(emailAddress)) {
        // App Review demo account: the code comes from the review notes, not an email.
        setReviewer(true);
        setCode('');
        setSent(true);
      } else if (reviewer && sent) {
        const session = await reviewerSignIn(signIn, emailAddress, code);
        await setActive({ session });
      } else if (!sent || resend) {
        await sendEmailCode(signIn, emailAddress);
        setCode('');
        setSent(true);
        setRemaining(30);
      } else {
        const session = await verifyEmailCode(signIn, code);
        await setActive({ session });
      }
    } catch (err) {
      setError(emailError(err));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: Platform.OS === 'web' ? 67 : insets.top }]}>
      <KeyboardAwareScrollViewCompat contentContainerStyle={[styles.scrollContent, { paddingBottom: 48 + (Platform.OS === 'web' ? 34 : insets.bottom) }]} keyboardShouldPersistTaps="handled">
        <View style={styles.topRow}>
          <Pressable disabled={busy} testID="email-close" accessibilityLabel="Close" onPress={() => router.replace('/sign-in' as never)} hitSlop={10}>
            <Ionicons name="arrow-back" size={24} color={colors.foreground} />
          </Pressable>
        </View>

        <View style={styles.header}>
          <Image source={require('@/assets/images/brand-logo.png')} style={{ width: 132, height: 116, alignSelf: 'center', marginBottom: 12 }} contentFit="contain" accessibilityLabel="Cook Next Door" />
          <Text style={[styles.title, { color: colors.heading }]}>{sent ? 'Enter your code' : 'Sign in with email'}</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>{sent ? (reviewer ? 'Enter the six-digit demo code.' : `We sent a six-digit code to ${emailAddress.trim()}.`) : 'Use the email on your existing account. New here? Join with your phone number.'}</Text>
        </View>

        {SHOW_GOOGLE_AUTH && <>
          <Pressable style={[styles.googleButton, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]} onPress={handleGoogleSignIn}>
            <Ionicons name="logo-google" size={20} color={colors.foreground} />
            <Text style={[styles.googleButtonText, { color: colors.foreground }]}>Continue with Google</Text>
          </Pressable>

          <View style={styles.divider}>
            <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
            <Text style={[styles.dividerText, { color: colors.mutedForeground }]}>or</Text>
            <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
          </View>
        </>}


        <TextInput
          key={sent ? 'code' : 'email'}
          testID={sent ? 'email-code' : 'email-input'}
          style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground, borderRadius: colors.radius }]}
          value={sent ? code : emailAddress}
          placeholder={sent ? 'Six-digit code' : 'Email address'}
          accessibilityLabel={sent ? 'Six-digit code' : 'Email address'}
          placeholderTextColor={colors.mutedForeground}
          onChangeText={value => {
            setError('');
            if (sent) setCode(value.replace(/\D/g, '').slice(0, 6));
            else setEmailAddress(value);
          }}
          editable={!busy}
          onSubmitEditing={() => submit()}
          keyboardType={sent ? 'number-pad' : 'email-address'}
          textContentType={sent ? 'oneTimeCode' : 'emailAddress'}
          autoCorrect={false}
          autoCapitalize="none"
        />
        {!!error && <Text accessibilityRole="alert" style={[styles.error, { color: colors.destructive }]}>{error}</Text>}
        <View nativeID="clerk-captcha" />
        <Pressable testID="email-submit" disabled={disabled} onPress={() => submit()}
          style={[styles.button, { backgroundColor: colors.primary, borderRadius: colors.radius, opacity: disabled ? 0.5 : 1 }]}>
          {busy ? <ActivityIndicator color={colors.primaryForeground} /> : (
            <Text style={[styles.buttonText, { color: colors.primaryForeground }]}>{sent ? 'Verify code' : 'Send code'}</Text>
          )}
        </Pressable>
        {sent && <>
          {!reviewer && <Pressable style={styles.secondaryButton} testID="email-resend" disabled={busy || remaining > 0} onPress={() => submit(true)}>
            <Text style={[styles.secondaryButtonText, { color: remaining ? colors.mutedForeground : colors.primary }]}>
              {remaining ? `Resend code in ${remaining}s` : 'Resend code'}
            </Text>
          </Pressable>}
          <Pressable style={styles.secondaryButton} testID="email-edit" disabled={busy} onPress={() => { setSent(false); setReviewer(false); setError(''); setCode(''); }}>
            <Text style={[styles.secondaryButtonText, { color: colors.primary }]}>Change email</Text>
          </Pressable>
        </>}
        <Pressable disabled={busy} style={styles.secondaryButton} onPress={() => router.replace('/sign-in')} testID="link-phone-sign-in">
          <Text style={[styles.secondaryButtonText, { color: colors.primary }]}>Sign in or join with phone</Text>
        </Pressable>
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 24,
    paddingBottom: 48,
  },
  topRow: {
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  header: {
    marginBottom: 32,
    marginTop: 8,
  },
  title: {
    fontSize: 28,
    fontFamily: 'Inter_700Bold',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    fontFamily: 'Inter_400Regular',
  },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 52,
    borderWidth: 1,
    marginBottom: 24,
    gap: 12,
  },
  googleButtonText: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    paddingHorizontal: 16,
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
  input: {
    height: 52,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 16,
    fontFamily: 'Inter_400Regular',
    marginBottom: 16,
  },
  button: {
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  buttonText: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
  secondaryButton: {
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  secondaryButtonText: {
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
  },
  error: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    marginTop: -8,
    marginBottom: 16,
    marginLeft: 4,
  }
});

export default function SignInScreen() {
  if (AUTH_MODE === 'local') return <TestSignInScreen />;
  if (AUTH_MODE === 'unavailable') return <AuthUnavailableScreen />;
  return <ClerkSignInScreen />;
}

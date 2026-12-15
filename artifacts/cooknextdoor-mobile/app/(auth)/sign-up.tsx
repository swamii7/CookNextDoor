import { Image } from 'expo-image';
import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, ActivityIndicator } from 'react-native';
import { useSignUp, useAuth, useSSO } from '@clerk/expo';
import { useRouter } from 'expo-router';
import * as AuthSession from 'expo-auth-session';
import { AUTH_MODE, SHOW_GOOGLE_AUTH } from '@/lib/auth';
import { TestSignUpScreen, AuthUnavailableScreen } from '@/components/TestSignIn';
import { useColors } from '@/hooks/useColors';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useWarmUpBrowser } from './email-sign-in';

function ClerkSignUpScreen() {
  useWarmUpBrowser();
  const { signUp, errors, fetchStatus } = useSignUp();
  const { isSignedIn } = useAuth();
  const { startSSOFlow } = useSSO();
  const router = useRouter();
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const [emailAddress, setEmailAddress] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');

  const handleGoogleSignUp = useCallback(async () => {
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
            router.replace('/');
          }
        });
      }
    } catch (err) {
      console.error('OAuth error:', err);
    }
  }, [startSSOFlow, router]);

  const handleSubmit = async () => {
    try {
      const result = await signUp.password({ emailAddress, password });
      const error = (result as any)?.error;
      if (error) {
        console.error(error);
        return;
      }
      await signUp.verifications.sendEmailCode();
    } catch (err) {
      console.error(err);
    }
  };

  const handleVerify = async () => {
    try {
      await signUp.verifications.verifyEmailCode({ code });
      if (signUp.status === 'complete') {
        await signUp.finalize({
          navigate: ({ session }: any) => {
            if (session?.currentTask) return;
            router.replace('/');
          }
        });
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (signUp?.status === 'complete' || isSignedIn) {
    return null;
  }

  if (
    signUp?.status === 'missing_requirements' &&
    signUp?.unverifiedFields.includes('email_address') &&
    signUp?.missingFields.length === 0
  ) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
        <KeyboardAwareScrollViewCompat contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.topRow}>
            <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace('/')} hitSlop={10}>
              <Ionicons name="close" size={24} color={colors.foreground} />
            </Pressable>
          </View>
          
          <Text style={[styles.title, { color: colors.heading }]}>Verify your email</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>We sent a code to {emailAddress}</Text>

          <TextInput
            style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground, borderRadius: colors.radius }]}
            value={code}
            placeholder="Enter verification code"
            placeholderTextColor={colors.mutedForeground}
            onChangeText={setCode}
            keyboardType="numeric"
            autoCapitalize="none"
          />
          {errors?.fields?.code && (
            <Text style={[styles.error, { color: colors.destructive }]}>{errors.fields.code.message}</Text>
          )}

          <Pressable 
            style={[styles.button, { backgroundColor: colors.primary, borderRadius: colors.radius }]} 
            onPress={handleVerify}
            disabled={fetchStatus === 'fetching'}
          >
            {fetchStatus === 'fetching' ? (
              <ActivityIndicator color={colors.primaryForeground} />
            ) : (
              <Text style={[styles.buttonText, { color: colors.primaryForeground }]}>Verify</Text>
            )}
          </Pressable>

          <Pressable style={styles.secondaryButton} onPress={() => signUp.verifications.sendEmailCode()}>
            <Text style={[styles.secondaryButtonText, { color: colors.primary }]}>I need a new code</Text>
          </Pressable>
        </KeyboardAwareScrollViewCompat>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <KeyboardAwareScrollViewCompat contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.topRow}>
          <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace('/')} hitSlop={10}>
            <Ionicons name="close" size={24} color={colors.foreground} />
          </Pressable>
        </View>

        <View style={styles.header}>
          <Image source={require('@/assets/images/brand-logo.png')} style={{ width: 132, height: 116, alignSelf: 'center', marginBottom: 12 }} contentFit="contain" accessibilityLabel="Cook Next Door" />
          <Text style={[styles.title, { color: colors.heading }]}>Join the neighborhood</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>Create an account to get started.</Text>
        </View>

        {SHOW_GOOGLE_AUTH && <>
          <Pressable style={[styles.googleButton, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]} onPress={handleGoogleSignUp}>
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
          style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground, borderRadius: colors.radius }]}
          value={emailAddress}
          placeholder="Email address"
          placeholderTextColor={colors.mutedForeground}
          onChangeText={setEmailAddress}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        {errors?.fields?.emailAddress && (
          <Text style={[styles.error, { color: colors.destructive }]}>{errors.fields.emailAddress.message}</Text>
        )}

        <TextInput
          style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground, borderRadius: colors.radius }]}
          value={password}
          placeholder="Password"
          placeholderTextColor={colors.mutedForeground}
          onChangeText={setPassword}
          secureTextEntry
        />
        {errors?.fields?.password && (
          <Text style={[styles.error, { color: colors.destructive }]}>{errors.fields.password.message}</Text>
        )}
        
        <View nativeID="clerk-captcha" />

        <Pressable 
          style={[
            styles.button, 
            { backgroundColor: colors.primary, borderRadius: colors.radius },
            (!emailAddress || !password || fetchStatus === 'fetching') && { opacity: 0.7 }
          ]} 
          onPress={handleSubmit}
          disabled={!emailAddress || !password || fetchStatus === 'fetching'}
        >
          {fetchStatus === 'fetching' ? (
            <ActivityIndicator color={colors.primaryForeground} />
          ) : (
            <Text style={[styles.buttonText, { color: colors.primaryForeground }]}>Create Account</Text>
          )}
        </Pressable>

        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: colors.mutedForeground }]}>Already have an account? </Text>
          <Pressable hitSlop={10} onPress={() => router.replace('/email-sign-in' as any)}>
            <Text style={[styles.link, { color: colors.primary }]}>Sign in</Text>
          </Pressable>
        </View>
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
    alignItems: 'flex-end',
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
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 32,
  },
  footerText: {
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
  },
  link: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
  error: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    marginTop: -8,
    marginBottom: 16,
    marginLeft: 4,
  }
});

export default function SignUpScreen() {
  if (AUTH_MODE === 'local') return <TestSignUpScreen />;
  if (AUTH_MODE === 'unavailable') return <AuthUnavailableScreen />;
  return <ClerkSignUpScreen />;
}

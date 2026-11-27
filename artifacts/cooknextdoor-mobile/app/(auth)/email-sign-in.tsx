import { Image } from 'expo-image';
import { FssaiRegisterNotice } from '@/components/FssaiRegisterNotice';
import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, Platform, ActivityIndicator } from 'react-native';
import { useSignIn, useSSO } from '@clerk/expo';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import { AUTH_MODE } from '@/lib/auth';
import { TestSignInScreen, AuthUnavailableScreen } from '@/components/TestSignIn';
import { useColors } from '@/hooks/useColors';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

export const useWarmUpBrowser = () => {
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    void WebBrowser.warmUpAsync();
    return () => {
      void WebBrowser.coolDownAsync();
    };
  }, []);
};

WebBrowser.maybeCompleteAuthSession();

function ClerkSignInScreen() {
  useWarmUpBrowser();
  const { signIn, errors, fetchStatus } = useSignIn();
  const { startSSOFlow } = useSSO();
  const router = useRouter();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  
  const [emailAddress, setEmailAddress] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');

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
      const result = await signIn.password({ emailAddress, password });
      const error = (result as any)?.error;
      if (error) {
        console.error(error);
        return;
      }

      if (signIn.status === 'complete') {
        await signIn.finalize({
          navigate: ({ session }: any) => {
            if (session?.currentTask) return;
            router.replace('/');
          }
        });
      } else if (signIn.status === 'needs_client_trust') {
        const emailCodeFactor = signIn.supportedSecondFactors.find(
          (factor: any) => factor.strategy === 'email_code'
        );
        if (emailCodeFactor) {
          await signIn.mfa.sendEmailCode();
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleVerify = async () => {
    try {
      await signIn.mfa.verifyEmailCode({ code });
      if (signIn.status === 'complete') {
        await signIn.finalize({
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

  if (signIn.status === 'needs_client_trust') {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
        <KeyboardAwareScrollViewCompat contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.topRow}>
            <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace('/')} hitSlop={10}>
              <Ionicons name="close" size={24} color={colors.foreground} />
            </Pressable>
          </View>
          
          <Text style={[styles.title, { color: colors.heading }]}>Verify your identity</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>We sent a code to your email.</Text>
          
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
              <Text style={[styles.buttonText, { color: colors.primaryForeground }]}>Verify Code</Text>
            )}
          </Pressable>
          
          <Pressable style={styles.secondaryButton} onPress={() => signIn.mfa.sendEmailCode()}>
            <Text style={[styles.secondaryButtonText, { color: colors.primary }]}>Resend Code</Text>
          </Pressable>
          <Pressable style={styles.secondaryButton} onPress={() => signIn.reset()}>
            <Text style={[styles.secondaryButtonText, { color: colors.mutedForeground }]}>Start Over</Text>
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
          <Text style={[styles.title, { color: colors.heading }]}>Welcome back</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>Sign in to your local table.</Text>
        </View>

        <Pressable style={[styles.googleButton, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]} onPress={handleGoogleSignIn}>
          <Ionicons name="logo-google" size={20} color={colors.foreground} />
          <Text style={[styles.googleButtonText, { color: colors.foreground }]}>Continue with Google</Text>
        </Pressable>

        <View style={styles.divider}>
          <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
          <Text style={[styles.dividerText, { color: colors.mutedForeground }]}>or</Text>
          <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
        </View>

        <TextInput
          style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground, borderRadius: colors.radius }]}
          value={emailAddress}
          placeholder="Email address"
          placeholderTextColor={colors.mutedForeground}
          onChangeText={setEmailAddress}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        {errors?.fields?.identifier && (
          <Text style={[styles.error, { color: colors.destructive }]}>{errors.fields.identifier.message}</Text>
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
            <Text style={[styles.buttonText, { color: colors.primaryForeground }]}>Sign In</Text>
          )}
        </Pressable>

        <Pressable style={styles.secondaryButton} onPress={() => router.replace('/sign-in' as any)} testID="link-phone-sign-in">
          <Text style={[styles.secondaryButtonText, { color: colors.primary }]}>Use mobile number instead</Text>
        </Pressable>

        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: colors.mutedForeground }]}>Don't have an account? </Text>
          <Pressable hitSlop={10} onPress={() => router.replace('/sign-up' as any)}>
            <Text style={[styles.link, { color: colors.primary }]}>Create one</Text>
          </Pressable>
        </View>

        <FssaiRegisterNotice />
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

export default function SignInScreen() {
  if (AUTH_MODE === 'local') return <TestSignInScreen />;
  if (AUTH_MODE === 'unavailable') return <AuthUnavailableScreen />;
  return <ClerkSignInScreen />;
}

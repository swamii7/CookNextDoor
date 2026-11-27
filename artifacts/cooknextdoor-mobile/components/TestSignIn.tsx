import { Image } from 'expo-image';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { FssaiRegisterNotice } from '@/components/FssaiRegisterNotice';
import { useColors } from '@/hooks/useColors';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { AuthPersistenceError, useAuth, useLocalTestLogin } from '@/lib/auth';

function Frame({ children }: { children: React.ReactNode }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  return (
    <View style={[s.container, { backgroundColor: c.background, paddingTop: topPad }]}>
      <KeyboardAwareScrollViewCompat
        contentContainerStyle={[s.scroll, { paddingBottom: 48 + (Platform.OS === 'web' ? 34 : insets.bottom) }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.topRow}>
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={10} testID="auth-close" accessibilityLabel="Close">
            <Ionicons name="close" size={24} color={c.foreground} />
          </Pressable>
        </View>
        <View style={[s.hero, { backgroundColor: c.secondary, borderRadius: c.radius * 2 }]}>
          <Image source={require('@/assets/images/brand-mark.png')} style={s.mark} contentFit="contain" accessibilityLabel="Cook Next Door" />
          <Text style={[s.kicker, { color: c.secondaryForeground }]}>COOK NEXT DOOR</Text>
        </View>
        {children}
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

function TestBadge() {
  const c = useColors();
  return (
    <View style={[s.badge, { borderColor: c.accent, backgroundColor: c.card, borderRadius: c.radius }]} testID="test-login-label">
      <Ionicons name="flask-outline" size={20} color={c.heading} />
      <View style={{ flex: 1 }}>
        <Text style={[s.badgeTitle, { color: c.foreground }]}>TEMPORARY TEST LOGIN</Text>
        <Text style={[s.badgeBody, { color: c.mutedForeground }]}>Use the login ID and password you were given. Phone codes and Google are off while testing.</Text>
      </View>
    </View>
  );
}

export function TestSignInScreen() {
  const c = useColors();
  const router = useRouter();
  const ctl = useLocalTestLogin();
  const { isSignedIn } = useAuth();
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const pwRef = useRef<TextInput>(null);

  if (!ctl) return null;
  const pending = ctl.isPending;

  const submit = async () => {
    if (pending) return;
    if (!loginId.trim() || !password) { setError('Enter both your login ID and password.'); return; }
    setError(null);
    try {
      const res = await ctl.login(loginId, password);
      if (!res.user) { setError('That login ID and password didn’t match a test account.'); return; }
      setPassword('');
      router.replace((res.user.role === 'chef' ? '/chef-portal' : '/') as never);
    } catch (e) {
      if (e instanceof AuthPersistenceError) { setError(`${e.message} Please try again.`); return; }
      const st = (e as { status?: number })?.status;
      setError(
        st === 401 || st === 400 ? 'That login ID and password didn’t match a test account.'
        : st === 403 || st === 404 ? 'Test login is switched off on this server.'
        : st === 429 ? 'Too many attempts. Wait a minute and try again.'
        : 'We couldn’t reach the kitchen. Check your connection and try again.',
      );
    }
  };

  const inputStyle = [s.input, { backgroundColor: c.card, borderColor: c.border, borderRadius: c.radius, color: c.foreground }];

  return (
    <Frame>
      <TestBadge />
      <Text style={[s.title, { color: c.heading }]}>Welcome back to the table</Text>
      <Text style={[s.sub, { color: c.mutedForeground }]}>Chefs land in their kitchen. Neighbours land on today’s menus.</Text>

      {isSignedIn ? <Text style={[s.info, { backgroundColor: c.secondary, color: c.secondaryForeground, borderRadius: c.radius }]}>You’re already signed in. Signing in again switches accounts.</Text> : null}

      {ctl.sessionError ? (
        <View style={[s.badge, { borderColor: c.border, backgroundColor: c.card, borderRadius: c.radius }]}>
          <Ionicons name="cloud-offline-outline" size={20} color={c.destructive} />
          <Text style={[s.badgeBody, { color: c.foreground, flex: 1 }]}>Couldn’t check your session.</Text>
          <Pressable onPress={ctl.retry} hitSlop={8} testID="session-retry"><Text style={[s.link, { color: c.primary }]}>Retry</Text></Pressable>
        </View>
      ) : null}

      {ctl.serverEnabled === false ? (
        <Text style={[s.error, { color: c.destructive }]} testID="test-login-off">Test login is switched off on this server.</Text>
      ) : (
        <>
          <Text style={[s.label, { color: c.foreground }]}>Login ID</Text>
          <TextInput
            style={inputStyle} value={loginId} onChangeText={(t) => { setLoginId(t); setError(null); }}
            placeholder="e.g. customer1" placeholderTextColor={c.mutedForeground}
            autoCapitalize="none" autoCorrect={false} autoComplete="username" textContentType="username"
            returnKeyType="next" onSubmitEditing={() => pwRef.current?.focus()} editable={!pending} maxLength={80}
            testID="input-login-id" accessibilityLabel="Login ID"
          />
          <Text style={[s.label, { color: c.foreground, marginTop: 16 }]}>Password</Text>
          <TextInput
            ref={pwRef} style={inputStyle} value={password} onChangeText={(t) => { setPassword(t); setError(null); }}
            secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="password" textContentType="password"
            returnKeyType="go" onSubmitEditing={submit} editable={!pending} maxLength={200}
            testID="input-password" accessibilityLabel="Password"
          />
          {error ? <Text style={[s.error, { color: c.destructive }]} testID="login-error" accessibilityLiveRegion="polite">{error}</Text> : null}
          <Pressable
            style={[s.button, { backgroundColor: c.primary, borderRadius: c.radius }, pending && { opacity: 0.6 }]}
            onPress={submit} disabled={pending} testID="button-sign-in" accessibilityState={{ disabled: pending, busy: pending }}
          >
            {pending ? <ActivityIndicator color={c.primaryForeground} /> : <Text style={[s.buttonText, { color: c.primaryForeground }]}>Sign in</Text>}
          </Pressable>
        </>
      )}
      <FssaiRegisterNotice />
    </Frame>
  );
}

export function TestSignUpScreen() {
  const c = useColors();
  const router = useRouter();
  return (
    <Frame>
      <TestBadge />
      <Text style={[s.title, { color: c.heading }]}>New accounts are paused</Text>
      <Text style={[s.sub, { color: c.mutedForeground }]}>During test login, only the prepared chef and customer accounts can sign in. Sign-up opens with real sign-in.</Text>
      <Pressable style={[s.button, { backgroundColor: c.primary, borderRadius: c.radius }]} onPress={() => router.replace('/sign-in' as never)} testID="link-sign-in">
        <Text style={[s.buttonText, { color: c.primaryForeground }]}>Go to test sign-in</Text>
      </Pressable>
    </Frame>
  );
}

export function AuthUnavailableScreen() {
  const c = useColors();
  const router = useRouter();
  return (
    <Frame>
      <Text style={[s.title, { color: c.heading }]} testID="auth-unavailable">Sign-in is unavailable</Text>
      <Text style={[s.sub, { color: c.mutedForeground }]}>This build isn’t connected to an account service, so nobody can sign in right now. You can still browse dishes and kitchens.</Text>
      <Pressable style={[s.button, { backgroundColor: c.primary, borderRadius: c.radius }]} onPress={() => router.replace('/')} testID="link-browse">
        <Text style={[s.buttonText, { color: c.primaryForeground }]}>Browse today’s menus</Text>
      </Pressable>
    </Frame>
  );
}

const s = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: 24 },
  topRow: { alignItems: 'flex-end', marginBottom: 8 },
  hero: { alignItems: 'center', paddingVertical: 22, marginBottom: 20 },
  mark: { width: 72, height: 72 },
  kicker: { marginTop: 8, fontSize: 12, letterSpacing: 2.4, fontFamily: 'Inter_700Bold' },
  badge: { flexDirection: 'row', gap: 12, padding: 14, borderWidth: 1.5, borderStyle: 'dashed', marginBottom: 20, alignItems: 'flex-start' },
  badgeTitle: { fontSize: 12, letterSpacing: 1.6, fontFamily: 'Inter_700Bold', marginBottom: 2 },
  badgeBody: { fontSize: 14, lineHeight: 20, fontFamily: 'Inter_400Regular' },
  title: { fontSize: 28, lineHeight: 34, fontFamily: 'Inter_700Bold', marginBottom: 8 },
  sub: { fontSize: 15, lineHeight: 22, fontFamily: 'Inter_400Regular', marginBottom: 20 },
  info: { fontSize: 14, lineHeight: 20, padding: 12, marginBottom: 16, fontFamily: 'Inter_500Medium', overflow: 'hidden' },
  label: { fontSize: 14, fontFamily: 'Inter_600SemiBold', marginBottom: 8 },
  input: { height: 54, borderWidth: 1.5, paddingHorizontal: 16, fontSize: 16, fontFamily: 'Inter_500Medium' },
  error: { fontSize: 13, fontFamily: 'Inter_500Medium', marginTop: 12, marginLeft: 4 },
  button: { height: 54, alignItems: 'center', justifyContent: 'center', marginTop: 22 },
  buttonText: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
  link: { fontSize: 15, fontFamily: 'Inter_600SemiBold' },
});

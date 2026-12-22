import React, { useEffect, useRef } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ActivityIndicator, Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { CartProvider } from '@/context/CartContext';
import { ClerkLoaded, ClerkLoading, ClerkProvider, useAuth as useClerkAuth } from '@clerk/expo';
import { usePush } from '@/lib/push';
import { useMyProfile } from '@/hooks/useMyProfile';
import { setGuest, useGuest } from '@/lib/guest';
import { useAuth, AUTH_MODE, CLERK_PUBLISHABLE_KEY, ClerkAuthFacade, LocalAuthFacade, UnavailableAuthFacade } from '@/lib/auth';
import { tokenCache } from '@clerk/expo/token-cache';
import { setAuthTokenGetter, setBaseUrl, setRequestCredentials } from '@workspace/api-client-react';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

const API_ORIGIN = `https://${process.env.EXPO_PUBLIC_DOMAIN}`;
setBaseUrl(API_ORIGIN);

// Mobile web preview + local test login: the session is an HttpOnly cookie on the
// API origin, so every API request from the browser must carry credentials.
setRequestCredentials(AUTH_MODE === 'local' && Platform.OS === 'web' ? 'include' : undefined);

const clerkPublishableKey = CLERK_PUBLISHABLE_KEY;
const clerkProxyUrl = undefined;

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

function AuthTokenBridge() {
  const { getToken, userId, isLoaded } = useClerkAuth();
  const lastUser = useRef<string | null | undefined>(undefined);

  // Account isolation: wipe every cached query whenever the signed-in account changes
  // (sign-in, sign-out, or switch) so one customer/chef never sees another's data.
  useEffect(() => {
    if (!isLoaded) return;
    const next = userId ?? null;
    // Only when leaving an account (sign-out or switch). Clearing on sign-in would cancel the
    // profile request the app is already waiting on and leave the start-up spinner stuck.
    if (lastUser.current && lastUser.current !== next) queryClient.clear();
    lastUser.current = next;
  }, [userId, isLoaded]);

  useEffect(() => {
    setAuthTokenGetter(() => getToken());
    return () => setAuthTokenGetter(null);
  }, [getToken]);

  return null;
}

function FullScreenLoader() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FAF6EC' }}>
      <ActivityIndicator color="#B4532A" />
    </View>
  );
}

function RootLayoutNav() {
  const { isLoaded, isSignedIn, userId, mode } = useAuth();
  const profile = useMyProfile();

  // Login first: signed-out customers see only sign-in; new accounts then fill in their
  // details; returning customers with a saved profile go straight to home.
  // With no sign-in configured at all ('unavailable'), keep the app browsable.
  const gate = mode !== 'unavailable';
  // Never hold a signed-in customer on the spinner for more than a few seconds.
  const [profileSlow, setProfileSlow] = React.useState(false);
  const profileWaiting = !!isSignedIn && profile.query.isLoading;
  useEffect(() => {
    if (!profileWaiting) { setProfileSlow(false); return; }
    const t = setTimeout(() => setProfileSlow(true), 8000);
    return () => clearTimeout(t);
  }, [profileWaiting]);
  const loading = gate && (!isLoaded || (profileWaiting && !profileSlow));
  // If the profile can't be loaded (e.g. offline or slow), don't lock the customer out.
  const needsProfile = gate && isSignedIn && !profile.complete && !profile.query.isError && !profileWaiting;
  const guest = useGuest();
  useEffect(() => { if (isSignedIn) setGuest(false); }, [isSignedIn]);
  const showAuth = gate && !isSignedIn;
  // Guests browse the app; screens that need an account show their own "Sign in" prompt.
  const showApp = !gate || (isSignedIn && !needsProfile) || (guest && !isSignedIn);
  // Register push (and open tapped notifications) only once the main app is on screen.
  usePush(isLoaded && isSignedIn && showApp && !loading ? userId : null);
  if (loading) return <FullScreenLoader />;

  return (
    <Stack screenOptions={{ headerBackTitle: 'Back' }}>
      <Stack.Protected guard={showApp}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="profile" options={{ title: 'Contact details' }} />
        <Stack.Screen name="addresses" options={{ title: 'Saved places' }} />
        <Stack.Screen name="support" options={{ title: 'Customer care' }} />
        <Stack.Screen name="history" options={{ title: 'Historical purchases' }} />
        <Stack.Screen name="historical-order/[id]" options={{ title: 'Historical receipt' }} />
        <Stack.Screen name="dish/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="chef/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="search" options={{ headerShown: false, animation: "fade" }} />
        <Stack.Screen name="cart" options={{ title: 'Your Cart' }} />
        <Stack.Screen name="checkout" options={{ title: 'Checkout' }} />
        <Stack.Screen
          name="pay"
          options={{ title: 'Payment', gestureEnabled: false }}
        />
        <Stack.Screen name="order/[id]" options={{ title: 'Order' }} />
        <Stack.Screen name="orders/[id]" options={{ title: 'Order' }} />
        <Stack.Screen name="test-orders/[id]" options={{ title: 'Order' }} />
        <Stack.Screen name="favorites" options={{ title: 'Favourites' }} />
        <Stack.Screen name="tiffin/index" options={{ title: 'My tiffin plans' }} />
        <Stack.Screen name="tiffin/subscribe" options={{ title: 'Subscribe to tiffin' }} />
        <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
      </Stack.Protected>
      <Stack.Protected guard={showAuth || !gate}>
        <Stack.Screen
          name="(auth)"
          options={guest ? { headerShown: false, presentation: 'modal' } : { headerShown: false, gestureEnabled: false, animation: 'fade' }}
        />
      </Stack.Protected>
      <Stack.Protected guard={needsProfile}>
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false, animation: 'fade' }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  const app = (
    <CartProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardProvider>
          <RootLayoutNav />
        </KeyboardProvider>
      </GestureHandlerRootView>
    </CartProvider>
  );

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        {AUTH_MODE === 'clerk' ? (
          <ClerkProvider
            {...{ __experimental_disableNativeClientSync: true }}
            publishableKey={clerkPublishableKey}
            proxyUrl={clerkProxyUrl}
            tokenCache={tokenCache}
          >
            <ClerkLoading>
              <View
                style={{
                  flex: 1,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: '#FAF6EC',
                }}
              >
                <ActivityIndicator color="#B4532A" />
              </View>
            </ClerkLoading>
            <ClerkLoaded>
              <QueryClientProvider client={queryClient}>
                <AuthTokenBridge />
                <ClerkAuthFacade>{app}</ClerkAuthFacade>
              </QueryClientProvider>
            </ClerkLoaded>
          </ClerkProvider>
        ) : (
          <QueryClientProvider client={queryClient}>
            {AUTH_MODE === 'local' ? (
              <LocalAuthFacade>{app}</LocalAuthFacade>
            ) : (
              <UnavailableAuthFacade>{app}</UnavailableAuthFacade>
            )}
          </QueryClientProvider>
        )}
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

import React from 'react';
import { ChefCtx } from '@/context/ChefPortalContext';
import { View } from 'react-native';
import { ChefApplication } from '@/components/ChefApplication';
import { router, Stack } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { getGetChefSessionQueryKey, useGetChefSession } from '@workspace/api-client-react';
import { FssaiRegisterNotice } from '@/components/FssaiRegisterNotice';
import { useColors } from '@/hooks/useColors';
import { Btn, Empty, Skeleton } from '@/components/kit';


/** Role guard mirroring the website ChefGate: only approved chefs reach the portal. */
export default function ChefPortalLayout() {
  const c = useColors();
  const { isLoaded, isSignedIn, userId } = useAuth();
  const session = useGetChefSession({ query: { queryKey: [...getGetChefSessionQueryKey(), userId], enabled: isLoaded && !!isSignedIn, staleTime: 30_000 } });
  const wrap = (node: React.ReactNode) => (
    <View style={{ flex: 1, backgroundColor: c.background, justifyContent: 'center' }}>
      {node}
      <View style={{ alignItems: 'center' }}><Btn label="Back to the app" variant="ghost" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} /></View>
    </View>
  );

  if (!isLoaded || (isSignedIn && session.isLoading)) return wrap(<View style={{ padding: 24 }}><Skeleton h={120} /><Skeleton h={80} /></View>);
  if (!isSignedIn) return wrap(<Empty icon="lock" title="Sign in to your kitchen" body="The Chef Portal is for approved neighbourhood cooks." action={<View style={{ alignItems: 'center', alignSelf: 'stretch' }}><Btn label="Sign in" onPress={() => router.push('/sign-in' as never)} /><View style={{ alignSelf: 'stretch', paddingHorizontal: 24 }}><FssaiRegisterNotice /></View></View>} />);
  if (session.isError || !session.data) return wrap(<Empty icon="alert-circle" title="Something went wrong" body="We couldn't load your kitchen right now." action={<Btn label="Retry" onPress={() => void session.refetch()} />} />);
  const st = session.data.status;
  if (st === 'none') {
    return wrap(<ChefApplication key={userId} />);
  }
  if (st === 'pending') return wrap(<Empty icon="clock" title="Activate your kitchen" body="Applications are automatically accepted for now. Refresh to unlock your dashboard." action={<Btn label="Refresh kitchen access" onPress={() => void session.refetch()} />} />);
  if (st === 'rejected' || !session.data.chefId) return wrap(<Empty icon="x-circle" title="Application declined" body="Your chef application wasn't approved this time. Contact support if you think this is a mistake." />);

  return (
    <ChefCtx.Provider key={`${userId}:${session.data.chefId}`} value={{ chefId: session.data.chefId, name: session.data.name ?? null }}>
      <Stack screenOptions={{ headerBackTitle: 'Back', headerTintColor: c.primary, headerStyle: { backgroundColor: c.background }, headerTitleStyle: { fontFamily: 'Inter_700Bold', color: c.heading } }}>
        <Stack.Screen name="index" options={{ title: 'Chef Portal' }} />
        <Stack.Screen name="orders" options={{ title: 'Kitchen orders' }} />
        <Stack.Screen name="menu" options={{ title: 'Menu' }} />
        <Stack.Screen name="tiffin" options={{ title: 'Tiffin plans' }} />
        <Stack.Screen name="dish" options={{ title: 'Dish' }} />
        <Stack.Screen name="kitchen" options={{ title: 'Kitchen profile' }} />
        <Stack.Screen name="schedule" options={{ title: 'Availability' }} />
        <Stack.Screen name="cashout" options={{ title: 'Earnings and cashout' }} />
        <Stack.Screen name="feedback" options={{ title: 'Ratings' }} />
        <Stack.Screen name="reviews" options={{ title: 'Customer reviews' }} />
      </Stack>
    </ChefCtx.Provider>
  );
}

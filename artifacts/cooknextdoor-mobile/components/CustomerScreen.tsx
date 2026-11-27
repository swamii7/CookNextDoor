import React from 'react';
import { Platform } from 'react-native';
import { useAuth } from '@/lib/auth';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollViewCompat } from './KeyboardAwareScrollViewCompat';
import { Btn, Empty, Skeleton } from './kit';
import { useColors } from '@/hooks/useColors';

// Remount all drafts on account transitions, before rendering account-owned data.
export function CustomerGate({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, userId } = useAuth();
  if (!isLoaded) return <Skeleton />;
  if (!isSignedIn) return <Empty icon="lock" title="Sign in to continue" action={<Btn label="Sign in" onPress={() => router.push('/sign-in' as never)} />} />;
  return <React.Fragment key={userId}>{children}</React.Fragment>;
}

export function CustomerScreen({ children }: { children: React.ReactNode }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return <KeyboardAwareScrollViewCompat style={{ flex: 1, backgroundColor: c.background }} contentContainerStyle={{ padding: 16, paddingBottom: Math.max(insets.bottom, Platform.OS === 'web' ? 34 : 16) }} bottomOffset={20} keyboardShouldPersistTaps="handled">{children}</KeyboardAwareScrollViewCompat>;
}

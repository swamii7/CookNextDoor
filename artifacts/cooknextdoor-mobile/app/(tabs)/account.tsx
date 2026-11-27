import React, { useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, Platform, Linking, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { useUser, useAuth, useClerk } from '@/lib/auth';
import { router } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import {
  getGetChefSessionQueryKey,
  getListNotificationsQueryKey,
  useGetChefSession,
  useListNotifications,
} from '@workspace/api-client-react';
import { Image } from 'expo-image';
import { SUPPORT_EMAIL } from '@/lib/parity';

function CustomerCareCard() {
  const colors = useColors();
  const handleSupport = () => {
    router.push('/support' as never);
  };

  return (
    <Pressable 
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}
      onPress={handleSupport}
      testID="link-customer-care"
    >
      <View style={styles.cardRow}>
        <Feather name="mail" size={20} color={colors.primary} />
        <View style={styles.cardTextContainer}>
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>Customer care</Text>
          <Text style={[styles.cardSubtitle, { color: colors.mutedForeground }]}>Open a case and read replies</Text>
        </View>
        <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
      </View>
    </Pressable>
  );
}

function SignedOutView() {
  const colors = useColors();

  return (
    <View style={styles.signedOutContainer}>
      <View style={[styles.signedOutAvatar, { backgroundColor: colors.secondary }]}>
        <Feather name="user" size={32} color={colors.primary} />
      </View>
      
      <Text style={[styles.signedOutTitle, { color: colors.foreground }]}>Pull up a chair</Text>
      <Text style={[styles.signedOutSubtitle, { color: colors.mutedForeground }]}>
        Sign in to keep track of your orders and get to know the cooks in your neighborhood.
      </Text>
      
      <Pressable
        onPress={() => router.push('/sign-in' as any)}
        style={[styles.primaryButton, { backgroundColor: colors.primary, borderRadius: colors.radius }]}
        testID="link-sign-in"
      >
        <Text style={[styles.primaryButtonText, { color: colors.primaryForeground }]}>Sign In</Text>
      </Pressable>
      
      <Pressable
        onPress={() => router.push('/sign-up' as any)}
        style={[styles.secondaryButton, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}
        testID="link-sign-up"
      >
        <Text style={[styles.secondaryButtonText, { color: colors.foreground }]}>Create Account</Text>
      </Pressable>

      <Text style={[styles.helpText, { color: colors.mutedForeground }]}>
        Need a hand? Reach customer care at{' '}
        <Text style={[styles.helpLink, { color: colors.primary }]} onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}>
          {SUPPORT_EMAIL}
        </Text>
      </Text>
    </View>
  );
}

function SignedInView() {
  const { user } = useUser();
  const { signOut } = useClerk();
  const [signingOut, setSigningOut] = React.useState(false);
  const onSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
    } catch (e) {
      const msg = e instanceof Error && e.name === 'AuthPersistenceError' ? e.message : 'We couldn’t sign you out. You’re still signed in — check your connection and try again.';
      if (Platform.OS === 'web') window.alert(msg); else Alert.alert('Sign out failed', msg);
    } finally {
      setSigningOut(false);
    }
  };
  const colors = useColors();
  const { data: notificationsData } = useListNotifications({
    query: {
      queryKey: [...getListNotificationsQueryKey(), user?.id],
      enabled: !!user,
    },
  });
  const { data: chefSession, isLoading: isChefSessionLoading } =
    useGetChefSession({
      query: {
        queryKey: [...getGetChefSessionQueryKey(), user?.id],
        enabled: !!user,
        staleTime: 30_000,
      },
    });
  
  const unreadCount = notificationsData?.unreadCount || 0;
  
  const name = user?.fullName || user?.primaryEmailAddress?.emailAddress?.split('@')[0] || 'Neighbor';

  const handleChefDestination = async () => {
    router.push('/chef-portal' as any);
  };

  return (
    <View style={styles.signedInContainer}>
      <View style={[styles.profileCard, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
        {user?.imageUrl ? (
          <Image source={{ uri: user.imageUrl }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatarPlaceholder, { backgroundColor: colors.secondary }]}>
            <Feather name="user" size={24} color={colors.primary} />
          </View>
        )}
        <View style={styles.profileInfo}>
          <Text style={[styles.profileName, { color: colors.foreground }]} testID="text-account-name" numberOfLines={1}>{name}</Text>
          <Text style={[styles.profileEmail, { color: colors.mutedForeground }]} numberOfLines={1}>
            {user?.secondaryLabel}
          </Text>
        </View>
      </View>

      <View style={[styles.menuGroup, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
        {([['Contact details', '/profile'], ['Saved places', '/addresses']] as const).map(([label, path]) => (
          <Pressable key={path} style={styles.menuItem} onPress={() => router.push(path as never)}>
            <Feather name={path === '/profile' ? 'user' : 'map-pin'} size={20} color={colors.primary} />
            <Text style={[styles.menuItemText, { color: colors.foreground }]}>{label}</Text>
            <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
          </Pressable>
        ))}
        <Pressable
          style={styles.menuItem}
          testID="link-account-orders"
          onPress={() => router.push('/orders' as any)}
        >
          <Feather name="calendar" size={20} color={colors.primary} />
          <Text style={[styles.menuItemText, { color: colors.foreground }]}>My Orders</Text>
          <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
        </Pressable>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Pressable
          style={styles.menuItem}
          testID="link-account-favorites"
          onPress={() => router.push('/favorites' as any)}
        >
          <Feather name="heart" size={20} color={colors.primary} />
          <Text style={[styles.menuItemText, { color: colors.foreground }]}>Favourites</Text>
          <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
        </Pressable>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Pressable
          style={styles.menuItem}
          testID="link-account-notifications"
          onPress={() => router.push('/notifications' as any)}
        >
          <Feather name="bell" size={20} color={colors.primary} />
          <Text style={[styles.menuItemText, { color: colors.foreground }]}>Notifications</Text>
          {unreadCount > 0 && (
            <View style={[styles.badge, { backgroundColor: colors.primary }]}>
              <Text style={[styles.badgeText, { color: colors.primaryForeground }]}>{unreadCount}</Text>
            </View>
          )}
          <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
        </Pressable>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        {chefSession?.status === 'pending' ? (
          <Pressable style={styles.menuItem} testID="chef-status-pending" onPress={handleChefDestination}>
            <Ionicons name="restaurant-outline" size={20} color={colors.mutedForeground} />
            <Text style={[styles.menuItemText, { color: colors.foreground }]}>
              Chef application
            </Text>
            <View style={[styles.statusBadge, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.statusBadgeText, { color: colors.primary }]}>
                In review
              </Text>
            </View>
          </Pressable>
        ) : (
          <Pressable
            style={styles.menuItem}
            onPress={handleChefDestination}
            testID={
              chefSession?.status === 'approved'
                ? 'link-account-kitchen'
                : 'link-become-a-chef'
            }
            disabled={isChefSessionLoading}
          >
            {isChefSessionLoading ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Ionicons name="restaurant-outline" size={20} color={colors.primary} />
            )}
            <Text style={[styles.menuItemText, { color: colors.foreground }]}>
              {chefSession?.status === 'approved' ? 'My Kitchen' : 'Become a chef'}
            </Text>
            <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
          </Pressable>
        )}
      </View>

      <CustomerCareCard />

      <Pressable 
        style={[styles.signOutButton, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}
        onPress={onSignOut}
        disabled={signingOut}
        testID="button-sign-out"
      >
        <Feather name="log-out" size={18} color={colors.destructive} />
        <Text style={[styles.signOutText, { color: colors.destructive }]}>Sign Out</Text>
      </Pressable>
    </View>
  );
}

export default function AccountScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { isSignedIn, isLoaded } = useAuth();

  const paddingTop = Platform.OS === 'web' ? Math.max(insets.top, 67) : insets.top;

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop }]}>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: colors.heading }]}>Account</Text>
      </View>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {!isLoaded ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : isSignedIn ? (
          <SignedInView />
        ) : (
          <SignedOutView />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'transparent',
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: 'Inter_700Bold',
  },
  scrollContent: {
    flexGrow: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 200,
  },
  signedOutContainer: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 48,
  },
  signedOutAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  signedOutTitle: {
    fontSize: 24,
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 12,
  },
  signedOutSubtitle: {
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 22,
  },
  primaryButton: {
    width: '100%',
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  primaryButtonText: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
  secondaryButton: {
    width: '100%',
    height: 52,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
  },
  secondaryButtonText: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
  helpText: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
  },
  helpLink: {
    fontFamily: 'Inter_600SemiBold',
  },
  signedInContainer: {
    padding: 20,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderWidth: 1,
    marginBottom: 24,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  avatarPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInfo: {
    marginLeft: 16,
    flex: 1,
  },
  profileName: {
    fontSize: 18,
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 4,
  },
  profileEmail: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
  },
  menuGroup: {
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 24,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  menuItemText: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'Inter_500Medium',
    marginLeft: 12,
  },
  divider: {
    height: 1,
    width: '100%',
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginRight: 8,
  },
  statusBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  statusBadgeText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 11,
  },
  badgeText: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  card: {
    borderWidth: 1,
    marginBottom: 24,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  cardTextContainer: {
    flex: 1,
    marginLeft: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontFamily: 'Inter_500Medium',
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
  },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 52,
    borderWidth: 1,
    gap: 8,
  },
  signOutText: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
});

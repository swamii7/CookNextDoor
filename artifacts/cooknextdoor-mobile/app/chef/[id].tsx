import { inr } from '@/lib/market';
import React from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { resolveAssetUrl } from '@/lib/assetUrl';
import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { getGetKitchenAvailabilityQueryKey, useGetChef, useGetKitchenAvailability } from '@workspace/api-client-react';
import { acceptsOrders } from '@/hooks/useKitchenOrdering';
import { TiffinPlansSection } from '@/components/Tiffin';

export default function ChefScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const chefId = Number(id);
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const { data: chef, isLoading } = useGetChef(chefId);

  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;

  if (isLoading || !chef) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const availableDishes = chef.dishes.filter((d) => d.published);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ paddingBottom: bottomInset + 30 }}>
        <View>
          <Image source={{ uri: resolveAssetUrl(chef.coverImage) }} style={styles.cover} contentFit="cover" />
          <Pressable
            onPress={() => router.back()}
            testID="back-button"
            style={[styles.backButton, { top: topInset + 8 }]}
          >
            <Feather name="chevron-left" size={22} color="#fff" />
          </Pressable>
        </View>

        <View style={styles.headerBlock}>
          <Image
            source={{ uri: resolveAssetUrl(chef.avatarImage) }}
            style={[styles.avatar, { borderColor: colors.background }]}
          />
          <View style={styles.nameRow}>
            <Text style={[styles.name, { color: colors.heading }]}>{chef.name}</Text>
            {chef.verified && (
              <View style={[styles.verified, { backgroundColor: colors.success }]}>
                <Feather name="check" size={11} color="#fff" />
              </View>
            )}
          </View>
          <Text style={[styles.tagline, { color: colors.mutedForeground }]}>
            {chef.tagline}
          </Text>
          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Text style={[styles.statValue, { color: colors.foreground }]}>
                {chef.ratingCount > 0 ? chef.rating.toFixed(1) : 'New'}
              </Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
                {chef.ratingCount > 0 ? `${chef.ratingCount} ratings` : 'Be the first to rate this kitchen'}
              </Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <View style={styles.stat}>
              <Text style={[styles.statValue, { color: colors.foreground }]}>
                {chef.mealsSold}
              </Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
                meals sold
              </Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <View style={styles.stat}>
              <Text style={[styles.statValue, { color: colors.foreground }]}>
                {chef.yearsCooking} yrs
              </Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
                cooking
              </Text>
            </View>
          </View>
          <View style={styles.areaRow}>
            <Feather name="map-pin" size={13} color={colors.mutedForeground} />
            <Text style={[styles.areaText, { color: colors.mutedForeground }]}>
              {chef.pickupArea}
            </Text>
          </View>
          {chef.bio ? (
            <Text style={[styles.bio, { color: colors.foreground }]}>{chef.bio}</Text>
          ) : null}
        </View>

        <KitchenHours chefId={chefId} />

        <TiffinPlansSection chefId={chefId} />

        <Text style={[styles.sectionTitle, { color: colors.heading }]}>
          Today's menu
        </Text>
        {availableDishes.length === 0 ? (
          <View style={styles.emptyMenu}>
            <Feather name="coffee" size={24} color={colors.mutedForeground} />
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              Nothing on the menu right now
            </Text>
          </View>
        ) : (
          availableDishes.map((dish) => (
            <Pressable
              key={dish.id}
              onPress={() => router.push(`/dish/${dish.id}`)}
              testID={`menu-dish-${dish.id}`}
              style={({ pressed }) => [
                styles.dishRow,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  opacity: pressed ? 0.9 : 1,
                },
              ]}
            >
              <Image source={{ uri: resolveAssetUrl(dish.image) }} style={styles.dishImage} contentFit="cover" />
              <View style={{ flex: 1 }}>
                <Text
                  style={[styles.dishName, { color: colors.foreground }]}
                  numberOfLines={1}
                >
                  {dish.name}
                </Text>
                <Text
                  style={[styles.dishMeta, { color: colors.mutedForeground }]}
                  numberOfLines={1}
                >
                  {dish.quantityAvailable > 0
                    ? `${dish.quantityAvailable} left · ${dish.readyTime}`
                    : 'Sold out'}
                </Text>
                <Text style={[styles.dishPrice, { color: colors.primary }]}>
                  {inr(dish.price)}
                </Text>
              </View>
              <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
            </Pressable>
          ))
        )}
      </ScrollView>
    </View>
  );
}

/** Ordering status from the kitchen's saved schedule. Hours are shown only when the cook saved them. */
function KitchenHours({ chefId }: { chefId: number }) {
  const colors = useColors();
  const q = useGetKitchenAvailability(chefId, { query: { queryKey: getGetKitchenAvailabilityQueryKey(chefId), enabled: chefId > 0, staleTime: 60_000 } });
  if (!q.data) return null;
  const k = q.data;
  const open = acceptsOrders(k);
  const hoursSet = k.settings.openDays.length > 0;
  const title = !open ? 'Not taking orders' : k.available ? 'Taking pickups now' : 'Order ahead';
  const detail = !hoursSet
    ? "This cook hasn't set pickup hours yet."
    : !open
      ? (k.reason || "This kitchen isn't taking orders right now.")
      : `Pickups ${k.settings.opensAt}–${k.settings.closesAt}${k.available ? '' : ` · ${k.reason || 'closed right now'}`}`;
  const tone = open ? colors.heading : colors.destructive;
  return (
    <View style={[styles.hoursBox, { borderColor: tone, backgroundColor: colors.card }]} testID="kitchen-hours">
      <Feather name={open ? 'check-circle' : 'pause-circle'} size={16} color={tone} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: 'Inter_700Bold', fontSize: 14, color: tone }}>{title}</Text>
        <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 13, color: colors.foreground, marginTop: 2 }} testID="kitchen-hours-detail">{detail}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hoursBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginHorizontal: 20, marginTop: 16, padding: 12, borderRadius: 14, borderWidth: 1 },
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  cover: { width: '100%', height: 180 },
  backButton: {
    position: 'absolute',
    left: 16,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBlock: { paddingHorizontal: 20, marginTop: -36 },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  name: { fontFamily: 'Inter_700Bold', fontSize: 22 },
  verified: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagline: { fontFamily: 'Inter_400Regular', fontSize: 14, marginTop: 3 },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    gap: 16,
  },
  stat: { alignItems: 'flex-start' },
  statValue: { fontFamily: 'Inter_700Bold', fontSize: 16 },
  statLabel: { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 1 },
  statDivider: { width: 1, height: 26 },
  areaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 12,
  },
  areaText: { fontFamily: 'Inter_500Medium', fontSize: 13 },
  bio: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    lineHeight: 21,
    marginTop: 12,
  },
  sectionTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 18,
    marginTop: 24,
    marginBottom: 12,
    paddingHorizontal: 20,
  },
  emptyMenu: { alignItems: 'center', gap: 8, paddingVertical: 30 },
  emptyText: { fontFamily: 'Inter_500Medium', fontSize: 14 },
  dishRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 16,
    padding: 10,
    marginHorizontal: 20,
    marginBottom: 10,
  },
  dishImage: { width: 64, height: 64, borderRadius: 12 },
  dishName: { fontFamily: 'Inter_600SemiBold', fontSize: 15 },
  dishMeta: { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 2 },
  dishPrice: { fontFamily: 'Inter_700Bold', fontSize: 14, marginTop: 3 },
});

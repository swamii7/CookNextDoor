import { KitchenSkeleton } from '@/components/Skeletons';
import { foodType, inr } from '@/lib/market';
import React, { useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { resolveAssetUrl } from '@/lib/assetUrl';
import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { DishCategory, getGetKitchenAvailabilityQueryKey, useGetChef, useGetKitchenAvailability, type Dish } from '@workspace/api-client-react';
import { acceptsOrders, useKitchenOrdering } from '@/hooks/useKitchenOrdering';
import { KitchenClosedActions } from '@/components/KitchenClosedActions';
import { TiffinPlansSection } from '@/components/Tiffin';
import { useCart } from '@/context/CartContext';
import { DishStepper } from '@/components/DishStepper';
import { CartBar, CART_BAR_SPACE } from '@/components/CartBar';
import { FoodTypeTag, SpiceTag } from '@/components/FoodTypeTag';
import { Chip } from '@/components/kit';
import { ReviewsSection } from '@/components/ReviewsSection';

const DIET = ['All', 'Veg', 'Non-veg'] as const;
type Diet = (typeof DIET)[number];
const CATEGORIES = Object.values(DishCategory) as string[];
const MENU_GROUPS = [...CATEGORIES, 'Other'];
type MenuGroup = string;
const groupOf = (d: Dish): MenuGroup => (CATEGORIES.includes(d.category ?? '') ? (d.category as string) : 'Other');

export default function ChefScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const chefId = Number(id);
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const { data: chef, isLoading } = useGetChef(chefId);
  const { itemCount } = useCart();
  const [query, setQuery] = useState('');
  const [diet, setDiet] = useState<Diet>('All');
  const [active, setActive] = useState<MenuGroup | null>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const sectionY = useRef<Partial<Record<MenuGroup, number>>>({});
  const tabsH = useRef(52);
  const lockUntil = useRef(0);
  const windowH = useWindowDimensions().height;

  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;

  if (isLoading) return <KitchenSkeleton />;
  if (!chef) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background, gap: 12, padding: 24 }]}>
        <Text style={{ fontFamily: 'Inter_700Bold', fontSize: 18, color: colors.foreground }}>Kitchen not found</Text>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} testID="button-not-found-back">
          <Text style={{ fontFamily: 'Inter_700Bold', color: colors.primary }}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const availableDishes = chef.dishes.filter((d) => d.published);
  const q = query.trim().toLowerCase();
  const visible = availableDishes.filter((d) =>
    (diet === 'All' || (diet === 'Veg' ? foodType(d) === 'veg' : foodType(d) === 'non-veg')) &&
    (!q || d.name.toLowerCase().includes(q) || (d.description ?? '').toLowerCase().includes(q)));
  const groups = MENU_GROUPS.map((g) => ({ g, items: visible.filter((d) => groupOf(d) === g) })).filter((x) => x.items.length > 0);
  const current = active && groups.some((x) => x.g === active) ? active : groups[0]?.g ?? null;

  const onScroll = (y: number) => {
    if (Date.now() < lockUntil.current) return;
    let next: MenuGroup | null = groups[0]?.g ?? null;
    for (const { g } of groups) {
      const top = sectionY.current[g];
      if (top != null && top - tabsH.current - windowH * 0.25 <= y) next = g; // switch once the section reaches the upper quarter
    }
    if (next !== active) setActive(next);
  };
  const jump = (g: MenuGroup) => {
    const top = sectionY.current[g];
    if (top == null) return;
    lockUntil.current = Date.now() + 700; // keep the tapped tab selected while the scroll animates
    scrollRef.current?.scrollTo({ y: Math.max(0, top - tabsH.current), animated: true });
    setActive(g);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        ref={scrollRef}
        stickyHeaderIndices={[1]}
        scrollEventThrottle={32}
        onScroll={(e) => onScroll(e.nativeEvent.contentOffset.y)}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: bottomInset + 30 + (itemCount ? CART_BAR_SPACE : 0) }}
      >
        <View>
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
                {chef.ratingCount > 0 ? `${chef.ratingCount} ratings` : 'No ratings yet'}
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

        <ReviewsSection subject="kitchen" id={chef.id} rating={chef.rating} ratingCount={chef.ratingCount} />

        <Text style={[styles.sectionTitle, { color: colors.heading }]}>Menu</Text>
        {availableDishes.length > 0 ? (
          <View style={{ paddingHorizontal: 20, gap: 10 }}>
            <View style={[styles.search, { borderColor: colors.border, backgroundColor: colors.card }]}>
              <Feather name="search" size={16} color={colors.mutedForeground} />
              <TextInput value={query} onChangeText={setQuery} placeholder="Search this menu" placeholderTextColor={colors.mutedForeground}
                style={[styles.searchInput, { color: colors.foreground }]} testID="input-menu-search" returnKeyType="search" />
              {query ? <Pressable onPress={() => setQuery('')} accessibilityLabel="Clear menu search" hitSlop={8}><Feather name="x" size={16} color={colors.mutedForeground} /></Pressable> : null}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 }}>
              {DIET.map((d) => <Chip key={d} label={d} active={diet === d} onPress={() => setDiet(d)} testID={`menu-diet-${d}`} />)}
            </View>
          </View>
        ) : null}
        </View>

        <View onLayout={(e) => { tabsH.current = e.nativeEvent.layout.height; }} style={{ backgroundColor: colors.background }}>
          {groups.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} testID="menu-category-tabs"
              contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 8, gap: 8 }}
              style={{ borderBottomWidth: 1, borderBottomColor: colors.border }}>
              {groups.map(({ g, items }) => {
                const on = current === g;
                return (
                  <Pressable key={g} onPress={() => jump(g)} testID={`menu-tab-${g}`} accessibilityRole="tab" accessibilityState={{ selected: on }}
                    style={[styles.tab, { backgroundColor: on ? colors.heading : colors.card, borderColor: on ? colors.heading : colors.border }]}>
                    <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 13, color: on ? colors.primaryForeground : colors.foreground }}>{g} ({items.length})</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
        </View>

        {groups.map(({ g, items }, i) => (
          // The last section is tall enough to scroll to the top, so its tab can always be selected.
          <View key={g} onLayout={(e) => { sectionY.current[g] = e.nativeEvent.layout.y; }} testID={`menu-section-${g}`}
            style={i === groups.length - 1 && groups.length > 1 ? { minHeight: windowH - tabsH.current } : undefined}>
            <Text style={[styles.groupTitle, { color: colors.heading }]}>{g} <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>· {items.length}</Text></Text>
            {items.map((dish) => <MenuDishRow key={dish.id} dish={dish} />)}
          </View>
        ))}
        {availableDishes.length === 0 ? (
          <View style={styles.emptyMenu}>
            <Feather name="coffee" size={24} color={colors.mutedForeground} />
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>Nothing on the menu right now</Text>
          </View>
        ) : groups.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.mutedForeground, paddingHorizontal: 20, paddingVertical: 20 }]}>
            {q ? `No dishes match "${query.trim()}".` : 'No dishes match this preference. Unlabelled dishes appear only under All.'}
          </Text>
        ) : null}
      </ScrollView>
      <CartBar />
    </View>
  );
}

/** One menu line: tapping the row opens the dish page; the add control works in place. */
function MenuDishRow({ dish }: { dish: Dish }) {
  const colors = useColors();
  const soldOut = dish.quantityAvailable <= 0;
  // While the kitchen isn't taking orders, listed portions aren't orderable; say so instead of "N left".
  const { blocked } = useKitchenOrdering(dish.chefId);
  return (
    <Pressable onPress={() => router.push(`/dish/${dish.id}`)} testID={`menu-dish-${dish.id}`}
      style={({ pressed }) => [styles.dishRow, { borderBottomColor: colors.border, opacity: pressed ? 0.9 : 1 }]}>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <FoodTypeTag dish={dish} />
          <SpiceTag level={dish.spiceLevel} />
        </View>
        <Text style={[styles.dishName, { color: colors.foreground }]} numberOfLines={2}>{dish.name}</Text>
        <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 13, color: colors.mutedForeground }}>
          <Text style={[styles.dishPrice, { color: colors.foreground }]}>{inr(dish.price)}</Text>
          <Text style={{ color: soldOut ? colors.destructive : colors.mutedForeground }}>{soldOut ? '  ·  Sold out' : blocked ? `  ·  ${dish.quantityAvailable} listed · not orderable yet` : `  ·  ${dish.quantityAvailable} ${dish.quantityAvailable === 1 ? 'portion' : 'portions'} left`}</Text>
        </Text>
        {dish.description ? <Text style={[styles.dishMeta, { color: colors.mutedForeground }]} numberOfLines={2}>{dish.description}</Text> : null}
        {dish.allergens.length > 0 ? (
          <Text style={{ fontFamily: 'Inter_700Bold', fontSize: 12, color: colors.destructive }} testID={`menu-allergens-${dish.id}`}>Contains: {dish.allergens.join(', ')}</Text>
        ) : null}
      </View>
      <View style={{ width: 108, alignItems: 'center' }}>
        <Image source={{ uri: resolveAssetUrl(dish.image) }} style={styles.dishImage} contentFit="cover" />
        {/* The kitchen notice above explains why; no wide label over the photo. */}
        {blocked ? null : <View style={{ marginTop: -16 }}><DishStepper dish={dish} size="sm" /></View>}
      </View>
    </Pressable>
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
        {!open ? (
          <>
            <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 12, color: colors.mutedForeground, marginTop: 4 }}>You can browse the menu, but dishes can't be ordered until the kitchen opens.</Text>
            <KitchenClosedActions chefId={chefId} />
          </>
        ) : null}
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
    alignItems: 'flex-start',
    gap: 12,
    borderBottomWidth: 1,
    paddingVertical: 14,
    marginHorizontal: 20,
  },
  dishImage: { width: 108, height: 92, borderRadius: 12 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12 },
  searchInput: { flex: 1, paddingVertical: 10, fontFamily: 'Inter_400Regular', fontSize: 15 },
  tab: { paddingHorizontal: 14, height: 34, borderRadius: 999, borderWidth: 1, justifyContent: 'center' },
  groupTitle: { fontFamily: 'Inter_700Bold', fontSize: 17, paddingHorizontal: 20, marginTop: 18 },
  dishName: { fontFamily: 'Inter_600SemiBold', fontSize: 15 },
  dishMeta: { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 2 },
  dishPrice: { fontFamily: 'Inter_700Bold', fontSize: 14, marginTop: 3 },
});

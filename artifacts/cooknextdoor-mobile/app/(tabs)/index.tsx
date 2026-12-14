import React, { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useQueries } from '@tanstack/react-query';
import { DishCategory, getGetKitchenAvailabilityQueryKey, getKitchenAvailability, getSearchLocationsQueryKey, useGetKitchenAvailability, useListDishes, useSearchLocations, type Dish } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useCustomerLocation } from '@/hooks/useCustomerLocation';
import { resolveAssetUrl } from '@/lib/assetUrl';
import { distanceKm, foodType, inr, RADIUS_KM } from '@/lib/market';
import { useCart } from '@/context/CartContext';
import { acceptsOrders, useKitchenOrdering } from '@/hooks/useKitchenOrdering';
import * as Haptics from 'expo-haptics';
import { Btn, Chip, Empty, ErrorBox, Field, H, P, Skeleton } from '@/components/kit';
import { NearbyAlert } from '@/components/NearbyAlert';
import { ChefStrip, PromoCarousel } from '@/components/HomePromos';
import { activeFilterCount, DEFAULT_FILTERS, dishPasses, invalidPriceRange, nullableCompare, ratingOf, SORT_LABELS, type DiscoveryFilters, type SortKey } from '@/lib/parity';

const MAX_KITCHENS = 5;
const DIET = ['All', 'Veg', 'Non-veg'] as const;
type Diet = (typeof DIET)[number];

type Kitchen = { chefId: number; name: string; chefName: string; verified: boolean; area: string; image: string; dishCount: number; inStock: number; prep: string; km: number; names: string[]; dishes: Dish[]; fssai: boolean; minPrep: number | null; best: number | null; lo: number; hi: number };

export default function Discover() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const loc = useCustomerLocation();
  const [changing, setChanging] = useState(false);
  const top = Platform.OS === 'web' ? 67 : insets.top + 8;

  const header = (
    <View style={[st.header, { paddingTop: top }]}>
      <Image source={require('@/assets/images/brand-mark.png')} style={st.mark} contentFit="contain" accessibilityLabel="Cook Next Door" />
      <View style={{ flex: 1 }}>
        <Text style={[st.brand, { color: c.heading }]}>Cook Next Door</Text>
        {loc.location ? (
          <Pressable onPress={() => setChanging(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }} testID="button-change-location">
            <Feather name="map-pin" size={12} color={c.primary} />
            <Text style={{ color: c.foreground, fontFamily: 'Inter_500Medium', fontSize: 13, flexShrink: 1 }} numberOfLines={1}>{loc.location.label || 'Chosen place'}</Text>
            <Feather name="chevron-down" size={12} color={c.foreground} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );

  if (!loc.hydrated) return <View style={{ flex: 1, backgroundColor: c.background }}>{header}<View style={{ padding: 16 }}><Skeleton h={160} /></View></View>;
  if (!loc.location || changing) {
    return (
      <View style={{ flex: 1, backgroundColor: c.background }}>
        {header}
        <LocationPicker onDone={() => setChanging(false)} canCancel={!!loc.location} />
      </View>
    );
  }
  return <Kitchens header={header} here={loc.location} />;
}

function LocationPicker({ onDone, canCancel }: { onDone: () => void; canCancel: boolean }) {
  const c = useColors();
  const loc = useCustomerLocation();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 350); return () => clearTimeout(t); }, [text]);
  const params = { q };
  const results = useSearchLocations(params, { query: { queryKey: getSearchLocationsQueryKey(params), enabled: q.length >= 3 } });
  const prevStatus = React.useRef(loc.status);
  useEffect(() => {
    if (prevStatus.current === 'requesting' && loc.status === 'granted') onDone();
    prevStatus.current = loc.status;
  }, [loc.status, onDone]);

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
      <H size={30}>What's cooking in your neighbourhood?</H>
      <View style={{ height: 8 }} />
      <P muted>We show home kitchens within {RADIUS_KM} km for pickup. Choose a place first; nothing is shown until you do.</P>
      <View style={{ height: 20 }} />
      <Btn label={loc.status === 'requesting' ? 'Finding you...' : 'Use my current location'} icon="crosshair" onPress={() => void loc.requestLocation()} loading={loc.status === 'requesting'} testID="button-use-device-location" />
      {loc.status === 'denied' ? (
        <View style={{ marginTop: 10 }}>
          <P muted size={13}>Location permission is off. Search for your area below{Platform.OS !== 'web' ? ' or allow location in Settings' : ''}.</P>
          {Platform.OS !== 'web' ? <Pressable onPress={loc.openSettings}><Text style={{ color: c.primary, fontFamily: 'Inter_700Bold', marginTop: 6 }}>Open Settings</Text></Pressable> : null}
        </View>
      ) : null}
      <Text style={{ textAlign: 'center', color: c.mutedForeground, fontFamily: 'Inter_500Medium', marginVertical: 18 }}>or search an area or address</Text>
      <View style={[st.search, { borderColor: c.border, backgroundColor: c.card }]}>
        <Feather name="search" size={16} color={c.mutedForeground} />
        <TextInput value={text} onChangeText={setText} placeholder="Bandra West, Mumbai" placeholderTextColor={c.mutedForeground} style={[st.searchInput, { color: c.foreground }]} autoCorrect={false} testID="input-place-search" returnKeyType="search" />
      </View>
      {q.length >= 3 ? (
        results.isLoading ? <Skeleton h={50} style={{ marginTop: 10 }} />
          : results.isError ? <ErrorBox message="Place search failed." onRetry={() => void results.refetch()} />
          : (results.data ?? []).length === 0 ? <P muted size={13}>No places found for "{q}".</P>
          : (results.data ?? []).slice(0, 8).map((r, i) => (
            <Pressable key={`${r.lat},${r.lng},${i}`} onPress={() => { loc.setLocation({ lat: r.lat, lng: r.lng, label: r.label, source: 'manual' }); onDone(); }}
              style={[st.result, { borderColor: c.border }]} testID={`place-result-${i}`}>
              <Feather name="map-pin" size={14} color={c.primary} />
              <Text style={{ flex: 1, color: c.foreground, fontFamily: 'Inter_500Medium' }} numberOfLines={2}>{r.label}</Text>
            </Pressable>
          ))
      ) : text.length > 0 ? <P muted size={12}>Type at least 3 characters.</P> : null}
      {canCancel ? <Btn label="Keep current place" variant="ghost" onPress={onDone} style={{ marginTop: 16 }} /> : null}
    </ScrollView>
  );
}

function Kitchens({ header, here }: { header: React.ReactNode; here: { lat: number; lng: number; label?: string } }) {
  const c = useColors();
  const dishes = useListDishes();
  const [diet, setDiet] = useState<Diet>('All');
  const [cat, setCat] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [f, setF] = useState<DiscoveryFilters>(DEFAULT_FILTERS);
  const [open, setOpen] = useState(false);
  const badPrice = invalidPriceRange(f);

  const nearKitchens = useMemo<Kitchen[]>(() => {
    const qq = search.trim().toLowerCase();
    const byChef = new Map<number, Dish[]>();
    for (const d of dishes.data ?? []) {
      if (!d.published || d.chefApproxLat == null || d.chefApproxLng == null) continue;
      if (diet === 'Veg' && foodType(d) !== 'veg') continue;
      if (diet === 'Non-veg' && foodType(d) !== 'non-veg') continue;
      if (cat && d.category !== cat) continue;
      if (!badPrice && !dishPasses(d, f)) continue;
      if (qq && ![d.name, d.chefName, d.chefKitchenName ?? '', d.cuisine].some((x) => x.toLowerCase().includes(qq))) continue;
      const list = byChef.get(d.chefId) ?? [];
      list.push(d);
      byChef.set(d.chefId, list);
    }
    const out: Kitchen[] = [];
    byChef.forEach((list, chefId) => {
      const f = list[0];
      const km = distanceKm(here, { lat: f.chefApproxLat as number, lng: f.chefApproxLng as number });
      if (km > RADIUS_KM) return;
      const sig = [...list].sort((a, b) => b.ratingCount - a.ratingCount || b.quantityAvailable - a.quantityAvailable)[0];
      const preps = list.map((d) => d.preparationMinutes).filter((m): m is number => typeof m === 'number' && m > 0);
      const prep = preps.length ? `About ${Math.round(preps.reduce((a, b) => a + b, 0) / preps.length)} min` : sig.readyTime ? `Ready ${sig.readyTime}` : 'Not specified';
      const shown = [...list].sort((a, b) => Number(b.quantityAvailable > 0) - Number(a.quantityAvailable > 0));
      out.push({ chefId, name: f.chefKitchenName || f.chefName, chefName: f.chefName, verified: list.some((d) => d.chefVerified === true), area: f.chefPickupArea, image: sig.image, dishCount: list.length, inStock: list.filter((d) => d.quantityAvailable > 0).length, prep, km, names: shown.slice(0, 3).map((d) => d.name), dishes: shown.slice(0, 3), fssai: list.some((d) => d.chefFssaiLicensed === true),
        minPrep: preps.length ? Math.min(...preps) : null, best: list.map(ratingOf).reduce<number | null>((a, r) => (r !== null && (a === null || r > a) ? r : a), null),
        lo: Math.min(...list.map((d) => d.price)), hi: Math.max(...list.map((d) => d.price)) });
    });
    if (badPrice) return [];
    return out.sort((a, b) => a.km - b.km);
  }, [dishes.data, diet, cat, search, here, f, badPrice]);
  // Only kitchens that accept orders are listed as matches, so the list never contradicts the
  // kitchen's own "not taking orders" status. Closed kitchens are named separately below.
  const statusQueries = useQueries({
    queries: nearKitchens.map((k) => ({ queryKey: getGetKitchenAvailabilityQueryKey(k.chefId), queryFn: () => getKitchenAvailability(k.chefId), staleTime: 60_000, retry: 1 })),
  });
  const statusesLoading = statusQueries.some((q) => q.isLoading);
  const closedIds = nearKitchens.filter((k, i) => { const d = statusQueries[i]?.data; return d ? !acceptsOrders(d) : false; }).map((k) => k.chefId);
  const closedKey = closedIds.join(',');
  const closedKitchens = useMemo(() => nearKitchens.filter((k) => closedIds.includes(k.chefId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nearKitchens, closedKey]);
  const kitchens = useMemo<Kitchen[]>(() => {
    if (statusesLoading) return [];
    const near = nearKitchens.filter((k) => !closedIds.includes(k.chefId)).slice(0, MAX_KITCHENS);
    const by: Record<SortKey, (a: Kitchen, b: Kitchen) => number> = {
      nearest: (a, b) => a.km - b.km,
      fastest: (a, b) => nullableCompare(a.minPrep, b.minPrep),
      rating: (a, b) => nullableCompare(a.best, b.best, true),
      'price-low': (a, b) => a.lo - b.lo,
      'price-high': (a, b) => b.hi - a.hi,
      chef: (a, b) => a.name.localeCompare(b.name, 'en-IN'),
    };
    return near.sort(by[f.sort]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nearKitchens, closedKey, statusesLoading, f.sort]);
  const count = activeFilterCount(f) + (f.sort !== DEFAULT_FILTERS.sort ? 1 : 0) + (diet !== 'All' ? 1 : 0) + (cat ? 1 : 0);
  const reset = () => { setF(DEFAULT_FILTERS); setDiet('All'); setCat(null); setSearch(''); };

  return (
    <FlatList
      style={{ backgroundColor: c.background }}
      data={kitchens}
      keyExtractor={(k) => String(k.chefId)}
      contentContainerStyle={{ paddingBottom: Platform.OS === 'web' ? 120 : 100 }}
      refreshControl={<RefreshControl refreshing={dishes.isRefetching} onRefresh={() => void dishes.refetch()} tintColor={c.primary} />}
      ListHeaderComponent={
        <View>
          {header}
          {dishes.data?.length ? <PromoCarousel dishes={dishes.data} here={here} /> : null}
          {dishes.data?.length ? <ChefStrip dishes={dishes.data} here={here} /> : null}
          <View style={{ paddingHorizontal: 16 }}>
            <H size={26}>Kitchens near you</H>
            <P muted size={13}>Up to {MAX_KITCHENS} nearest home kitchens within {RADIUS_KM} km, pickup only.</P>
            <View style={[st.search, { borderColor: c.border, backgroundColor: c.card, marginTop: 12 }]}>
              <Feather name="search" size={16} color={c.mutedForeground} />
              <TextInput value={search} onChangeText={setSearch} placeholder="Search dishes or kitchens" placeholderTextColor={c.mutedForeground} style={[st.searchInput, { color: c.foreground }]} testID="input-search" />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8, marginTop: 12 }}>
              {DIET.map((d) => <Chip key={d} label={d} active={diet === d} onPress={() => setDiet(d)} testID={`diet-${d}`} />)}
            </View>
            {/* Wrap rather than scroll so every category stays visible on narrow screens. */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8, marginTop: 10, marginBottom: 14 }} testID="category-chips">
              <Chip label="All categories" active={cat === null} onPress={() => setCat(null)} />
              {Object.values(DishCategory).map((x) => <Chip key={x} label={x} active={cat === x} onPress={() => setCat(cat === x ? null : x)} testID={`cat-${x}`} />)}
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
              <Btn label={count ? `Filters (${count})` : 'Filters'} icon="sliders" variant={open ? 'olive' : 'outline'} onPress={() => setOpen(!open)} testID="button-toggle-filters" style={{ flex: 1 }} />
              {count ? <Btn label="Reset" variant="ghost" onPress={reset} testID="button-reset-filters" /> : null}
            </View>
            {dishes.data ? (() => {
              const dishTotal = kitchens.reduce((n, k) => n + k.inStock, 0);
              return <View style={{ marginBottom: 10 }} testID="text-available-counts"><P muted bold size={12}>
                {kitchens.length} {kitchens.length === 1 ? 'kitchen' : 'kitchens'} available · {dishTotal} {dishTotal === 1 ? 'dish' : 'dishes'} available
              </P></View>;
            })() : null}
            {open ? (
              <View style={[st.panel, { borderColor: c.border, backgroundColor: c.card }]}>
                <P bold size={13}>Sort by</P>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginVertical: 6 }}>
                  {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => <Chip key={k} label={SORT_LABELS[k]} active={f.sort === k} onPress={() => setF({ ...f, sort: k })} testID={`sort-${k}`} />)}
                </View>
                <Chip label={f.fssaiOnly ? 'FSSAI-licensed kitchens only' : 'Any kitchen (tap for FSSAI-licensed only)'} active={f.fssaiOnly} onPress={() => setF({ ...f, fssaiOnly: !f.fssaiOnly })} testID="filter-fssai" />
                <View style={{ height: 8 }} />
                <P bold size={13}>Max preparation</P>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginVertical: 6 }}>
                  {['', '20', '30', '45', '60'].map((m) => <Chip key={m || 'any'} label={m ? `${m} min` : 'Any'} active={f.maxPrep === m} onPress={() => setF({ ...f, maxPrep: m })} />)}
                </View>
                <P bold size={13}>Minimum rating</P>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginVertical: 6 }}>
                  {['', '3', '4', '4.5'].map((m) => <Chip key={m || 'any'} label={m ? `${m}+` : 'Any'} active={f.minRating === m} onPress={() => setF({ ...f, minRating: m })} />)}
                </View>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}><Field label="Min price (INR)" value={f.minPrice} onChangeText={(v) => setF({ ...f, minPrice: v.replace(/[^\d.]/g, '') })} keyboardType="decimal-pad" /></View>
                  <View style={{ flex: 1 }}><Field label="Max price (INR)" value={f.maxPrice} onChangeText={(v) => setF({ ...f, maxPrice: v.replace(/[^\d.]/g, '') })} keyboardType="decimal-pad" /></View>
                </View>
                {badPrice ? <ErrorBox message="Minimum price must be lower than maximum." /> : null}
                <Btn label="Show results" onPress={() => setOpen(false)} />
              </View>
            ) : null}
          </View>
        </View>
      }
      ListEmptyComponent={
        dishes.isLoading || statusesLoading ? <View style={{ paddingHorizontal: 16 }}><Skeleton h={220} /><Skeleton h={220} /></View>
          : dishes.isError ? <View style={{ paddingHorizontal: 16 }}><ErrorBox message="Couldn't load kitchens." onRetry={() => void dishes.refetch()} /></View>
          : <View style={{ paddingHorizontal: 16 }}>
              <Empty icon="map" title="No kitchens match here" body={closedKitchens.length ? "Nearby kitchens with these dishes aren't taking orders right now. They're listed below." : `Nothing within ${RADIUS_KM} km of ${here.label || 'this place'} for these filters. Try another category or place.`} action={count ? <Btn label="Reset filters" variant="outline" onPress={reset} /> : undefined} />
              <NearbyAlert here={here} />
            </View>
      }
      ListFooterComponent={!dishes.isLoading && !statusesLoading && closedKitchens.length ? (
        <View style={[st.panel, { borderColor: c.border, backgroundColor: c.card, marginHorizontal: 16, marginTop: 8 }]} testID="kitchens-not-taking-orders">
          <P bold size={13}>Nearby kitchens not taking orders right now</P>
          <P muted size={12}>These cooks haven't set pickup hours or have paused ordering, so their dishes can't be ordered yet.</P>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
            {closedKitchens.map((k) => <Chip key={k.chefId} label={k.name} active={false} onPress={() => router.push(`/chef/${k.chefId}`)} testID={`closed-kitchen-${k.chefId}`} />)}
          </View>
        </View>
      ) : null}
      renderItem={({ item: k }) => (
        <Pressable onPress={() => router.push(`/chef/${k.chefId}`)} testID={`kitchen-card-${k.chefId}`}
          style={({ pressed }) => [st.card, { backgroundColor: c.card, borderColor: c.border, opacity: pressed ? 0.92 : 1 }]}>
          <Image source={{ uri: resolveAssetUrl(k.image) }} style={st.cardImg} contentFit="cover" transition={150} />
          <View style={{ padding: 14, gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <Text style={[st.cardTitle, { color: c.heading }]} numberOfLines={1}>{k.name}</Text>
              {k.fssai ? <Text style={{ fontFamily: 'Inter_700Bold', fontSize: 10, color: c.heading, borderWidth: 1, borderColor: c.heading, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 }}>FSSAI</Text> : null}
              <Text style={{ fontFamily: 'Inter_600SemiBold', color: c.primary, fontSize: 13 }}>{k.km.toFixed(1)} km</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} testID={`kitchen-chef-${k.chefId}`}>
              <Feather name="user" size={12} color={c.mutedForeground} />
              <Text style={{ color: c.foreground, fontFamily: 'Inter_400Regular', fontSize: 13, flexShrink: 1 }} numberOfLines={1}>
                <Text style={{ color: c.mutedForeground }}>Chef </Text><Text style={{ fontFamily: 'Inter_600SemiBold' }}>{k.chefName}</Text>{k.verified ? ' · Verified' : ''}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Feather name="tag" size={12} color={c.mutedForeground} />
              <Text style={{ color: c.foreground, fontFamily: 'Inter_600SemiBold', fontSize: 13 }} testID={`kitchen-price-${k.chefId}`}>{k.lo === k.hi ? inr(k.lo) : `${inr(k.lo)} – ${inr(k.hi)}`}</Text>
              <Text style={{ color: c.mutedForeground }}>·</Text>
              <Text style={{ color: c.mutedForeground, fontFamily: 'Inter_400Regular', fontSize: 13, flexShrink: 1 }} numberOfLines={1}>{k.area}</Text>
            </View>
            <KitchenStatus chefId={k.chefId} />
            {/* Preparation is cooking time only; show collection options next to it so it isn't read as delivery time. */}
            <View style={{ gap: 2 }} testID={`service-info-${k.chefId}`}>
              {([['clock', 'Preparation', k.prep], ['shopping-bag', 'Pickup', 'Available'], ['truck', 'Delivery', 'Not available']] as const).map(([icon, label, value]) => (
                <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Feather name={icon} size={12} color={c.mutedForeground} />
                  <Text style={{ color: c.mutedForeground, fontFamily: 'Inter_400Regular', fontSize: 13 }}>
                    <Text style={{ fontFamily: 'Inter_600SemiBold' }}>{label}: </Text>{value}
                  </Text>
                </View>
              ))}
            </View>
            <View style={{ marginTop: 6, gap: 8 }}>
              {k.dishes.map((d) => <DishAddRow key={d.id} dish={d} />)}
            </View>
            {k.dishCount > 3 ? (
              <Text style={{ color: c.primary, fontFamily: 'Inter_600SemiBold', fontSize: 13, marginTop: 4 }}>See all {k.dishCount} dishes</Text>
            ) : null}
          </View>
        </Pressable>
      )}
    />
  );
}

/** Whether the kitchen is taking pickups right now, so customers don't need to open the kitchen page. */
function KitchenStatus({ chefId }: { chefId: number }) {
  const c = useColors();
  const q = useGetKitchenAvailability(chefId, { query: { queryKey: getGetKitchenAvailabilityQueryKey(chefId), staleTime: 60_000 } });
  if (q.isLoading) return null;
  const open = q.data ? acceptsOrders(q.data) : false;
  const text = !q.data ? 'Kitchen hours unavailable right now'
    : q.data.available ? 'Taking pickups now'
    : open ? `Order ahead · pickups ${q.data.settings.opensAt}–${q.data.settings.closesAt}`
    : (q.data.reason || 'Not taking orders right now');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} testID={`kitchen-status-${chefId}`}>
      <Feather name={open ? 'check-circle' : 'pause-circle'} size={12} color={open ? c.heading : c.destructive} />
      <Text style={{ color: open ? c.heading : c.destructive, fontFamily: 'Inter_600SemiBold', fontSize: 13, flexShrink: 1 }} numberOfLines={2}>{text}</Text>
    </View>
  );
}

/** Veg / Non-Veg tag, shown only when the chef declared it. */
function FoodTypeTag({ dish }: { dish: Dish }) {
  const type = foodType(dish);
  if (type === 'unspecified') return null;
  const veg = type === 'veg';
  const fg = veg ? '#166534' : '#991B1B';
  return (
    <Text testID={`food-type-${dish.id}`} style={{ fontFamily: 'Inter_600SemiBold', fontSize: 11, color: fg, backgroundColor: veg ? '#F0FDF4' : '#FEF2F2', borderWidth: 1, borderColor: veg ? '#BBF7D0' : '#FECACA', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1 }}>
      {veg ? 'Veg' : 'Non-Veg'}
    </Text>
  );
}

function DishAddRow({ dish }: { dish: Dish }) {
  const c = useColors();
  const { addItem, chefId: cartChefId, items } = useCart();
  const inCart = items.find((i) => i.dishId === dish.id)?.quantity ?? 0;
  const soldOut = dish.quantityAvailable <= 0;
  const atLimit = !soldOut && inCart >= dish.quantityAvailable;
  const ordering = useKitchenOrdering(dish.chefId);
  const cannotOrder = soldOut || atLimit || ordering.blocked || ordering.checking;
  const add = () => {
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    addItem(dish.chefId, { dishId: dish.id, name: dish.name, image: dish.image, price: dish.price, chefName: dish.chefName, kitchenName: dish.chefKitchenName, currency: dish.currency ?? 'INR' }, 1);
  };
  const onPress = () => {
    if (cannotOrder) return;
    if (items.length > 0 && cartChefId !== null && cartChefId !== dish.chefId) {
      Alert.alert('Start a new cart?', `Your cart has dishes from ${items[0].kitchenName || items[0].chefName}. Orders are from one kitchen at a time.`,
        [{ text: 'Keep cart', style: 'cancel' }, { text: 'Replace', style: 'destructive', onPress: add }]);
      return;
    }
    add();
  };
  const label = ordering.blocked ? 'Not taking orders' : soldOut ? 'Sold out' : atLimit ? `In cart (${inCart})` : inCart > 0 ? `Add more (${inCart})` : 'Add to cart';
  return (
    <View style={{ gap: 6 }}>
      <Pressable onPress={() => router.push(`/dish/${dish.id}`)} testID={`home-dish-${dish.id}`}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ color: c.foreground, fontFamily: 'Inter_600SemiBold', fontSize: 14, flexShrink: 1 }} numberOfLines={1}>{dish.name}</Text>
          <FoodTypeTag dish={dish} />
        </View>
        <Text style={{ color: c.mutedForeground, fontFamily: 'Inter_500Medium', fontSize: 13 }}>
          <Text style={{ color: c.foreground, fontFamily: 'Inter_600SemiBold' }}>{inr(dish.price)}</Text>
          {soldOut ? '' : ` · ${dish.quantityAvailable} ${dish.quantityAvailable === 1 ? 'portion' : 'portions'} left`}
        </Text>
      </Pressable>
      <Pressable onPress={onPress} disabled={cannotOrder} testID={`home-add-${dish.id}`}
        accessibilityRole="button" accessibilityLabel={`${label}: ${dish.name}`}
        style={({ pressed }) => [st.addBtn, { alignSelf: 'flex-start', backgroundColor: cannotOrder ? c.muted : c.primary, opacity: pressed ? 0.85 : 1 }]}>
        {!cannotOrder ? <Feather name="plus" size={14} color={c.primaryForeground} /> : null}
        <Text style={{ color: cannotOrder ? c.mutedForeground : c.primaryForeground, fontFamily: 'Inter_700Bold', fontSize: 13 }}>{label}</Text>
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, minHeight: 36 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 12 },
  mark: { width: 40, height: 36 },
  brand: { fontFamily: 'Inter_700Bold', fontSize: 17, letterSpacing: -0.3 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12 },
  searchInput: { flex: 1, paddingVertical: 12, fontFamily: 'Inter_400Regular', fontSize: 15 },
  result: { flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1 },
  card: { marginHorizontal: 16, marginBottom: 14, borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  panel: { borderWidth: 1, borderRadius: 14, padding: 12, marginBottom: 12 },
  cardImg: { width: '100%', height: 170 },
  cardTitle: { fontFamily: 'Inter_700Bold', fontSize: 18, flex: 1, letterSpacing: -0.3 },
});

import React, { useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Dish } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useCustomerLocation } from '@/hooks/useCustomerLocation';
import { resolveAssetUrl } from '@/lib/assetUrl';
import { distanceKm, inr, RADIUS_KM } from '@/lib/market';
import { buildSuggestions, hasRealPhoto, setDiscovery, useDebounced, useDiscovery, useNearbyDishes, useRecentSearches } from '@/lib/discovery';
import { FoodTypeTag } from '@/components/FoodTypeTag';
import { Skeleton } from '@/components/kit';

/** Full-screen search with grouped suggestions from nearby kitchens only. */
export default function SearchScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const here = useCustomerLocation().location;
  const { search } = useDiscovery();
  const [text, setText] = useState(search);
  const q = useDebounced(text, 250);
  const { dishes, nearby, closed } = useNearbyDishes(here);
  const { recent, add, clear } = useRecentSearches();
  const s = useMemo(() => buildSuggestions(nearby, q), [nearby, q]);
  const total = s.dishes.length + s.kitchens.length + s.cuisines.length;
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const top = Platform.OS === 'web' ? 67 : insets.top + 8;

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const applyText = (t: string) => { const v = t.trim(); if (v) add(v); setDiscovery({ search: v }); close(); };
  const pickDish = (d: Dish) => { add(d.name); router.replace(`/dish/${d.id}`); };
  const pickKitchen = (id: number, name: string) => { add(name); router.replace(`/chef/${id}`); };
  const pickCuisine = (x: string) => { add(x); setDiscovery({ cuisine: x, search: '' }); close(); };

  const NotTaking = () => <Text style={[st.badge, { color: c.destructive, backgroundColor: `${c.destructive}14` }]}>Not taking orders</Text>;
  const Heading = ({ children }: { children: React.ReactNode }) => <Text style={[st.heading, { color: c.mutedForeground }]}>{children}</Text>;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View style={[st.bar, { paddingTop: top, borderColor: c.border }]}>
        <Pressable onPress={close} hitSlop={10} accessibilityLabel="Back" testID="button-search-back"><Feather name="arrow-left" size={22} color={c.foreground} /></Pressable>
        <View style={[st.field, { borderColor: c.border, backgroundColor: c.card }]}>
          <Feather name="search" size={16} color={c.mutedForeground} />
          <TextInput ref={input} value={text} onChangeText={setText} autoFocus placeholder="Search dishes, kitchens, cuisines" placeholderTextColor={c.mutedForeground}
            style={[st.input, { color: c.foreground }]} returnKeyType="search" onSubmitEditing={() => applyText(text)} autoCorrect={false} testID="input-search-screen" />
          {text ? <Pressable onPress={() => { setText(''); input.current?.focus(); }} hitSlop={10} accessibilityLabel="Clear search" testID="button-search-clear"><Feather name="x" size={16} color={c.mutedForeground} /></Pressable> : null}
        </View>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
        {!here ? <Text style={[st.note, { color: c.mutedForeground }]}>Choose your location on the home screen first.</Text>
          : !text.trim() ? (
            recent.length ? (
              <View testID="recent-searches">
                <View style={st.recentHead}>
                  <Heading>Recent searches</Heading>
                  <Pressable onPress={clear} hitSlop={8} testID="button-clear-recent"><Text style={{ color: c.primary, fontFamily: 'Inter_700Bold', fontSize: 13 }}>Clear</Text></Pressable>
                </View>
                {recent.map((r) => (
                  <Pressable key={r} onPress={() => setText(r)} style={st.row} testID={`recent-${r}`}>
                    <Feather name="clock" size={16} color={c.mutedForeground} />
                    <Text style={[st.name, { color: c.foreground, flex: 1 }]} numberOfLines={1}>{r}</Text>
                    <Feather name="arrow-up-left" size={16} color={c.mutedForeground} />
                  </Pressable>
                ))}
              </View>
            ) : <Text style={[st.note, { color: c.mutedForeground }]}>Search dishes, kitchens and cuisines within {RADIUS_KM} km.</Text>
          ) : dishes.isLoading ? <View style={{ padding: 16 }}><Skeleton h={50} /><Skeleton h={50} /></View>
          : text.trim() !== q.trim() && !total ? <Text style={[st.note, { color: c.mutedForeground }]}>Searching…</Text>
          : !total ? <Text style={[st.note, { color: c.mutedForeground }]} testID="text-no-suggestions">No dishes, kitchens or cuisines match "{q.trim()}" within {RADIUS_KM} km.</Text>
          : (
            <View>
              {s.dishes.length ? <Heading>Dishes</Heading> : null}
              {s.dishes.map((d) => (
                <Pressable key={d.id} onPress={() => pickDish(d)} style={st.row} testID={`suggest-dish-${d.id}`}>
                  {hasRealPhoto(d.image) ? <Image source={{ uri: resolveAssetUrl(d.image) }} style={st.thumb} contentFit="cover" />
                    : <View style={[st.thumb, st.center, { backgroundColor: c.secondary }]}><Feather name="coffee" size={16} color={c.mutedForeground} /></View>}
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={[st.name, { color: c.foreground, flexShrink: 1 }]} numberOfLines={1}>{d.name}</Text>
                      <FoodTypeTag dish={d} />
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <Text style={[st.sub, { color: c.mutedForeground, flexShrink: 1 }]} numberOfLines={1}>{d.chefKitchenName || d.chefName} · <Text style={{ color: c.foreground, fontFamily: 'Inter_600SemiBold' }}>{inr(d.price)}</Text></Text>
                      {closed.has(d.chefId) ? <NotTaking /> : d.quantityAvailable <= 0 ? <Text style={[st.sub, { color: c.mutedForeground }]}>Sold out</Text> : null}
                    </View>
                  </View>
                </Pressable>
              ))}
              {s.kitchens.length ? <Heading>Kitchens</Heading> : null}
              {s.kitchens.map((k) => (
                <Pressable key={k.chefId} onPress={() => pickKitchen(k.chefId, k.name)} style={st.row} testID={`suggest-kitchen-${k.chefId}`}>
                  <View style={[st.thumb, st.center, { backgroundColor: c.secondary, borderRadius: 20 }]}><Feather name="home" size={16} color={c.heading} /></View>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text style={[st.name, { color: c.foreground }]} numberOfLines={1}>{k.name}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <Text style={[st.sub, { color: c.mutedForeground, flexShrink: 1 }]} numberOfLines={1}>
                        {k.area}{here && k.lat != null && k.lng != null ? ` · ${distanceKm(here, { lat: k.lat, lng: k.lng }).toFixed(1)} km` : ''}
                      </Text>
                      {closed.has(k.chefId) ? <NotTaking /> : null}
                    </View>
                  </View>
                </Pressable>
              ))}
              {s.cuisines.length ? <Heading>Cuisines</Heading> : null}
              {s.cuisines.map((x) => (
                <Pressable key={x} onPress={() => pickCuisine(x)} style={st.row} testID={`suggest-cuisine-${x}`}>
                  <View style={[st.thumb, st.center, { backgroundColor: c.secondary, borderRadius: 20 }]}><Feather name="globe" size={16} color={c.mutedForeground} /></View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[st.name, { color: c.foreground }]}>{x}</Text>
                    <Text style={[st.sub, { color: c.mutedForeground }]}>Show {x} dishes nearby</Text>
                  </View>
                  <Feather name="chevron-right" size={16} color={c.mutedForeground} />
                </Pressable>
              ))}
            </View>
          )}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  field: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12 },
  input: { flex: 1, paddingVertical: 11, fontFamily: 'Inter_400Regular', fontSize: 15, minWidth: 0 },
  heading: { fontFamily: 'Inter_700Bold', fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4 },
  recentHead: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingRight: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10, minHeight: 52 },
  thumb: { width: 40, height: 40, borderRadius: 10 },
  center: { alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: 'Inter_600SemiBold', fontSize: 15 },
  sub: { fontFamily: 'Inter_400Regular', fontSize: 13 },
  badge: { fontFamily: 'Inter_700Bold', fontSize: 11, borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1, overflow: 'hidden' },
  note: { fontFamily: 'Inter_400Regular', fontSize: 14, padding: 16 },
});

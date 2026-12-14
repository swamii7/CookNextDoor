import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import type { Dish } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { resolveAssetUrl } from '@/lib/assetUrl';
import { distanceKm, inr, RADIUS_KM } from '@/lib/market';
import { ratingOf } from '@/lib/parity';

type Here = { lat: number; lng: number };
type Slide = { key: string; title: string; body: string; cta: string; href: Href; image?: string; bg: string; fg: string; icon: React.ComponentProps<typeof Feather>['name'] };

const nearbyDishes = (dishes: Dish[], here: Here) =>
  dishes.filter((d) => d.published && d.quantityAvailable > 0 && d.chefApproxLat != null && d.chefApproxLng != null &&
    distanceKm(here, { lat: d.chefApproxLat, lng: d.chefApproxLng }) <= RADIUS_KM);

/** Rotating promo banner built only from real nearby dishes and in-app features. */
export function PromoCarousel({ dishes, here }: { dishes: Dish[]; here: Here }) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const w = width - 32;
  const ref = useRef<FlatList<Slide>>(null);
  const [idx, setIdx] = useState(0);

  const slides = useMemo<Slide[]>(() => {
    const near = nearbyDishes(dishes, here);
    const top = [...near].sort((a, b) => (ratingOf(b) ?? 0) - (ratingOf(a) ?? 0) || b.ratingCount - a.ratingCount)[0];
    const newest = [...near].sort((a, b) => b.id - a.id).find((d) => d.id !== top?.id);
    const out: Slide[] = [];
    if (top) out.push({ key: 'top', title: `Top pick: ${top.name}`, body: `${top.chefKitchenName || top.chefName} · ${inr(top.price)}`, cta: 'Order now', href: `/dish/${top.id}` as Href, image: top.image, bg: c.primary, fg: c.primaryForeground, icon: 'star' });
    if (newest) out.push({ key: 'new', title: `Fresh on the menu: ${newest.name}`, body: `${newest.chefKitchenName || newest.chefName} · ${inr(newest.price)}`, cta: 'Take a look', href: `/dish/${newest.id}` as Href, image: newest.image, bg: c.heading, fg: c.primaryForeground, icon: 'zap' });
    out.push({ key: 'tiffin', title: 'Daily tiffin plans', body: 'Home-cooked meals from one kitchen, every day.', cta: 'See plans', href: '/tiffin' as Href, bg: c.secondary, fg: c.secondaryForeground, icon: 'calendar' });
    out.push({ key: 'shelf', title: 'Community Shelf', body: 'Free extra portions shared by neighbours.', cta: 'Browse free food', href: '/community' as Href, bg: c.shelf, fg: c.shelfForeground, icon: 'gift' });
    return out;
  }, [dishes, here, c]);

  useEffect(() => {
    if (slides.length < 2) return;
    const t = setInterval(() => {
      setIdx((i) => {
        const next = (i + 1) % slides.length;
        ref.current?.scrollToOffset({ offset: next * (w + 12), animated: true });
        return next;
      });
    }, 4000);
    return () => clearInterval(t);
  }, [slides.length, w]);

  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => setIdx(Math.round(e.nativeEvent.contentOffset.x / (w + 12)));

  return (
    <View style={{ marginBottom: 16 }}>
      <FlatList
        ref={ref}
        data={slides}
        horizontal
        pagingEnabled={false}
        snapToInterval={w + 12}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onEnd}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
        keyExtractor={(s) => s.key}
        getItemLayout={(_, i) => ({ length: w + 12, offset: (w + 12) * i, index: i })}
        renderItem={({ item: s }) => (
          <Pressable onPress={() => router.push(s.href)} testID={`promo-${s.key}`} style={[st.slide, { width: w, backgroundColor: s.bg }]}>
            <View style={{ flex: 1, padding: 16, justifyContent: 'space-between' }}>
              <View>
                <Feather name={s.icon} size={16} color={s.fg} />
                <Text style={[st.title, { color: s.fg }]} numberOfLines={2}>{s.title}</Text>
                <Text style={[st.body, { color: s.fg }]} numberOfLines={2}>{s.body}</Text>
              </View>
              <View style={[st.cta, { borderColor: s.fg }]}>
                <Text style={{ color: s.fg, fontFamily: 'Inter_700Bold', fontSize: 12 }}>{s.cta}</Text>
                <Feather name="arrow-right" size={12} color={s.fg} />
              </View>
            </View>
            {s.image ? <Image source={{ uri: resolveAssetUrl(s.image) }} style={st.slideImg} contentFit="cover" /> : null}
          </Pressable>
        )}
      />
      <View style={st.dots}>
        {slides.map((s, i) => <View key={s.key} style={[st.dot, { backgroundColor: i === idx ? c.primary : c.border, width: i === idx ? 16 : 6 }]} />)}
      </View>
    </View>
  );
}

type ChefCard = { chefId: number; name: string; kitchen: string; avatar: string | null; verified: boolean; km: number; rating: number | null; dishes: number };

/** Horizontal strip of nearby chef profiles. */
export function ChefStrip({ dishes, here }: { dishes: Dish[]; here: Here }) {
  const c = useColors();
  const chefs = useMemo<ChefCard[]>(() => {
    const map = new Map<number, ChefCard>();
    for (const d of nearbyDishes(dishes, here)) {
      const km = distanceKm(here, { lat: d.chefApproxLat as number, lng: d.chefApproxLng as number });
      const r = ratingOf(d);
      const cur = map.get(d.chefId);
      if (cur) { cur.dishes += 1; if (r !== null && (cur.rating === null || r > cur.rating)) cur.rating = r; continue; }
      map.set(d.chefId, { chefId: d.chefId, name: d.chefName, kitchen: d.chefKitchenName || d.chefName, avatar: d.chefAvatar ?? null, verified: !!d.chefVerified, km, rating: r, dishes: 1 });
    }
    return [...map.values()].sort((a, b) => a.km - b.km).slice(0, 12);
  }, [dishes, here]);

  if (!chefs.length) return null;
  return (
    <View style={{ marginBottom: 18 }}>
      <Text style={[st.section, { color: c.heading }]}>Meet your chefs</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
        {chefs.map((ch) => (
          <Pressable key={ch.chefId} onPress={() => router.push(`/chef/${ch.chefId}`)} testID={`chef-strip-${ch.chefId}`}
            style={({ pressed }) => [st.chef, { backgroundColor: c.card, borderColor: c.border, opacity: pressed ? 0.9 : 1 }]}>
            {ch.avatar ? (
              <Image source={{ uri: resolveAssetUrl(ch.avatar) }} style={st.avatar} contentFit="cover" />
            ) : (
              <View style={[st.avatar, { backgroundColor: c.secondary, alignItems: 'center', justifyContent: 'center' }]}>
                <Text style={{ fontFamily: 'Inter_700Bold', fontSize: 22, color: c.secondaryForeground }}>{ch.name.trim().charAt(0).toUpperCase()}</Text>
              </View>
            )}
            {/* Fixed-width rows so long names truncate inside the card instead of spilling into the next one. */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, marginTop: 8, width: '100%' }}>
              <Text style={{ fontFamily: 'Inter_700Bold', fontSize: 13, color: c.foreground, flexShrink: 1, textAlign: 'center' }} numberOfLines={2}>{ch.name}</Text>
              {ch.verified ? <Feather name="check-circle" size={12} color={c.success} /> : null}
            </View>
            {ch.kitchen !== ch.name ? <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 11, color: c.mutedForeground, width: '100%', textAlign: 'center' }} numberOfLines={1}>{ch.kitchen}</Text> : null}
            <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 11, color: c.mutedForeground, marginTop: 2, width: '100%', textAlign: 'center' }} numberOfLines={1}>
              {ch.rating !== null ? `★ ${ch.rating.toFixed(1)} · ` : ''}{ch.km.toFixed(1)} km
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  slide: { height: 150, borderRadius: 18, overflow: 'hidden', flexDirection: 'row' },
  slideImg: { width: '38%', height: '100%' },
  title: { fontFamily: 'Inter_700Bold', fontSize: 17, marginTop: 6, letterSpacing: -0.3 },
  body: { fontFamily: 'Inter_500Medium', fontSize: 12, marginTop: 4, opacity: 0.9 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 5, marginTop: 8 },
  dot: { height: 6, borderRadius: 3 },
  section: { fontFamily: 'Inter_700Bold', fontSize: 20, letterSpacing: -0.3, paddingHorizontal: 16, marginBottom: 10 },
  chef: { width: 118, borderWidth: 1, borderRadius: 16, padding: 10, alignItems: 'center', overflow: 'hidden' },
  avatar: { width: 64, height: 64, borderRadius: 32 },
});

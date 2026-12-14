import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { DishCategory, type Dish } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { resolveAssetUrl } from '@/lib/assetUrl';
import { hasRealPhoto, type Diet } from '@/lib/discovery';
import type { DiscoveryFilters } from '@/lib/parity';

/**
 * Quick filter chips. They edit the same state as the Filters panel. `countWith` returns how many orderable
 * nearby dishes would show with that chip on alongside every other current filter.
 */
export function QuickChips({ f, setF, diet, setDiet, countWith }: {
  f: DiscoveryFilters; setF: (f: DiscoveryFilters) => void; diet: Diet; setDiet: (d: Diet) => void;
  countWith: (patch: Partial<DiscoveryFilters>, diet?: Diet) => number;
}) {
  const c = useColors();
  const under = f.maxPrice === '150' && f.minPrice === '';
  const chips = [
    { id: 'veg', label: 'Veg only', active: diet === 'Veg', count: countWith({}, 'Veg'), toggle: () => setDiet(diet === 'Veg' ? 'All' : 'Veg') },
    { id: 'rating-4', label: 'Rating 4+', active: f.minRating === '4', count: countWith({ minRating: '4' }), toggle: () => setF({ ...f, minRating: f.minRating === '4' ? '' : '4' }) },
    { id: 'under-150', label: 'Under ₹150', active: under, count: countWith({ maxPrice: '150', minPrice: '' }), toggle: () => setF({ ...f, ...(under ? { maxPrice: '' } : { maxPrice: '150', minPrice: '' }) }) },
    { id: 'prep-30', label: 'Quick prep (≤30 min)', active: f.maxPrep === '30', count: countWith({ maxPrep: '30' }), toggle: () => setF({ ...f, maxPrep: f.maxPrep === '30' ? '' : '30' }) },
    { id: 'fssai', label: 'FSSAI licensed', active: f.fssaiOnly, count: countWith({ fssaiOnly: true }), toggle: () => setF({ ...f, fssaiOnly: !f.fssaiOnly }) },
  ];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} testID="quick-filter-chips"
      contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 10, gap: 8 }}>
      {chips.map((x) => (
        <Pressable key={x.id} onPress={x.toggle} testID={`quick-chip-${x.id}`} accessibilityRole="button" accessibilityState={{ selected: x.active }}
          accessibilityLabel={`${x.label}, ${x.count} dishes${x.active ? ', on' : ''}`}
          style={[s.chip, { backgroundColor: x.active ? c.heading : c.card, borderColor: x.active ? c.heading : c.border }]}>
          {x.active ? <Feather name="check" size={13} color={c.primaryForeground} /> : null}
          <Text style={[s.chipText, { color: x.active ? c.primaryForeground : c.foreground }]}>{x.label}</Text>
          <Text style={[s.count, { color: x.active ? c.accent : c.mutedForeground }]}>{x.count}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

/** "What's on your mind?": categories with at least one orderable nearby dish, each with a real photo of one of them. */
export function CategoryRow({ orderable, cat, setCat }: { orderable: Dish[]; cat: string | null; setCat: (c: string | null) => void }) {
  const c = useColors();
  const tiles = Object.values(DishCategory).map((x) => {
    const list = orderable.filter((d) => d.category === x);
    const photo = list.filter((d) => hasRealPhoto(d.image))
      .sort((a, b) => (b.ratingCount > 0 ? b.rating : -1) - (a.ratingCount > 0 ? a.rating : -1))[0];
    return { cat: x as string, count: list.length, photo };
  }).filter((t) => t.count > 0);
  if (!tiles.length) return null;
  return (
    <View style={{ marginBottom: 6 }} testID="category-row">
      <Text style={[s.title, { color: c.heading }]}>What's on your mind?</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 14, paddingVertical: 8 }}>
        {tiles.map((t) => {
          const on = cat === t.cat;
          return (
            <Pressable key={t.cat} onPress={() => setCat(on ? null : t.cat)} testID={`category-tile-${t.cat}`} accessibilityRole="button"
              accessibilityState={{ selected: on }} accessibilityLabel={`${t.cat}, ${t.count} ${t.count === 1 ? 'dish' : 'dishes'}${on ? ', selected. Tap again to clear.' : ''}`}
              style={{ width: 74, alignItems: 'center', gap: 6 }}>
              <View style={[s.circle, { borderColor: on ? c.heading : 'transparent', backgroundColor: c.secondary }]}>
                {t.photo ? <Image source={{ uri: resolveAssetUrl(t.photo.image) }} style={s.img} contentFit="cover" transition={150} />
                  : <Feather name="coffee" size={24} color={c.mutedForeground} />}
              </View>
              <Text style={{ fontFamily: on ? 'Inter_700Bold' : 'Inter_600SemiBold', fontSize: 12, color: on ? c.heading : c.foreground, textAlign: 'center' }} numberOfLines={2}>{t.cat}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, minHeight: 38 },
  chipText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  count: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 20, letterSpacing: -0.3, paddingHorizontal: 16, marginTop: 4 },
  circle: { width: 70, height: 70, borderRadius: 35, borderWidth: 3, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  img: { width: '100%', height: '100%' },
});

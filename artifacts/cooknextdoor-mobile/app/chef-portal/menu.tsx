import React from 'react';
import { Alert, FlatList, Pressable, RefreshControl, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { getListChefDishesQueryKey, getListDishesQueryKey, useDeleteDish, useListChefDishes, useUpdateDish, type Dish } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { resolveAssetUrl } from '@/lib/assetUrl';
import { errorText, inr } from '@/lib/market';
import { Btn, Card, Empty, ErrorBox, P, Skeleton } from '@/components/kit';
import { useChefId } from '@/context/ChefPortalContext';
import { isLegacyDish, LEGACY_INR_REFERENCE } from '@/lib/dishPricing';

/** Full DishInput from an existing dish, so partial edits (publish toggle) keep every field. */
function dishToInput(d: Dish) {
  return {
    chefId: d.chefId, name: d.name, description: d.description, price: d.price, image: d.image, cuisine: d.cuisine,
    category: d.category, spiceLevel: d.spiceLevel, allergens: d.allergens, dietaryLabels: d.dietaryLabels, isVegan: d.isVegan,
    quantityAvailable: d.quantityAvailable, quantityTotal: d.quantityTotal, availabilityText: d.availabilityText, readyTime: d.readyTime,
    ingredients: d.ingredients ?? undefined, portionSize: d.portionSize ?? null, preparationMinutes: d.preparationMinutes ?? null,
    published: d.published, currency: d.currency,
  };
}

export default function ChefMenu() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { chefId } = useChefId();
  const q = useListChefDishes(chefId, { query: { queryKey: getListChefDishesQueryKey(chefId) } });
  const update = useUpdateDish();
  const del = useDeleteDish();
  const refresh = () => { void qc.invalidateQueries({ queryKey: getListChefDishesQueryKey(chefId) }); void qc.invalidateQueries({ queryKey: getListDishesQueryKey() }); };

  const toggle = (d: Dish) => update.mutate({ id: d.id, data: { ...dishToInput(d), published: !d.published } }, {
    onSuccess: refresh, onError: (e) => Alert.alert("Couldn't update", errorText(e)),
  });
  const remove = (d: Dish) => Alert.alert(`Delete ${d.name}?`, 'It will disappear from your menu. Past test orders keep their record.', [
    { text: 'Keep', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => del.mutate({ id: d.id }, { onSuccess: refresh, onError: (e) => Alert.alert("Couldn't delete", errorText(e)) }) },
  ]);

  return (
    <FlatList
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32 }}
      data={q.data ?? []}
      keyExtractor={(d) => String(d.id)}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={c.primary} />}
      ListHeaderComponent={<View style={{ marginBottom: 12 }}><Btn label="Add a dish" icon="plus" onPress={() => router.push('/chef-portal/dish')} testID="button-add-dish" /></View>}
      ListEmptyComponent={q.isLoading ? <><Skeleton /><Skeleton /></> : q.isError ? <ErrorBox message="Couldn't load your menu." onRetry={() => void q.refetch()} /> : <Empty icon="book-open" title="Your menu is empty" body="Add your first dish with a photo, price and portions." />}
      renderItem={({ item: d }) => (
        <Card style={{ flexDirection: 'row', gap: 12 }}>
          <Image source={{ uri: resolveAssetUrl(d.image) }} style={{ width: 70, height: 70, borderRadius: 10, backgroundColor: c.muted }} contentFit="cover" />
          <View style={{ flex: 1 }}>
            <P bold>{d.name}</P>
            <P muted size={12}>{isLegacyDish(d) ? `≈ ${inr(d.price * LEGACY_INR_REFERENCE.rate)}` : inr(d.price)} · {d.quantityAvailable} portions · {d.category ?? d.cuisine}</P>
            {isLegacyDish(d) ? <P muted size={12}>Legacy price estimate · {LEGACY_INR_REFERENCE.date}</P> : null}
            {d.allergens.length ? <P muted size={12}>Allergens: {d.allergens.join(', ')}</P> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Switch value={d.published} onValueChange={() => toggle(d)} trackColor={{ true: c.heading, false: c.border }} testID={`publish-${d.id}`} />
                <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 12, color: c.foreground }}>{d.published ? 'Live' : 'Hidden'}</Text>
              </View>
              <Pressable onPress={() => router.push({ pathname: '/chef-portal/dish', params: { id: String(d.id) } })} hitSlop={8} testID={`edit-${d.id}`}><Feather name="edit-2" size={18} color={c.primary} /></Pressable>
              <Pressable onPress={() => remove(d)} hitSlop={8} testID={`delete-${d.id}`}><Feather name="trash-2" size={18} color={c.destructive} /></Pressable>
            </View>
          </View>
        </Card>
      )}
    />
  );
}

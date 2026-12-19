import React from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { useQueryClient } from '@tanstack/react-query';
import { getListMarketFavoritesQueryKey, useDeleteMarketFavorite, useListDishes, useListMarketFavorites } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { resolveAssetUrl } from '@/lib/assetUrl';
import { inr } from '@/lib/market';
import { Btn, Card, Empty, ErrorBox, P, Skeleton } from '@/components/kit';

export default function Favorites() {
  const c = useColors();
  const qc = useQueryClient();
  const { isSignedIn } = useAuth();
  const p = { limit: 100 };
  const fav = useListMarketFavorites(p, { query: { queryKey: getListMarketFavoritesQueryKey(p), enabled: !!isSignedIn } });
  const dishes = useListDishes();
  const del = useDeleteMarketFavorite();
  if (!isSignedIn) return <Empty icon="heart" title="Sign in to see favourites" action={<Btn label="Sign in" onPress={() => router.push('/sign-in' as never)} />} />;
  const ids = new Set((fav.data?.items ?? []).map((f) => f.dishId));
  const list = (dishes.data ?? []).filter((d) => ids.has(d.id));
  const missing = (fav.data?.items ?? []).filter((f) => !dishes.data?.some((d) => d.id === f.dishId));
  const remove = (dishId: number) => del.mutate({ id: dishId }, { onSuccess: () => void qc.invalidateQueries({ queryKey: getListMarketFavoritesQueryKey() }) });
  return (
    <FlatList
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{ padding: 16 }}
      data={list}
      keyExtractor={(d) => String(d.id)}
      ListEmptyComponent={fav.isLoading || dishes.isLoading ? <><Skeleton /><Skeleton /></>
        : fav.isError ? <ErrorBox message="Couldn't load favourites." onRetry={() => void fav.refetch()} />
        : <Empty icon="heart" title="No favourites yet" body="Tap the heart on a dish to keep it here." />}
      ListFooterComponent={missing.length ? <P muted size={12}>{missing.length} saved dish(es) are no longer on any menu.</P> : undefined}
      renderItem={({ item: d }) => (
        <Pressable onPress={() => router.push(`/dish/${d.id}`)}>
          <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Image source={{ uri: resolveAssetUrl(d.image) }} style={{ width: 60, height: 60, borderRadius: 10 }} contentFit="cover" />
            <View style={{ flex: 1 }}><P bold>{d.name}</P><P muted size={12}>{d.chefKitchenName || d.chefName} · {inr(d.price)}</P></View>
            <Pressable onPress={() => remove(d.id)} hitSlop={10} testID={`unfav-${d.id}`}><Feather name="heart" size={20} color={c.primary} /></Pressable>
          </Card>
        </Pressable>
      )}
    />
  );
}

import React from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { useQueryClient } from '@tanstack/react-query';
import {
  getListMarketFavoritesQueryKey, useDeleteMarketFavorite, useListMarketFavorites, useSaveMarketFavorite,
} from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { errorText } from '@/lib/market';

/** Dish favourite toggle (the API stores favourites per dish). */
export function FavoriteButton({ dishId, style }: { dishId: number; style?: object }) {
  const c = useColors();
  const qc = useQueryClient();
  const { isSignedIn } = useAuth();
  const p = { dishId };
  const q = useListMarketFavorites(p, { query: { queryKey: getListMarketFavoritesQueryKey(p), enabled: !!isSignedIn } });
  const save = useSaveMarketFavorite();
  const del = useDeleteMarketFavorite();
  const on = (q.data?.items ?? []).some((f) => f.dishId === dishId);
  const busy = save.isPending || del.isPending;
  const done = () => void qc.invalidateQueries({ queryKey: getListMarketFavoritesQueryKey() });
  const fail = (e: unknown) => Alert.alert("Couldn't update favourites", errorText(e));

  const toggle = () => {
    if (!isSignedIn) return router.push('/sign-in' as never);
    if (on) del.mutate({ id: dishId }, { onSuccess: done, onError: fail });
    else save.mutate({ data: { dishId } }, { onSuccess: done, onError: fail });
  };
  return (
    <Pressable onPress={toggle} disabled={busy} hitSlop={8} style={[st.btn, style]} testID={`favorite-${dishId}`}
      accessibilityRole="button" accessibilityLabel={on ? 'Remove from favourites' : 'Add to favourites'}>
      {busy ? <ActivityIndicator color={c.primary} size="small" /> : <Ionicons name={on ? 'heart' : 'heart-outline'} size={22} color={c.primary} />}
    </Pressable>
  );
}

const st = StyleSheet.create({
  btn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,253,248,0.95)', alignItems: 'center', justifyContent: 'center' },
});

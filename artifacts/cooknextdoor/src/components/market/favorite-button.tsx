import { Heart } from "lucide-react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListMarketFavorites, getListMarketFavoritesQueryKey,
  useSaveMarketFavorite, useDeleteMarketFavorite,
} from "@workspace/api-client-react";
import { AUTH, errorText, scopedKey, useMarketUser } from "@/lib/market";
import { useToast } from "@/hooks/use-toast";
import { useCursorPage } from "@/hooks/use-cursor-page";
import { fetchFavoriteBatch } from "@/lib/favorite-batch";

export function useFavorites(dishId?: number) {
  const { ready, userId } = useMarketUser();
  const paging=useCursorPage(`${userId}:${dishId}`);
  const params={cursor:paging.cursor,dishId};
  const key = scopedKey(getListMarketFavoritesQueryKey(params), userId);
  const q = useListMarketFavorites(params,{ query: { queryKey: key, enabled: ready,staleTime:30_000,...(dishId?{queryFn:()=>fetchFavoriteBatch(userId!,dishId)}:{}) }, request: AUTH });
  return { ...q, data:q.data?.items, nextCursor:q.data?.nextCursor,paging,key, ids: new Set((q.data?.items ?? []).map((f) => f.dishId)), ready };
}

export function FavoriteButton({ dishId, className = "" }: { dishId: number; className?: string }) {
  const fav = useFavorites(dishId);
  const qc = useQueryClient();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const save = useSaveMarketFavorite({ request: AUTH });
  const del = useDeleteMarketFavorite({ request: AUTH });
  const on = fav.ids.has(dishId);
  const busy = save.isPending || del.isPending;
  const toggle = () => {
    if (!fav.ready) { navigate("/sign-in"); return; }
    const opts = {
      onSuccess: () => { void qc.invalidateQueries({ queryKey: getListMarketFavoritesQueryKey() }); toast({ title: on ? "Removed from favourites" : "Saved to favourites" }); },
      onError: (e: unknown) => toast({ title: "Couldn't update favourites", description: errorText(e), variant: "destructive" }),
    };
    if (on) del.mutate({ id: dishId }, opts); else save.mutate({ data: { dishId } }, opts);
  };
  return (
    <button type="button" onClick={toggle} disabled={busy} aria-pressed={on} aria-label={on ? "Remove from favourites" : "Save to favourites"}
      className={`inline-flex items-center justify-center w-10 h-10 rounded-full border transition-colors disabled:opacity-50 ${on ? "bg-primary border-primary text-primary-foreground" : "bg-card border-border text-cnd-ink-soft hover:text-primary"} ${className}`}
      data-testid={`button-favorite-${dishId}`}>
      <Heart className={`w-[18px] h-[18px] ${on ? "fill-current" : ""}`} />
    </button>
  );
}

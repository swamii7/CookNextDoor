import {
  useListTestOrders, getListTestOrdersQueryKey,
  useGetTestOrder, getGetTestOrderQueryKey,
  useListMarketReviews, getListMarketReviewsQueryKey,
} from "@workspace/api-client-react";
import { AUTH, scopedKey, useMarketUser } from "@/lib/market";
import { useCursorPage } from "./use-cursor-page";

export function useMyTestOrders(role: "customer" | "chef", refetchInterval = 30_000, status?: string) {
  const { ready, userId } = useMarketUser();
  const paging=useCursorPage(`${userId}:${role}:${status}`);
  const params = { role, cursor:paging.cursor, status };
  const key = scopedKey(getListTestOrdersQueryKey(params), userId);
  const result=useListTestOrders(params, { query: { queryKey: key, enabled: ready, refetchInterval: paging.pageNumber===1?refetchInterval:false, refetchIntervalInBackground:false }, request: AUTH });
  return { ...result, data:result.data?.items, nextCursor:result.data?.nextCursor, paging, key };
}

export function useTestOrder(id: number) {
  const { ready, userId } = useMarketUser();
  const key = scopedKey(getGetTestOrderQueryKey(id), userId);
  return { ...useGetTestOrder(id, { query: { queryKey: key, enabled: ready && id > 0, refetchInterval: 20_000 }, request: AUTH }), key };
}

export function useMyReviews(role: "customer" | "chef", orderId?: number) {
  const { ready, userId } = useMarketUser();
  const paging=useCursorPage(`${userId}:${role}:${orderId}`);
  const params = { role, orderId, cursor:paging.cursor };
  const key = scopedKey(getListMarketReviewsQueryKey(params), userId);
  const result=useListMarketReviews(params, { query: { queryKey: key, enabled: ready }, request: AUTH });
  return { ...result, data:result.data?.items, nextCursor:result.data?.nextCursor, paging, key };
}

/** The signed-in customer's review for one order (same cache entry the order page uses). */
export function useOrderReview(orderId: number, enabled = true) {
  const { ready, userId } = useMarketUser();
  const params = { role: "customer" as const, orderId, cursor: undefined };
  const key = scopedKey(getListMarketReviewsQueryKey(params), userId);
  const result = useListMarketReviews(params, { query: { queryKey: key, enabled: ready && enabled && orderId > 0, staleTime: 60_000 }, request: AUTH });
  return { ...result, review: result.data?.items.find(r => r.orderId === orderId) ?? null };
}

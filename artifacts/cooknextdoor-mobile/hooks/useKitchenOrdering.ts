import { getGetKitchenAvailabilityQueryKey, useGetKitchenAvailability, type KitchenPublic } from '@workspace/api-client-react';

/** Saved pickup hours and not paused: the kitchen takes orders, possibly for a later pickup window. */
export function acceptsOrders(k: KitchenPublic) {
  return !k.settings.paused && k.settings.openDays.length > 0;
}

/** Whether dishes from this kitchen may be added to the cart. Blocks while the status loads and when the
 * kitchen isn't taking orders; a failed status check doesn't block (checkout re-checks the schedule). */
export function useKitchenOrdering(chefId: number, { refresh = false } = {}) {
  const q = useGetKitchenAvailability(chefId, { query: { queryKey: getGetKitchenAvailabilityQueryKey(chefId), enabled: chefId > 0, staleTime: 60_000, refetchInterval: refresh ? 60_000 : false } });
  const blocked = q.data ? !acceptsOrders(q.data) : false;
  return {
    checking: q.isLoading,
    blocked,
    reason: blocked ? (q.data!.reason || "This kitchen isn't taking orders right now.") : null,
  };
}

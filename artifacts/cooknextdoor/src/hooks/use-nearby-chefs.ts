import { useListChefs, getListChefsQueryKey, useListDishes, getListDishesQueryKey } from "@workspace/api-client-react";
import { distanceMiles, NEARBY_RADIUS_MILES, useCustomerLocation } from "@/lib/location";

export function useNearbyChefs() {
  const location = useCustomerLocation();
  const query = useListChefs({
    query: {
      queryKey: getListChefsQueryKey(),
      enabled: !!location,
      staleTime: 0,
      refetchInterval: 30_000,
      refetchOnWindowFocus: true,
    },
  });
  const nearby = location ? (query.data ?? [])
    .filter(chef => chef.approxLat != null && chef.approxLng != null)
    .map(chef => ({
      ...chef,
      distance: distanceMiles(location.lat, location.lng, chef.approxLat!, chef.approxLng!),
    }))
    .filter(chef => chef.distance <= NEARBY_RADIUS_MILES)
    .sort((a, b) => a.distance - b.distance) : [];
  // Check the unfiltered menu, so an empty cuisine/search result never enables
  // a misleading "no chefs available" alert.
  const foodQuery = useListDishes(undefined, {
    query: {
      queryKey: getListDishesQueryKey(),
      enabled: !!location && query.isSuccess && nearby.length > 0,
      staleTime: 0, refetchInterval: 30_000, refetchOnWindowFocus: true,
    },
  });
  const nearbyIds = new Set(nearby.map(chef => chef.id));
  const foodAvailabilityKnown = query.isSuccess && (nearby.length === 0 || foodQuery.isSuccess);
  const hasAvailableFood = (foodQuery.data ?? []).some(dish => nearbyIds.has(dish.chefId) && dish.quantityAvailable > 0);
  return { ...query, nearby, foodAvailabilityKnown, hasAvailableFood };
}

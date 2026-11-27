import { useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { listDishes } from "@workspace/api-client-react";
import type { CartItem } from "./use-cart";
import { itemAvailability } from "@/lib/cart-availability";

export function useCartAvailability(items: CartItem[]) {
  const latestItems = useRef(items);
  latestItems.current = items;
  const query = useQuery({
    queryKey: ["cart-live-availability"],
    queryFn: () => listDishes(undefined, { cache: "no-store" }),
    enabled: items.length > 0,
    staleTime: 0,
    refetchInterval: 15_000,
    refetchOnWindowFocus: "always",
    retry: false,
  });
  const statusFor = (item: CartItem) => query.isError
    ? { available: false, remaining: 0, message: "Availability could not be checked" }
    : !query.data
      ? { available: false, remaining: 0, message: "Checking availability…" }
      : itemAvailability(item, query.data);
  const allAvailable = !!items.length && query.isSuccess && items.every(item => statusFor(item).available);
  const checkNow = async () => {
    const result = await query.refetch();
    return !result.isError && !!result.data && latestItems.current.length > 0 &&
      latestItems.current.every(item => itemAvailability(item, result.data!).available);
  };
  return { statusFor, allAvailable, checking: query.isFetching, failed: query.isError, checkNow, dishes: query.data ?? [] };
}

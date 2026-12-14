import { Link } from "wouter";
import { useGetChef, getGetChefQueryKey } from "@workspace/api-client-react";
import type { CartItem } from "@/hooks/use-cart";

/** Live profile lookup also fills source information for carts saved before names
 * were stored. Existing snapshots remain usable when the chef is unavailable. */
export function CartItemSource({ item }: { item: CartItem }) {
  const { data: chef, isPending } = useGetChef(item.chefId, {
    query: { queryKey: getGetChefQueryKey(item.chefId), enabled: item.chefId > 0, staleTime: 0, refetchOnWindowFocus: true },
  });
  const chefName = chef?.name || item.chefName;
  const kitchenName = chef ? chef.kitchenName : item.chefKitchenName;
  // No registered kitchen name: fall back to "<first name>'s Home Kitchen", or "Home kitchen".
  const firstName = chefName?.trim().split(/\s+/)[0];
  const kitchenLabel = kitchenName?.trim() || (chef || kitchenName === "" || !isPending
    ? (firstName ? `${firstName}'s Home Kitchen` : "Home kitchen")
    : "Loading…");
  return (
    <div className="text-xs leading-relaxed my-1 break-words" data-testid={`cart-item-source-${item.dishId}`}>
      <p><span className="text-muted-foreground">Chef: </span>
        <Link href={`/chef/${item.chefId}`} className="font-semibold text-primary hover:underline">
          {chefName || (isPending ? "Loading…" : "Name unavailable")}
        </Link>
      </p>
      <p><span className="text-muted-foreground">Kitchen: </span>
        <span className="text-foreground">{kitchenLabel}</span>
      </p>
    </div>
  );
}

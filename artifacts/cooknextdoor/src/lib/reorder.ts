import { useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { getDish, getGetKitchenAvailabilityQueryKey, type TestOrder } from "@workspace/api-client-react";
import { useCart, type CartItem } from "@/hooks/use-cart";
import { useToast } from "@/hooks/use-toast";
import { fetchKitchenBatch } from "@/lib/kitchen-batch";
import { acceptsOrders } from "@/components/market/kitchen-availability";

/** Rebuilds a fresh cart from a past test order using live dish data. */
export async function rebuildCart(order: TestOrder, qc: QueryClient) {
  const notes: string[] = [];
  const next: CartItem[] = [];
  // Same rule as adding from the menu: a paused kitchen or one without saved hours can't take orders.
  // A failed status check doesn't block here; checkout re-checks the schedule.
  try {
    const kitchen = await qc.fetchQuery({ queryKey: getGetKitchenAvailabilityQueryKey(order.chefId), queryFn: () => fetchKitchenBatch(order.chefId), staleTime: 0 });
    if (!acceptsOrders(kitchen)) return { next, notes: [kitchen.reason || "This kitchen isn't taking orders right now."] };
  } catch { /* fall through to per-dish checks */ }
  for (const it of order.items) {
    try {
      const d = await qc.fetchQuery({ queryKey: ["reorder-dish", it.dishId], queryFn: () => getDish(it.dishId, { cache: "no-store" }), staleTime: 0 });
      if (!d.published || d.quantityAvailable <= 0) { notes.push(`${it.name} is unavailable right now.`); continue; }
      const qty = Math.min(it.quantity, d.quantityAvailable);
      if (qty < it.quantity) notes.push(`${it.name}: only ${qty} left, quantity reduced.`);
      if (d.price !== it.unitPrice) notes.push(`${it.name} now costs ₹${d.price} (was ₹${it.unitPrice}).`);
      next.push({ dishId: d.id, name: d.name, image: d.image, unitPrice: d.price, quantity: qty, spiceLevel: d.spiceLevel, currency: d.currency ?? "INR", chefId: d.chefId, chefName: d.chefName, chefKitchenName: d.chefKitchenName });
    } catch {
      notes.push(`${it.name} could not be found.`);
    }
  }
  return { next, notes };
}

/** Shared "Reorder" action for the order page and the orders list. */
export function useReorder() {
  const qc = useQueryClient();
  const { replaceCart, items: cartItems } = useCart();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [pendingId, setPendingId] = useState<number | null>(null);

  const reorder = async (order: TestOrder) => {
    if (pendingId !== null) return;
    setPendingId(order.id);
    let result: Awaited<ReturnType<typeof rebuildCart>>;
    try { result = await rebuildCart(order, qc); } finally { setPendingId(null); }
    const { next, notes } = result;
    if (!next.length) return void toast({ title: "Nothing to reorder", description: notes.join(" ") || "None of these dishes are available.", variant: "destructive" });
    const otherKitchen = cartItems.length > 0 && cartItems[0].chefId !== order.chefId;
    if (cartItems.length && !window.confirm(otherKitchen
      ? "Your cart has items from another kitchen. Clear it and start a new cart with this reorder?"
      : "Your cart already has items. Replace them with this reorder?")) {
      return void toast({ title: "Cart unchanged", description: "Your existing cart was kept." });
    }
    replaceCart(next);
    toast({ title: "Fresh cart ready", description: notes.length ? notes.join(" ") : "All dishes available at current prices." });
    navigate("/cart");
  };
  return { reorder, pendingId };
}

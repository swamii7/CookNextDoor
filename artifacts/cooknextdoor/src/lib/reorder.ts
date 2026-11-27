import type { QueryClient } from "@tanstack/react-query";
import { getDish, type TestOrder } from "@workspace/api-client-react";
import type { CartItem } from "@/hooks/use-cart";

/** Rebuilds a fresh cart from a past test order using live dish data. */
export async function rebuildCart(order: TestOrder, qc: QueryClient) {
  const notes: string[] = [];
  const next: CartItem[] = [];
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

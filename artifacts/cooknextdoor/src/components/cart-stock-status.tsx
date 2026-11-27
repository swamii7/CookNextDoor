import type { ItemAvailability } from "@/lib/cart-availability";

export function CartStockStatus({ status }: { status: ItemAvailability }) {
  return (
    <p role="status" className={`text-xs font-semibold my-2 ${status.available ? "text-cnd-olive" : "text-destructive"}`}>
      {status.message}
    </p>
  );
}

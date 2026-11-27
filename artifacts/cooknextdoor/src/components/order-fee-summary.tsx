import { formatMoney } from "@/lib/money";
import { previewOrderTotal } from "@/lib/order-fees";

export function OrderFeeSummary({ subtotal, currency, itemCount }: { subtotal: number; currency: string; itemCount: number }) {
  if (!itemCount) return null;
  const { total, estimated } = previewOrderTotal(subtotal, currency, itemCount);
  return (
    <div className="space-y-3 mt-3" data-testid="order-fee-summary">
      <div className="flex justify-between border-t border-border pt-3 font-bold">
        <span>Estimated total</span>
        <span data-testid="estimated-order-total">{total === null ? "Unavailable" : `${estimated ? "≈ " : ""}${formatMoney(total, "INR")}`}</span>
      </div>
      <p className="text-xs text-muted-foreground">Food total only. Taxes and delivery charges are not configured yet; this is not a final payable quote.</p>
    </div>
  );
}

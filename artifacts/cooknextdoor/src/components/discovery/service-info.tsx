import { Timer, ShoppingBag, Truck } from "lucide-react";

/** Preparation time is cooking time only, so it is shown alongside how the food can be collected.
 * Delivery stays "not available" until a courier service is connected. */
export function ServiceInfo({ prepMinutes, testId }: { prepMinutes: number | null | undefined; testId?: string }) {
  const prep = prepMinutes != null && prepMinutes > 0 ? `about ${prepMinutes} min` : "not specified";
  return (
    <ul className="flex flex-col gap-0.5 text-xs text-muted-foreground" data-testid={testId}>
      <li className="inline-flex items-center gap-1"><Timer className="w-3.5 h-3.5" aria-hidden="true" /><span className="font-semibold">Preparation:</span> {prep}</li>
      <li className="inline-flex items-center gap-1"><ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" /><span className="font-semibold">Pickup:</span> available</li>
      <li className="inline-flex items-center gap-1"><Truck className="w-3.5 h-3.5" aria-hidden="true" /><span className="font-semibold">Delivery:</span> not available</li>
    </ul>
  );
}

import { getGetKitchenAvailabilityQueryKey, type KitchenPublic } from "@workspace/api-client-react";
import { useQuery } from "@tanstack/react-query";
import { fetchKitchenBatch } from "@/lib/kitchen-batch";
import { Clock, PauseCircle } from "lucide-react";
import { WEEKDAYS } from "@/lib/market";
import { KitchenClosedActions } from "@/components/market/kitchen-closed-actions";

export function useKitchen(chefId: number) {
  return useQuery({
    queryKey:getGetKitchenAvailabilityQueryKey(chefId),queryFn:()=>fetchKitchenBatch(chefId),
    enabled:chefId>0,staleTime:60_000,refetchInterval:60_000,refetchIntervalInBackground:false,retry:1,
  });
}

/** A kitchen accepts orders when it has saved pickup hours and isn't paused. It may still be
 * closed right now (outside hours, holiday) while taking scheduled pickups for later. */
export function acceptsOrders(k: KitchenPublic) {
  return !k.settings.paused && k.settings.openDays.length > 0;
}

/** Whether dishes from this kitchen may be added to the cart. Blocks while the status loads and when the
 * kitchen isn't taking orders; a failed status check doesn't block (checkout re-checks the schedule). */
export function useKitchenOrdering(chefId: number) {
  const q = useKitchen(chefId);
  const blocked = q.data ? !acceptsOrders(q.data) : false;
  return {
    checking: q.isLoading,
    blocked,
    reason: blocked ? (q.data!.reason || "This kitchen isn't taking orders right now.") : null,
  };
}

export function KitchenAvailability({ chefId, compact = false, actions = true }: { chefId: number; compact?: boolean; actions?: boolean }) {
  const { data, isLoading, isError } = useKitchen(chefId);
  if (isLoading) return <span className="inline-block h-6 w-40 rounded-full bg-muted animate-pulse" data-testid="kitchen-availability-loading" />;
  if (isError || !data) return <span className="text-xs text-muted-foreground" data-testid="kitchen-availability-error">Kitchen hours unavailable right now</span>;
  const s = data.settings;
  const days = s.openDays.length === 7 ? "Every day" : s.openDays.length === 0 ? "No open days" : [...s.openDays].sort().map((d) => WEEKDAYS[d]).join(", ");
  const accepting = acceptsOrders(data);
  const pill = (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${accepting ? "bg-cnd-pistachio text-cnd-olive" : "bg-destructive/10 text-destructive"}`} data-testid={`status-kitchen-${chefId}`}>
      {accepting ? <Clock className="w-3.5 h-3.5" /> : <PauseCircle className="w-3.5 h-3.5" />}
      {data.available ? "Taking pickups now" : accepting ? `Pickups ${s.opensAt}–${s.closesAt} · order ahead` : "Not taking orders"}
    </span>
  );
  if (compact) return pill;
  if (!accepting) {
    // One place says why the kitchen can't take orders and what to do next; the rest of the page doesn't repeat it.
    const why = s.openDays.length === 0 ? "This cook hasn't set pickup hours yet." : s.paused ? "This cook has paused ordering for now." : (data.reason || "This kitchen isn't taking orders right now.");
    return (
      <div className="rounded-xl border border-destructive/30 bg-card p-3 text-sm" data-testid={`card-kitchen-availability-${chefId}`}>
        <div className="flex flex-wrap items-center gap-2">{pill}<span className="text-muted-foreground" data-testid={`text-kitchen-closed-reason-${chefId}`}>{why}</span></div>
        <p className="text-xs text-muted-foreground mt-2">You can browse the menu, but dishes can't be ordered until the kitchen opens.</p>
        {actions && <KitchenClosedActions chefId={chefId} />}
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-border bg-card p-3 text-sm" data-testid={`card-kitchen-availability-${chefId}`}>
      <div className="flex flex-wrap items-center gap-2">{pill}<span className="text-muted-foreground">{`${days} · ${s.opensAt}–${s.closesAt} IST`}</span></div>
      {!data.available && data.reason && <p className="text-xs mt-2 text-muted-foreground">{data.reason}. You can still order for a later pickup window.</p>}
    </div>
  );
}

import { getGetKitchenAvailabilityQueryKey } from "@workspace/api-client-react";
import { useQuery } from "@tanstack/react-query";
import { fetchKitchenBatch } from "@/lib/kitchen-batch";
import { Clock, PauseCircle } from "lucide-react";
import { WEEKDAYS } from "@/lib/market";

export function useKitchen(chefId: number) {
  return useQuery({
    queryKey:getGetKitchenAvailabilityQueryKey(chefId),queryFn:()=>fetchKitchenBatch(chefId),
    enabled:chefId>0,staleTime:60_000,refetchInterval:60_000,refetchIntervalInBackground:false,retry:1,
  });
}

export function KitchenAvailability({ chefId, compact = false }: { chefId: number; compact?: boolean }) {
  const { data, isLoading, isError } = useKitchen(chefId);
  if (isLoading) return <span className="inline-block h-6 w-40 rounded-full bg-muted animate-pulse" data-testid="kitchen-availability-loading" />;
  if (isError || !data) return <span className="text-xs text-muted-foreground" data-testid="kitchen-availability-error">Kitchen hours unavailable right now</span>;
  const s = data.settings;
  const days = s.openDays.length === 7 ? "Every day" : s.openDays.length === 0 ? "No open days" : [...s.openDays].sort().map((d) => WEEKDAYS[d]).join(", ");
  const pill = (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${data.available ? "bg-cnd-pistachio text-cnd-olive" : "bg-destructive/10 text-destructive"}`} data-testid={`status-kitchen-${chefId}`}>
      {data.available ? <Clock className="w-3.5 h-3.5" /> : <PauseCircle className="w-3.5 h-3.5" />}
      {data.available ? "Taking test pickups" : "Not taking orders"}
    </span>
  );
  if (compact) return pill;
  return (
    <div className="rounded-xl border border-border bg-card p-3 text-sm" data-testid={`card-kitchen-availability-${chefId}`}>
      <div className="flex flex-wrap items-center gap-2">{pill}<span className="text-muted-foreground">{days} · {s.opensAt}–{s.closesAt} IST</span></div>
      {!data.available && data.reason && <p className="text-xs text-destructive mt-2">{data.reason}</p>}
    </div>
  );
}

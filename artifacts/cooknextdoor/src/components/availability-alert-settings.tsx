import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { listAvailabilityAlerts, cancelAvailabilityAlert } from "@workspace/api-client-react";

export function AvailabilityAlertSettings() {
  const { userId, isSignedIn } = useAuth();
  const client = useQueryClient();
  const key = ["nearby-chef-alerts", userId];
  const query = useQuery({ queryKey: key, queryFn: () => listAvailabilityAlerts({ credentials: "include" }), enabled: !!isSignedIn });
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState("");
  const cancel = async (id: number) => {
    setBusy(id); setError("");
    try {
      await cancelAvailabilityAlert(id, { credentials: "include" });
      await client.invalidateQueries({ queryKey: key });
    } catch { setError("Couldn't cancel the alert. Please try again."); }
    finally { setBusy(null); }
  };
  return (
    <section className="rounded-2xl border border-border bg-card p-4 mb-5" aria-labelledby="availability-alert-settings-title">
      <h2 id="availability-alert-settings-title" className="font-semibold">Nearby-chef alerts</h2>
      <p className="text-xs text-muted-foreground mt-1">One-time alerts in your website notification bell.</p>
      {query.isPending ? <p role="status" className="text-sm mt-3">Loading alerts…</p> : query.isError ?
        <button className="mt-3 text-primary underline text-sm" onClick={() => void query.refetch()}>Couldn’t load alerts. Retry</button> :
        !query.data?.some(a => a.active) ? <p className="text-sm text-muted-foreground mt-3">No active alerts. Choose “Notify me in app” when no chefs are nearby.</p> :
        <ul className="mt-3 space-y-3">{query.data.filter(a => a.active).map(a => (
          <li key={a.id} className="flex items-center justify-between gap-3 text-sm">
            <span className="min-w-0 break-words">{a.area}</span>
            <button className="text-primary font-semibold shrink-0 disabled:opacity-50" disabled={busy !== null} onClick={() => void cancel(a.id)}>
              {busy === a.id ? "Cancelling…" : "Cancel"}
            </button>
          </li>
        ))}</ul>}
      {error && <p role="alert" className="text-xs text-destructive mt-2">{error}</p>}
    </section>
  );
}

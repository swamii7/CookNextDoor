import { useState } from "react";
import { useAuth, SignInButton } from "@/lib/auth";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, BellRing, Loader2 } from "lucide-react";
import { listAvailabilityAlerts, subscribeAvailabilityAlert, cancelAvailabilityAlert } from "@workspace/api-client-react";
import { useCustomerLocation, NEARBY_RADIUS_KM } from "@/lib/location";

export function NearbyChefAlert() {
  const location = useCustomerLocation();
  const { isSignedIn, userId } = useAuth();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const key = ["nearby-chef-alerts", userId];
  const query = useQuery({
    queryKey: key, queryFn: () => listAvailabilityAlerts({ credentials: "include" }),
    enabled: !!isSignedIn, staleTime: 0, refetchInterval: 30_000,
  });
  if (!location) return null;
  const lat = Number(location.lat.toFixed(3)), lng = Number(location.lng.toFixed(3));
  const subscription = query.data?.find(a => a.lat === lat && a.lng === lng);
  const active = subscription?.active;
  const update = async () => {
    if (busy) return;
    setBusy(true); setError("");
    try {
      if (active) await cancelAvailabilityAlert(subscription.id, { credentials: "include" });
      else await subscribeAvailabilityAlert({ area: location.label, lat, lng }, { credentials: "include" });
      await client.invalidateQueries({ queryKey: key });
    } catch (err) {
      setError((err as { data?: { error?: string } }).data?.error ?? "Couldn't update your alert. Please try again.");
    } finally { setBusy(false); }
  };
  return (
    <div className="rounded-xl border border-border bg-card p-4 text-left mt-4" data-testid="nearby-chef-alert">
      <div className="flex gap-2 items-center font-semibold text-cnd-olive">
        {active ? <BellRing className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
        {active ? "Your nearby-chef alert is on" : "Know when a nearby kitchen has food"}
      </div>
      <p className="text-sm text-muted-foreground mt-2">
        {active ? `We'll add a notification when a chef has food available within ${NEARBY_RADIUS_KM} km of ${location.label}.`
          : `Get a one-time alert when a chef within ${NEARBY_RADIUS_KM} km of ${location.label} has food available.`}
      </p>
      <p className="text-xs text-muted-foreground mt-1">Alerts appear in the website’s notification bell when you’re signed in. No email, SMS or push message is sent.</p>
      {!isSignedIn ? (
        <SignInButton mode="modal"><button className="mt-3 rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground" data-testid="button-sign-in-alert">Sign in to notify me</button></SignInButton>
      ) : query.isError ? (
        <button onClick={() => void query.refetch()} className="mt-3 text-sm text-primary underline">Couldn’t load your alerts. Retry</button>
      ) : (
        <button onClick={() => void update()} disabled={busy || query.isPending}
          className="mt-3 rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50 inline-flex gap-2 items-center"
          data-testid={active ? "button-cancel-nearby-alert" : "button-notify-nearby-chefs"}>
          {(busy || query.isPending) && <Loader2 className="h-4 w-4 animate-spin" />}
          {busy ? "Saving…" : active ? "Cancel alert" : "Notify me in app"}
        </button>
      )}
      {active && <p role="status" className="mt-2 text-xs text-cnd-olive">You’re registered for this area. You can cancel anytime.</p>}
      {!active && subscription?.notifiedAt && <p role="status" className="mt-2 text-xs text-muted-foreground">Your last alert was sent. Check the notification bell.</p>}
      {error && <p role="alert" className="mt-2 text-xs text-destructive">{error}</p>}
    </div>
  );
}

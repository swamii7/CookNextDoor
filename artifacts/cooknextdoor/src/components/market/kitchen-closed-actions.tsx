import { useState } from "react";
import { Link } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, BellRing, Compass, Loader2 } from "lucide-react";
import { listKitchenAlerts, subscribeKitchenAlert, cancelKitchenAlert } from "@workspace/api-client-react";
import { useAuth, SignInButton } from "@/lib/auth";

/** "Notify me when ordering opens" for a kitchen that isn't taking orders. One in-app (and phone push) alert. */
export function KitchenAlertButton({ chefId, className = "" }: { chefId: number; className?: string }) {
  const { isSignedIn, userId } = useAuth();
  const client = useQueryClient();
  const key = ["kitchen-alerts", userId];
  const query = useQuery({ queryKey: key, queryFn: () => listKitchenAlerts({ credentials: "include" }), enabled: !!isSignedIn, staleTime: 30_000 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = !!query.data?.find(a => a.chefId === chefId && a.active);
  const base = `inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold disabled:opacity-60 ${className}`;

  if (!isSignedIn) {
    return (
      <SignInButton mode="modal">
        <button type="button" className={`${base} bg-primary text-primary-foreground`} data-testid="button-sign-in-kitchen-alert">
          <Bell className="w-4 h-4" aria-hidden="true" />Sign in to get notified
        </button>
      </SignInButton>
    );
  }
  const toggle = async () => {
    if (busy) return;
    setBusy(true); setError("");
    try {
      if (active) await cancelKitchenAlert(chefId, { credentials: "include" });
      else await subscribeKitchenAlert({ chefId }, { credentials: "include" });
      await client.invalidateQueries({ queryKey: key });
    } catch (err) {
      setError((err as { data?: { error?: string } }).data?.error ?? "Couldn't update your alert. Please try again.");
    } finally { setBusy(false); }
  };
  return (
    <span className="inline-flex flex-col items-stretch">
      <button type="button" onClick={() => void toggle()} disabled={busy || query.isPending} aria-pressed={active}
        className={`${base} ${active ? "border border-cnd-olive text-cnd-olive bg-cnd-pistachio" : "bg-primary text-primary-foreground"}`}
        data-testid={active ? "button-cancel-kitchen-alert" : "button-kitchen-alert"}>
        {busy || query.isPending ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : active ? <BellRing className="w-4 h-4" aria-hidden="true" /> : <Bell className="w-4 h-4" aria-hidden="true" />}
        {active ? "We'll notify you · Cancel" : "Notify me when ordering opens"}
      </button>
      {error && <span role="alert" className="mt-1 text-xs text-destructive">{error}</span>}
    </span>
  );
}

/** Next steps when a kitchen isn't taking orders: get an alert, or go back to Discover and order elsewhere. */
export function KitchenClosedActions({ chefId, compact = false }: { chefId: number; compact?: boolean }) {
  return (
    <div className={`flex flex-wrap gap-2 ${compact ? "" : "mt-3"}`} data-testid={`kitchen-closed-actions-${chefId}`}>
      <KitchenAlertButton chefId={chefId} />
      <Link href="/" className="inline-flex items-center justify-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-bold text-cnd-ink hover:bg-cnd-pistachio" data-testid="link-browse-open-kitchens">
        <Compass className="w-4 h-4" aria-hidden="true" />Browse kitchens taking orders
      </Link>
    </div>
  );
}

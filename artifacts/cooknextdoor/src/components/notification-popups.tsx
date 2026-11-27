import { useEffect, useRef, useSyncExternalStore } from "react";
import { useAuth } from "@/lib/auth";
import { useLocation } from "wouter";
import { getListNotificationsQueryKey, useListNotifications } from "@workspace/api-client-react";
import { toast } from "@/hooks/use-toast";
import { ToastAction } from "@/components/ui/toast";
import { resolveNotificationLink } from "@/lib/notification-links";
import { newPopupNotifications, safePopupLink } from "@/lib/notification-popups";

const preferenceEvent = "cnd-popup-preference";
function subscribe(onChange: () => void) {
  window.addEventListener(preferenceEvent, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(preferenceEvent, onChange);
    window.removeEventListener("storage", onChange);
  };
}
function usePopupPreference(userId: string) {
  const key = `cnd-notification-popups:${userId}`;
  const enabled = useSyncExternalStore(subscribe, () => {
    try { return localStorage.getItem(key) !== "off"; } catch { return true; }
  }, () => true);
  return { enabled, setEnabled(value: boolean) {
    try { localStorage.setItem(key, value ? "on" : "off"); }
    catch { toast({ title: "Couldn't save your preference", description: "Your browser is blocking local storage.", variant: "destructive" }); return; }
    window.dispatchEvent(new Event(preferenceEvent));
  } };
}

export function NotificationPopupPreference() {
  const { userId } = useAuth();
  return userId ? <Preference key={userId} userId={userId} /> : null;
}
function Preference({ userId }: { userId: string }) {
  const { enabled, setEnabled } = usePopupPreference(userId);
  return <div className="px-4 py-3 border-b border-border">
    <label className="flex items-center justify-between gap-3 text-sm font-semibold">
      Pop-up alerts
      <input type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)}
        className="h-4 w-4 accent-primary" data-testid="toggle-notification-popups" />
    </label>
    <p className="text-xs text-muted-foreground mt-1">While this website is open. Saved for this account in this browser.</p>
  </div>;
}

/** Mount once outside both customer and chef routers. */
export function NotificationPopups() {
  const { userId, isLoaded } = useAuth();
  return isLoaded && userId ? <Listener key={userId} userId={userId} /> : null;
}
function Listener({ userId }: { userId: string }) {
  const [, navigate] = useLocation();
  const { enabled } = usePopupPreference(userId);
  const storageKey = `cnd-notification-popup-last:${userId}`;
  const last = useRef<number | null>(null);
  const initialized = useRef(false);
  const currentToast = useRef<ReturnType<typeof toast> | null>(null);
  const { data } = useListNotifications({
    query: { queryKey: [...getListNotificationsQueryKey(), userId], staleTime: 15_000,
      refetchInterval: 25_000, refetchIntervalInBackground: false },
  });

  useEffect(() => () => { currentToast.current?.dismiss(); }, []);
  useEffect(() => {
    if (!enabled) currentToast.current?.dismiss();
    if (!data) return;
    if (!initialized.current) {
      initialized.current = true;
      try {
        const saved = sessionStorage.getItem(storageKey);
        if (saved !== null && /^\d+$/.test(saved)) last.current = Number(saved);
      } catch { /* Memory-only deduplication when storage is unavailable. */ }
    }
    const { latest, fresh } = newPopupNotifications(data.notifications, last.current);
    last.current = latest;
    try { sessionStorage.setItem(storageKey, String(latest)); } catch { /* See above. */ }
    if (!enabled || !fresh.length) return;
    const newest = fresh[0];
    currentToast.current?.dismiss();
    currentToast.current = toast({
      title: fresh.length > 1 ? `${fresh.length} new notifications` : newest.title,
      description: fresh.length > 1 ? `${newest.title}. Open the notification bell to see all updates.` : newest.body,
      duration: 9000,
      action: safePopupLink(newest.link) ? <ToastAction altText="Open notification" onClick={() => navigate(resolveNotificationLink(newest.link!))}>View</ToastAction> : undefined,
    });
  }, [data, enabled, storageKey, navigate]);
  return null;
}

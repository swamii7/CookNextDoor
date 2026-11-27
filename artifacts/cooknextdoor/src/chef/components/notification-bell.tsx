import { useEffect, useRef, useState } from "react";
import { Bell, ChefHat, Gift, PartyPopper, XCircle } from "lucide-react";
import { useLocation } from "wouter";
import { resolveNotificationLink } from "@/lib/notification-links";
import { useAuth } from "@/lib/auth";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListNotifications,
  useMarkNotificationsRead,
  getListNotificationsQueryKey,
} from "@workspace/api-client-react";
import { formatDistanceToNow } from "date-fns";
import { NotificationPopupPreference } from "@/components/notification-popups";

const ICONS: Record<string, typeof Bell> = {
  new_order: ChefHat,
  order_ready: PartyPopper,
  order_declined: XCircle,
  community_post: Gift,
};


export function NotificationBell({ align = "right" }: { align?: "left" | "right" }) {
  const { isSignedIn, userId } = useAuth();
  const [open, setOpen] = useState(false);
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const panelRef = useRef<HTMLDivElement>(null);

  const { data } = useListNotifications({
    query: {
      queryKey: [...getListNotificationsQueryKey(), userId],
      enabled: !!isSignedIn,
      refetchInterval: 25_000,
      staleTime: 15_000,
    },
  });

  const markRead = useMarkNotificationsRead({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() });
      },
    },
  });

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  if (!isSignedIn) return null;

  const unreadCount = data?.unreadCount ?? 0;
  const notifications = data?.notifications ?? [];

  const go = (link: string | null) => {
    if (!link) return;
    if (/^https?:\/\//.test(link)) {
      window.location.assign(link);
      return;
    }
    // Portal is a nested route; "~" navigates from the app root, same tab.
    setLocation("~" + resolveNotificationLink(link));
  };

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        data-testid="button-notifications"
        aria-label="Notifications"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next && unreadCount > 0) markRead.mutate();
        }}
        className="relative w-10 h-10 rounded-full grid place-items-center border border-border bg-card hover:bg-secondary transition-colors"
      >
        <Bell className="w-[18px] h-[18px] text-cnd-olive" />
        {unreadCount > 0 && (
          <span data-testid="text-unread-count" className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold grid place-items-center">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>
      {open && (
        <div className={`absolute ${align === "right" ? "right-0" : "left-0"} mt-2 w-[340px] max-w-[90vw] bg-card border border-border rounded-2xl shadow-[0_18px_50px_rgba(42,36,32,0.16)] z-50 overflow-hidden`}>
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <span className="font-serif font-semibold text-cnd-olive">Notifications</span>
          </div>
          <NotificationPopupPreference />
          {notifications.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">Nothing new from the neighbourhood.</p>
          ) : (
            <ul className="max-h-[380px] overflow-y-auto">
              {notifications.map((n) => {
                const Icon = ICONS[n.type] ?? Bell;
                return (
                  <li key={n.id}>
                    <button
                      data-testid={`notification-item-${n.id}`}
                      onClick={() => {
                        setOpen(false);
                        go(n.link);
                      }}
                      className={`w-full text-left px-4 py-3 flex gap-3 border-b border-border/60 last:border-b-0 hover:bg-secondary/60 ${n.unread ? "bg-primary/5" : ""}`}
                    >
                      <span className="w-8 h-8 shrink-0 rounded-full bg-secondary grid place-items-center mt-0.5">
                        <Icon className="w-4 h-4 text-primary" strokeWidth={2.2} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[13px] font-semibold leading-tight">{n.title}</span>
                        <span className="block text-[12px] text-muted-foreground leading-snug mt-0.5">{n.body}</span>
                        <span className="block text-[11px] text-muted-foreground/70 mt-1">
                          {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

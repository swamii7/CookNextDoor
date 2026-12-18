import { useEffect, useRef, useState } from "react";
import { Bell, ChefHat, Gift, PartyPopper, XCircle, UtensilsCrossed } from "lucide-react";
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
  chef_available: ChefHat,
  kitchen_open: ChefHat,
  new_order: ChefHat,
  order_ready: PartyPopper,
  order_declined: XCircle,
  community_post: Gift,
};

export function NotificationBell() {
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
        queryClient.invalidateQueries({
          queryKey: getListNotificationsQueryKey(),
        });
      },
    },
  });

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  if (!isSignedIn) return null;

  const unreadCount = data?.unreadCount ?? 0;
  const notifications = data?.notifications ?? [];

  const handleOpen = () => {
    const next = !open;
    setOpen(next);
    if (next && unreadCount > 0) {
      markRead.mutate();
    }
  };

  return (
    <div className="relative" ref={panelRef}>
      <button
        onClick={handleOpen}
        data-testid="button-notifications"
        aria-label="Notifications"
        className="w-9 h-9 rounded-full grid place-items-center bg-card border border-border relative"
      >
        <Bell className="w-[18px] h-[18px]" strokeWidth={2.2} />
        {unreadCount > 0 && (
          <span
            data-testid="badge-notification-count"
            className="absolute -top-1 -right-1 min-w-4 h-4 px-0.5 bg-primary text-white text-[10px] flex items-center justify-center rounded-full font-bold"
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          data-testid="panel-notifications"
          className="absolute right-0 top-11 w-[calc(100vw-40px)] max-w-[330px] max-h-[420px] overflow-y-auto cnd-scroll bg-card border border-border rounded-2xl shadow-[0_18px_50px_rgba(42,36,32,0.18)] z-50"
        >
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <span className="font-serif text-[15px] font-semibold">Notifications</span>
          </div>
          <NotificationPopupPreference />
          {notifications.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <UtensilsCrossed className="w-6 h-6 mx-auto mb-2 text-muted-foreground" />
              <p className="text-[13px] text-muted-foreground">
                Nothing yet — we'll let you know when something's cooking.
              </p>
            </div>
          ) : (
            <ul>
              {notifications.map((n) => {
                const Icon = ICONS[n.type] ?? Bell;
                return (
                  <li key={n.id}>
                    <button
                      data-testid={`notification-item-${n.id}`}
                      onClick={() => {
                        setOpen(false);
                        if (n.link) setLocation(resolveNotificationLink(n.link));
                      }}
                      className={`w-full text-left px-4 py-3 flex gap-3 border-b border-border/60 last:border-b-0 hover:bg-muted/60 ${n.unread ? "bg-primary/5" : ""}`}
                    >
                      <span className="w-8 h-8 shrink-0 rounded-full bg-muted grid place-items-center mt-0.5">
                        <Icon className="w-4 h-4 text-primary" strokeWidth={2.2} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[13px] font-semibold leading-tight">
                          {n.title}
                        </span>
                        <span className="block text-[12px] text-muted-foreground leading-snug mt-0.5">
                          {n.body}
                        </span>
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

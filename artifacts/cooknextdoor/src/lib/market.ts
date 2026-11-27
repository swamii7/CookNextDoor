import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import type { TestOrder } from "@workspace/api-client-react";

/** Signed-in Clerk user, used to scope cached market data per session. */
export function useMarketUser() {
  const { isLoaded, isSignedIn, userId } = useAuth();
  return { isLoaded, isSignedIn: !!isSignedIn, userId: userId ?? null, ready: isLoaded && !!isSignedIn };
}

/** Appends the user id to a generated query key so cached data never leaks between sessions. */
export function scopedKey<T extends readonly unknown[]>(key: T, userId: string | null) {
  return [...key, { user: userId ?? "anon" }] as unknown as T;
}

export const AUTH = { credentials: "include" as RequestCredentials };

export const STATUS_LABEL: Record<string, string> = {
  new: "Requested",
  accepted: "Accepted",
  cooking: "Preparing",
  ready: "Ready for pickup",
  completed: "Completed",
  cancelled: "Cancelled",
  declined: "Declined",
};

export const STATUS_FLOW = ["new", "accepted", "cooking", "ready", "completed"] as const;

export const STATUS_TONE: Record<string, string> = {
  new: "bg-primary/10 text-primary",
  accepted: "bg-cnd-pistachio text-cnd-olive",
  cooking: "bg-cnd-gold/25 text-cnd-ink",
  ready: "bg-cnd-olive text-cnd-cream",
  completed: "bg-secondary text-cnd-ink-soft",
  cancelled: "bg-destructive/10 text-destructive",
  declined: "bg-destructive/10 text-destructive",
};

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const IST = "Asia/Kolkata";

export function formatIST(iso: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", { timeZone: IST, ...opts }).format(d);
}

/** YYYY-MM-DD in India time. */
export function istDate(iso: string | Date) {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat("en-CA", { timeZone: IST, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export function inr(n: number | null | undefined) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(n ?? 0) ? 0 : 2 }).format(n ?? 0);
}

export function errorText(e: unknown, fallback = "Something went wrong. Please try again.") {
  if (e && typeof e === "object") {
    const data = (e as { data?: unknown }).data;
    if (data && typeof data === "object" && typeof (data as { error?: unknown }).error === "string") return (data as { error: string }).error;
    if (e instanceof Error && e.message) return e.message;
  }
  return fallback;
}

export function errorStatus(e: unknown): number | undefined {
  return e && typeof e === "object" ? (e as { status?: number }).status : undefined;
}

export function newRequestKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function isOpenOrder(o: Pick<TestOrder, "status">) {
  return !["completed", "cancelled", "declined"].includes(o.status);
}

/** sessionStorage-backed state so filters survive navigation to a dish and back. */
export function usePersistentState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = sessionStorage.getItem(key);
      if (!raw) return initial;
      const parsed = JSON.parse(raw);
      return (typeof initial === "object" && initial !== null && !Array.isArray(initial) ? { ...initial, ...parsed } : parsed) as T;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
  }, [key, value]);
  return [value, setValue] as const;
}

export function downloadCsv(filename: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => {
    const s = String(c);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

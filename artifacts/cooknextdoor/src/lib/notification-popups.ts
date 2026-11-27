export type PopupNotification = { id: number; title: string; body: string; link: string | null };

/** First visit establishes a baseline, not a burst of historical alerts. */
export function newPopupNotifications<T extends PopupNotification>(rows: T[], previous: number | null) {
  const latest = rows.reduce((n, row) => Math.max(n, row.id), previous ?? 0);
  return {
    latest,
    fresh: previous === null ? [] : rows.filter(row => row.id > previous).sort((a, b) => b.id - a.id),
  };
}

export function safePopupLink(link: string | null) {
  return !!link && link.startsWith("/") && !link.startsWith("//") && !link.includes("\\");
}

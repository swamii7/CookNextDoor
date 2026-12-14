// Notification links stored by the API may point at chef routes from when the
// Chef Portal lived in this app. Chef tools now live in the separate
// Cook Next Door Business app, so those links fall back to the home page.
const LEGACY: Record<string, string> = {
  "/kitchen/admin": "/admin",
  "/chef-portal/admin": "/admin",
};

export function resolveNotificationLink(link: string): string {
  const clean = link.replace(/\/+$/, "") || "/";
  if (LEGACY[clean]) return LEGACY[clean];
  if (clean === "/chef/orders" || /^\/(kitchen|chef-portal)(\/|$)/.test(clean)) return "/";
  return clean;
}

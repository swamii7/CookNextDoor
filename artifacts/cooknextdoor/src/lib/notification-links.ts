// Notification links stored by the API may use legacy chef routes from before
// the Chef Portal moved into this app. Resolve every link to an absolute path
// inside this single app (base-relative, as wouter expects).
const LEGACY: Record<string, string> = {
  "/kitchen": "/chef-portal",
  "/kitchen/orders": "/chef-portal/orders",
  "/kitchen/menu": "/chef-portal/menu",
  "/kitchen/earnings": "/chef-portal/earnings",
  "/kitchen/location": "/chef-portal/map",
  "/kitchen/admin": "/chef-portal/admin",
  "/chef/orders": "/chef-portal/orders",
};

export function resolveNotificationLink(link: string): string {
  const clean = link.replace(/\/+$/, "") || "/";
  return LEGACY[clean] ?? clean;
}

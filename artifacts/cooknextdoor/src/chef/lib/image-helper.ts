// Dish and chef images are served by the customer site at the domain root,
// so resolve them against "/" instead of this app's /chef-portal base.
// Uploaded photos ("/objects/...") are served by the root API storage route.
export function getImageUrl(path?: string | null) {
  if (!path) return "";
  if (/^https?:\/\//.test(path)) return path;
  if (path.startsWith("/objects/")) return `/api/storage${path}`;
  return "/" + path.replace(/^\//, "");
}

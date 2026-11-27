// Uploaded dish photos are stored as "/objects/..." and served by the root API.
export function getImageUrl(path?: string | null) {
  if (!path) return '';
  if (/^https?:\/\//.test(path)) return path;
  if (path.startsWith('/objects/')) return `/api/storage${path}`;
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;
}

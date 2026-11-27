export function resolveAssetUrl(path: string | null | undefined): string {
  if (!path) return '';
  if (/^(https?:|data:|file:|blob:)/i.test(path)) return path;

  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  return domain ? `https://${domain}${normalizedPath}` : normalizedPath;
}
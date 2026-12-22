/** Only allow known native destinations. Keep historical receipts separate from pickup orders. */
export function notificationRoute(link?: string | null): string {
  if (!link || !link.startsWith('/') || link.startsWith('//')) return '/notifications';
  const path = link.split(/[?#]/)[0].replace(/\/$/, '') || '/';
  const test = /^\/(?:test-)?orders\/([1-9]\d*)$/.exec(path);
  if (test) return `/order/${test[1]}`;
  const historical = /^\/order\/([1-9]\d*)$/.exec(path);
  if (historical) return `/historical-order/${historical[1]}`;
  if (/^\/(dish|chef)\/[1-9]\d*$/.test(path)) return path;
  // Chef tools moved to the separate Cook Next Door Business app; old kitchen links stay in the list.
  const aliases: Record<string, string> = { '/test-orders': '/orders', '/checkout': '/cart' };
  if (aliases[path]) return aliases[path];
  return ['/', '/account', '/orders', '/community', '/favorites', '/support', '/notifications', '/cart'].includes(path) ? path : '/notifications';
}

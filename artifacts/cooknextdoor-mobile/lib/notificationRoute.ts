/** Only allow known native destinations. Legacy paid orders are not test orders. */
export function notificationRoute(link?: string | null): string {
  if (!link || !link.startsWith('/') || link.startsWith('//')) return '/notifications';
  const path = link.split(/[?#]/)[0].replace(/\/$/, '') || '/';
  const test = /^\/test-orders\/([1-9]\d*)$/.exec(path);
  if (test) return `/order/${test[1]}`;
  const historical = /^\/order\/([1-9]\d*)$/.exec(path);
  if (historical) return `/historical-order/${historical[1]}`;
  if (/^\/(dish|chef)\/[1-9]\d*$/.test(path)) return path;
  const aliases: Record<string, string> = {
    '/kitchen': '/chef-portal', '/chef/orders': '/chef-portal/orders',
    '/kitchen/orders': '/chef-portal/orders', '/test-orders': '/orders',
    '/kitchen/menu': '/chef-portal/menu', '/kitchen/earnings': '/chef-portal/cashout',
    '/kitchen/location': '/chef-portal/kitchen', '/chef-portal/earnings': '/chef-portal/cashout',
    '/chef-portal/map': '/chef-portal/kitchen', '/chef-portal/settings': '/chef-portal/kitchen',
    '/chef-portal/apply': '/chef-portal', '/checkout': '/cart',
  };
  if (aliases[path]) return aliases[path];
  return ['/', '/account', '/orders', '/community', '/favorites', '/support', '/notifications', '/cart', '/chef-portal', '/chef-portal/orders', '/chef-portal/menu', '/chef-portal/cashout', '/chef-portal/kitchen', '/chef-portal/schedule', '/chef-portal/feedback'].includes(path) ? path : '/notifications';
}

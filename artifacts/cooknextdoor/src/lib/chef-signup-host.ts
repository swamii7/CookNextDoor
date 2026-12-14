/**
 * Hostnames that should show ONLY the chef pre-registration page (at every path).
 * Set VITE_CHEF_SIGNUP_HOSTS to a comma-separated list, e.g. "chefs.example.com,www.chefs.example.com".
 * Empty by default, so the normal customer app is unaffected.
 */
export function isChefSignupHost(hostname: string = window.location.hostname): boolean {
  const raw = (import.meta.env.VITE_CHEF_SIGNUP_HOSTS as string | undefined) ?? "";
  const hosts = raw.split(",").map(h => h.trim().toLowerCase()).filter(Boolean);
  return hosts.includes(hostname.toLowerCase());
}

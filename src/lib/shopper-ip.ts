/** The shopper's real IP. On the VPS, nginx sets X-Real-IP to the connecting address (restored from
 * Cloudflare's header for proxied traffic), which a visitor can't spoof; Netlify's own header and the
 * first X-Forwarded-For hop are fallbacks. SERVER uses it only to rate-limit per shopper (orders,
 * sign-ups, Pay now), and only trusts it alongside this deployment's storefront key. */
export function shopperIp(req: Request): string | null {
  const real = req.headers.get("x-real-ip");
  if (real) return real.trim();
  const nf = req.headers.get("x-nf-client-connection-ip");
  if (nf) return nf.trim();
  const fwd = req.headers.get("x-forwarded-for");
  return fwd ? fwd.split(",")[0].trim() : null;
}

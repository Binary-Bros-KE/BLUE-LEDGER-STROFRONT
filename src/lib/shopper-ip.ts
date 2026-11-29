/** The shopper's real IP — Netlify's own header first (can't be spoofed through Netlify), then the
 * first X-Forwarded-For hop. SERVER uses it only to rate-limit per shopper (orders, sign-ups, Pay now),
 * and only trusts it alongside this deployment's storefront key. */
export function shopperIp(req: Request): string | null {
  const nf = req.headers.get("x-nf-client-connection-ip");
  if (nf) return nf.trim();
  const fwd = req.headers.get("x-forwarded-for");
  return fwd ? fwd.split(",")[0].trim() : null;
}

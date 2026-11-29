import type { MetadataRoute } from "next";
import { getStore } from "@/lib/shop-api";
import { siteOrigin } from "@/lib/site-url";

// Per shop (one deployment serves every tenant) — never cached across hosts.
export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const store = await getStore().catch(() => null);
  if (!store) {
    // No live shop at this address — nothing to index.
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  const origin = await siteOrigin(store);
  // Product pages and their photos (served from the image host, which has its own robots.txt
  // allowing search crawlers) are open to Google's web and image crawlers by name.
  // A shopper's order page (/order/<token>) is private — kept out as well as noindex.
  const disallow = ["/checkout", "/api/", "/order/"];
  return {
    rules: [
      { userAgent: "Googlebot", allow: ["/", "/product/"], disallow },
      { userAgent: "Googlebot-Image", allow: "/" },
      { userAgent: "*", allow: "/", disallow },
    ],
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}

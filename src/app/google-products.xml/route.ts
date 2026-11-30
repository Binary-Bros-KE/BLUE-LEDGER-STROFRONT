import { getCatalog, getStore } from "@/lib/shop-api";
import { isProductMerchantReady, lowestPriceCents, productDescription, realImageUrls } from "@/lib/merchant-ready";
import { productPath } from "@/lib/product-url";
import { siteOrigin } from "@/lib/site-url";
import type { CatalogItem } from "@/lib/types";

// Per shop (one deployment serves every tenant) — never cached across hosts.
export const dynamic = "force-dynamic";

const PAGE_SIZE = 60; // SERVER /shop/catalog's max
const MAX_PRODUCTS = 5000; // same bound as the sitemap

/** XML 1.0 text: escaped, with characters XML can't carry (control chars) dropped. */
function xml(value: string): string {
  return value
    .replace(/[^\u0009\u000A\u000D -퟿-�]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const money = (cents: number, currency: string) => `${(cents / 100).toFixed(2)} ${currency}`;

/** Same rule as the product page's schema.org availability: only stock on hand is in stock. */
function availability(stock: CatalogItem["stock"]): string {
  return stock === "in_stock" || stock === "low" ? "in_stock" : "out_of_stock";
}

function item(p: CatalogItem, origin: string, currency: string): string {
  const images = realImageUrls(p);
  const priceCents = lowestPriceCents(p);
  // A real saving shows as price + sale_price, the same strike-through the page shows.
  const onSale = !p.variantSummary && p.compareAtPriceCents != null && p.compareAtPriceCents > priceCents;
  const brand = p.brand?.trim();
  const tags = [
    `<g:id>${xml(p.id)}</g:id>`,
    `<title>${xml(p.name.slice(0, 150))}</title>`,
    `<description>${xml(productDescription(p).slice(0, 5000))}</description>`,
    `<link>${xml(origin + productPath(p))}</link>`,
    `<g:image_link>${xml(images[0]!)}</g:image_link>`,
    ...images.slice(1, 11).map((url) => `<g:additional_image_link>${xml(url)}</g:additional_image_link>`),
    `<g:availability>${availability(p.stock)}</g:availability>`,
    `<g:price>${money(onSale ? p.compareAtPriceCents! : priceCents, currency)}</g:price>`,
    ...(onSale ? [`<g:sale_price>${money(priceCents, currency)}</g:sale_price>`] : []),
    `<g:condition>new</g:condition>`,
    // Only a brand the shop set (never the store's own name); without a brand or GTIN Google needs
    // identifier_exists=no rather than flagging the item as missing identifiers.
    ...(brand ? [`<g:brand>${xml(brand)}</g:brand>`] : [`<g:identifier_exists>no</g:identifier_exists>`]),
    ...(p.categoryName ? [`<g:product_type>${xml(p.categoryName)}</g:product_type>`] : []),
  ];
  return `<item>\n${tags.map((t) => `  ${t}`).join("\n")}\n</item>`;
}

/**
 * GET /google-products.xml — this shop's Google Merchant Center product feed (RSS 2.0 + the g:
 * namespace), for Merchant Center's scheduled fetch ("Add products from a file" → link). Built live
 * from the catalogue on every fetch, so prices (website prices), stock and photos follow the shop
 * with no manual step. Only merchant-ready products are listed (lib/merchant-ready.ts — the same
 * set as the sitemap and the product pages' structured data): a product joins on the next fetch once
 * it has a photo, a price and a description.
 */
export async function GET() {
  const store = await getStore().catch(() => null);
  if (!store) return new Response("Store not found", { status: 404 });
  const origin = await siteOrigin(store);
  const currency = store.currency || "KES";

  const items: string[] = [];
  for (let page = 1; (page - 1) * PAGE_SIZE < MAX_PRODUCTS; page++) {
    const batch = await getCatalog({ page, pageSize: PAGE_SIZE });
    for (const p of batch.products) {
      if (isProductMerchantReady(p)) items.push(item(p, origin, currency));
    }
    if (batch.products.length === 0 || page * PAGE_SIZE >= batch.total) break;
  }

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>${xml(store.name)}</title>
<link>${xml(origin)}</link>
<description>${xml(`${store.name} products`)}</description>
${items.join("\n")}
</channel>
</rss>
`;
  return new Response(body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=900",
      "Netlify-Vary": "query",
    },
  });
}

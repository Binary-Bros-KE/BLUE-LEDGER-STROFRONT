import QRCode from "qrcode";
import { money } from "@/lib/money";
import type { ColorOverrides } from "@/lib/palette";
import type { StockBadge } from "@/lib/types";
import type { StorefrontTemplate } from "@/templates/types";

/**
 * Social posters (src/app/poster/route.tsx): a product — or up to 4 — drawn in the store's own look
 * as a PNG for WhatsApp Status, Instagram and Facebook. Header (logo + name), then the product card
 * as the website shows it (components/product/ProductCard.tsx: hatch photo block, category, name,
 * price, stock line, ADD TO CART + WhatsApp square), then a footer with the WhatsApp number big and
 * green + a QR to the product. Rendered by next/og (Satori): flexbox-only layout, every multi-child
 * element needs display:flex, and images must be PNG/JPEG — so photos go through toPngDataUri() first.
 * No star rating: the site has no real reviews (lib/adapter.ts), so neither do the posters.
 */

export const POSTER_SIZES = {
  square: { width: 1080, height: 1080 },
  portrait: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
} as const;
export type PosterSize = keyof typeof POSTER_SIZES;

export type PosterProduct = {
  name: string;
  /** the card's small uppercase line — the product's category */
  category: string;
  priceCents: number;
  compareAtPriceCents: number | null;
  /** variants with different prices → "From" above the price, like the website card */
  fromPrice: boolean;
  stock: StockBadge;
  /** PNG/JPEG data URI, or null (no photo / couldn't convert). */
  image: string | null;
};

export type PosterBrand = {
  storeName: string;
  logo: string | null;
  primary: string;
  secondary: string;
  accent: string;
  /** e.g. "trylistsolutions.co.ke" */
  host: string;
  /** The order number for the footer — WhatsApp (shown with its icon, in green) or a plain phone line.
   * null when the store has neither. */
  contact: { number: string; whatsapp: boolean } | null;
  currency: string;
  /** the template's label font (JetBrains Mono on Classic); undefined = the main font */
  monoFamily: string | undefined;
};

// Template-owned neutrals from globals.css (Classic) — the card looks the same in every store's colours.
const LINE = "#e3dfd6";
const HATCH = "#f3f1ec";
const PAGE = "#efeae0";
const IN_STOCK = "#17945e";
const WHATSAPP = "#25D366";

const STOCK: Record<StockBadge, { label: string; color: string }> = {
  in_stock: { label: "IN STOCK", color: IN_STOCK },
  low: { label: "LOW STOCK", color: "#8a6206" },
  out_of_stock: { label: "OUT OF STOCK", color: "#d8402f" },
  made_to_order: { label: "MADE TO ORDER", color: "#5f6382" },
};

export function posterColors(template: StorefrontTemplate, overrides: ColorOverrides) {
  return {
    primary: overrides.primary ?? template.colorDefaults.primary,
    secondary: overrides.secondary ?? template.colorDefaults.secondary,
    accent: overrides.accent ?? template.colorDefaults.accent,
  };
}

/** Fetches a photo as a data URI the renderer can read. Anything that isn't PNG/JPEG (product photos
 * are stored as WebP) is converted to PNG here with sharp, at most `width` wide; anything that fails
 * just leaves the poster without it. `_origin` is unused since the move off Netlify's Image CDN. */
export async function toPngDataUri(url: string | null | undefined, _origin: string, width: number): Promise<string | null> {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const type = (res.headers.get("content-type") ?? "").split(";")[0]!.trim();
    const bytes = Buffer.from(await res.arrayBuffer());
    if (/^image\/(png|jpe?g)$/i.test(type)) return `data:${type};base64,${bytes.toString("base64")}`;
    const { default: sharp } = await import("sharp");
    const png = await sharp(bytes).resize({ width, withoutEnlargement: true }).png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

type PosterFont = { name: string; data: ArrayBuffer; weight: 500 | 700 | 800 | 900; style: "normal" };
const FONT_FAMILY: Record<string, { sans: string; mono?: string }> = {
  classic: { sans: "Archivo", mono: "JetBrains Mono" },
  adia: { sans: "Inter" },
};
const fontCache = new Map<string, Promise<PosterFont[]>>();

function loadFamily(family: string, weights: ReadonlyArray<PosterFont["weight"]>): Promise<PosterFont[]> {
  let pending = fontCache.get(family);
  if (!pending) {
    pending = Promise.all(
      weights.map(async (weight) => {
        const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:wght@${weight}`)).text();
        const src = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
        if (!src) throw new Error("no ttf");
        return { name: family, data: await (await fetch(src)).arrayBuffer(), weight, style: "normal" as const };
      }),
    ).catch(() => []);
    fontCache.set(family, pending);
  }
  return pending;
}

/** The template's own typefaces (Google Fonts TTF), cached per process. Empty = next/og's default. */
export async function posterFonts(templateId: string) {
  const { sans, mono } = FONT_FAMILY[templateId] ?? FONT_FAMILY.classic!;
  const [sansFonts, monoFonts] = await Promise.all([
    loadFamily(sans, [500, 800, 900]),
    mono ? loadFamily(mono, [500, 700]) : Promise.resolve([]),
  ]);
  return {
    family: sansFonts.length ? sans : undefined,
    monoFamily: monoFonts.length ? mono : undefined,
    fonts: [...sansFonts, ...monoFonts],
  };
}

export async function qrDataUri(url: string, color: string): Promise<string> {
  const svg = await QRCode.toString(url, { type: "svg", margin: 0, color: { dark: color, light: "#ffffff" } });
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

function WhatsAppMark({ size, color }: { size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.96L2 22l5.2-1.5A9.9 9.9 0 1 0 12.04 2Zm0 18.1a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.09.89.9-3-.2-.31a8.2 8.2 0 1 1 6.87 3.75Zm4.5-6.14c-.25-.12-1.46-.72-1.69-.8-.23-.08-.39-.12-.55.12-.17.25-.64.8-.78.97-.14.16-.29.18-.53.06a6.73 6.73 0 0 1-3.37-2.94c-.25-.44.25-.41.72-1.36.08-.16.04-.3-.02-.43-.06-.12-.55-1.33-.76-1.82-.2-.48-.4-.41-.55-.42h-.47a.9.9 0 0 0-.65.3 2.74 2.74 0 0 0-.86 2.04 4.77 4.77 0 0 0 1 2.53 10.9 10.9 0 0 0 4.18 3.69c1.55.67 2.16.73 2.94.61.47-.07 1.46-.6 1.66-1.18.2-.58.2-1.08.14-1.18-.06-.1-.22-.16-.47-.28Z" />
    </svg>
  );
}

function HeartMark({ size, color }: { size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 1 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

function Header({ brand, scale }: { brand: PosterBrand; scale: number }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        padding: `${36 * scale}px 56px`,
        background: brand.secondary,
        color: "#ffffff",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        {brand.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={brand.logo} alt="" style={{ height: 64 * scale, maxWidth: 240, objectFit: "contain" }} />
        ) : null}
        <div style={{ display: "flex", fontSize: 36 * scale, fontWeight: 800, letterSpacing: 1 }}>{brand.storeName.toUpperCase()}</div>
      </div>
    </div>
  );
}

/** "Order now", then the WhatsApp number as the loudest thing in the footer, then the web address. */
function Footer({ brand, qr, cta, scale }: { brand: PosterBrand; qr: string; cta: string; scale: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 32, padding: `${28 * scale}px 56px`, background: brand.secondary, color: "#ffffff" }}>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 6 * scale }}>
        <div style={{ display: "flex", fontSize: 32 * scale, fontWeight: 800, color: brand.accent }}>{cta}</div>
        {brand.contact ? (
          <div style={{ display: "flex", alignItems: "center", gap: 16 * scale, color: brand.contact.whatsapp ? WHATSAPP : "#ffffff" }}>
            {brand.contact.whatsapp ? <WhatsAppMark size={58 * scale} color={WHATSAPP} /> : null}
            <div style={{ display: "flex", fontSize: 60 * scale, fontWeight: 900, letterSpacing: 1 }}>
              {brand.contact.whatsapp ? brand.contact.number : `Call ${brand.contact.number}`}
            </div>
          </div>
        ) : null}
        <div style={{ display: "flex", fontSize: 24 * scale, fontWeight: 500, opacity: 0.8 }}>{brand.host}</div>
      </div>
      <div style={{ display: "flex", background: "#ffffff", padding: 12, borderRadius: 12 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} alt="" width={150 * scale} height={150 * scale} />
      </div>
    </div>
  );
}

/** The website's product card (ProductCard.tsx) at poster scale `u` (1 = the desktop card × 3). */
function WebCard({ product, brand, u, actions, category }: { product: PosterProduct; brand: PosterBrand; u: number; actions: boolean; category: boolean }) {
  const soldOut = product.stock === "out_of_stock";
  const onSale = product.compareAtPriceCents !== null && product.compareAtPriceCents > product.priceCents;
  const stock = STOCK[product.stock];
  const mono = brand.monoFamily ? { fontFamily: brand.monoFamily } : {};
  const stripe = Math.round(18 * u);
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0, background: "#ffffff", border: `${Math.max(2, Math.round(3 * u))}px solid ${LINE}` }}>
      {/* photo on the hatch block, favourite square top-right */}
      <div style={{ display: "flex", flex: 1, minHeight: 0, padding: 40 * u, position: "relative" }}>
        <div
          style={{
            display: "flex",
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            padding: 24 * u,
            backgroundColor: "#ffffff",
            backgroundImage: `repeating-linear-gradient(135deg, ${HATCH} 0px, ${HATCH} ${stripe}px, #ffffff ${stripe}px, #ffffff ${stripe * 2}px)`,
          }}
        >
          {product.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.image} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
          ) : (
            <div style={{ display: "flex", fontSize: 220 * u, fontWeight: 800, color: brand.secondary, opacity: 0.12 }}>{brand.storeName.slice(0, 1)}</div>
          )}
        </div>
        {onSale ? (
          <div
            style={{
              display: "flex",
              position: "absolute",
              top: 40 * u,
              left: 40 * u,
              background: brand.primary,
              color: "#ffffff",
              fontSize: 26 * u,
              fontWeight: 700,
              padding: `${8 * u}px ${18 * u}px`,
              letterSpacing: 3 * u,
              ...mono,
            }}
          >
            SALE
          </div>
        ) : null}
        <div
          style={{
            display: "flex",
            position: "absolute",
            top: 40 * u,
            right: 40 * u,
            width: 84 * u,
            height: 84 * u,
            alignItems: "center",
            justifyContent: "center",
            background: "#ffffff",
            border: `${Math.max(2, Math.round(3 * u))}px solid ${LINE}`,
          }}
        >
          <HeartMark size={40 * u} color="#d8402f" />
        </div>
      </div>

      {/* body */}
      <div style={{ display: "flex", flexDirection: "column", gap: 20 * u, padding: `0 ${44 * u}px ${44 * u}px` }}>
        {category ? (
          <div style={{ display: "flex", fontSize: 28 * u, fontWeight: 500, letterSpacing: 5 * u, color: "#5f6382", ...mono }}>{product.category}</div>
        ) : null}
        <div
          style={{
            display: "block",
            fontSize: (product.name.length > 48 ? 46 : 54) * u,
            fontWeight: 800,
            lineHeight: 1.15,
            lineClamp: 2,
            color: soldOut ? "#8a8fb5" : brand.secondary,
          }}
        >
          {product.name.toUpperCase()}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 4 * u }}>
          {product.fromPrice ? (
            <div style={{ display: "flex", fontSize: 24 * u, letterSpacing: 4 * u, color: "#5f6382", ...mono }}>FROM</div>
          ) : null}
          <div style={{ display: "flex", alignItems: "baseline", gap: 20 * u }}>
            <div style={{ display: "flex", fontSize: 84 * u, fontWeight: 900, lineHeight: 1, color: soldOut ? "#8a8fb5" : brand.secondary }}>
              {money(product.priceCents, brand.currency)}
            </div>
            {onSale ? (
              <div style={{ display: "flex", fontSize: 34 * u, color: "#5f6382", textDecoration: "line-through", ...mono }}>
                {money(product.compareAtPriceCents!, brand.currency)}
              </div>
            ) : null}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 * u, fontSize: 30 * u, fontWeight: 700, letterSpacing: 5 * u, color: stock.color, ...mono }}>
          <div style={{ display: "flex", width: 18 * u, height: 18 * u, background: stock.color }} />
          {stock.label}
        </div>
        {actions ? (
          <div style={{ display: "flex", gap: 20 * u, height: 112 * u, marginTop: 4 * u }}>
            <div
              style={{
                display: "flex",
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
                background: soldOut ? "#ffffff" : brand.secondary,
                border: soldOut ? `${Math.round(4 * u)}px solid #8a8fb5` : "none",
                color: soldOut ? "#8a8fb5" : "#ffffff",
                fontSize: 34 * u,
                fontWeight: 700,
                letterSpacing: 6 * u,
                ...mono,
              }}
            >
              {soldOut ? "NOTIFY ME" : product.fromPrice ? "CHOOSE OPTIONS" : "ADD TO CART"}
            </div>
            <div style={{ display: "flex", width: 140 * u, alignItems: "center", justifyContent: "center", background: WHATSAPP }}>
              <WhatsAppMark size={64 * u} color="#ffffff" />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** One product: header, the website card, footer. */
export function SingleProductPoster({ product, brand, qr, size }: { product: PosterProduct; brand: PosterBrand; qr: string; size: PosterSize }) {
  const tall = size === "story";
  const square = size === "square";
  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: PAGE, color: brand.secondary }}>
      <Header brand={brand} scale={tall ? 1.25 : square ? 0.85 : 1} />
      <div style={{ display: "flex", flex: 1, minHeight: 0, padding: square ? "28px 120px" : tall ? "64px 56px" : "40px 64px" }}>
        <WebCard product={product} brand={brand} u={square ? 0.62 : tall ? 1 : 0.8} actions category />
      </div>
      <Footer brand={brand} qr={qr} cta="Order now" scale={tall ? 1.2 : square ? 0.85 : 1} />
    </div>
  );
}

/** Up to 4 products under a title — "New arrivals", a category, a deal — each as its website card. */
export function CollectionPoster({
  products,
  brand,
  qr,
  size,
  title,
}: {
  products: PosterProduct[];
  brand: PosterBrand;
  qr: string;
  size: PosterSize;
  title: string;
}) {
  const tall = size === "story";
  const square = size === "square";
  const twoRows = products.length > 2;
  const oneColumn = products.length === 1;
  // Square 2×2 is tight: drop the category line and the button row there; everything else keeps them.
  const roomy = tall || !twoRows;
  const u = tall ? (twoRows ? 0.5 : 0.62) : twoRows ? (square ? 0.36 : 0.42) : 0.5;
  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: PAGE, color: brand.secondary }}>
      <Header brand={brand} scale={tall ? 1.25 : square ? 0.85 : 1} />
      <div style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0, padding: tall ? "48px 48px 40px" : "24px 48px", gap: tall ? 32 : 18 }}>
        <div style={{ display: "flex", fontSize: tall ? 72 : square ? 46 : 56, fontWeight: 800, lineHeight: 1.05 }}>{title}</div>
        <div style={{ display: "flex", flexWrap: "wrap", flex: 1, minHeight: 0, gap: 20 }}>
          {products.map((p, i) => (
            <div key={i} style={{ display: "flex", width: oneColumn ? "100%" : "48.9%", height: twoRows ? "48.5%" : "100%" }}>
              <WebCard product={p} brand={brand} u={u} actions={roomy} category={roomy} />
            </div>
          ))}
        </div>
      </div>
      <Footer brand={brand} qr={qr} cta="Shop now" scale={tall ? 1.2 : square ? 0.85 : 1} />
    </div>
  );
}

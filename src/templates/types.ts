// The contract every storefront template implements.
//
// Route files (src/app/**) are template-agnostic: they resolve the tenant, fetch data, and hand it
// to whichever template the store uses (web_stores.templateId → getTemplate()). A template is just
// a set of components that accept exactly these props — so a new template can never need route or
// API changes, and data fetching lives in one place for all of them.

import type { ComponentType, ReactNode } from "react";
import type { StoreShell } from "@/components/StoreChrome";
import type { HomeProductSection } from "@/components/home/HomeSections";
import type { CatalogSort, ListingFilters } from "@/lib/listing-filters";
import type { BrandColors } from "@/lib/palette";
import type { Category, Product } from "@/lib/products";
import type { TrylistTheme } from "@/lib/theme";
import type { DeliveryOption, StorePayments } from "@/lib/types";

export type { StoreShell, HomeProductSection };

export type ChromeProps = StoreShell & { children: ReactNode };

export type HomeProps = {
  /** default product grid — only populated when no curated sections are configured */
  products: Product[];
  categories: Category[];
  /** the store's CONTENT config (client-edited from the POS) — hero copy/images, story rows, … */
  theme: TrylistTheme;
  /** curated category rows (themeJson.productSections), already resolved + fetched */
  sections: HomeProductSection[];
  /** the template's own product rows (StorefrontTemplate.homeRows), fetched by the route, by key */
  rows?: Record<string, Product[]>;
  storeName?: string;
};

/** A product row a template's home page asks the route to fetch. */
export type HomeRowRequest = { key: string; categoryId?: string | undefined; sort?: CatalogSort | undefined; pageSize: number };

export type ListingProps = {
  heading: string;
  trail: { label: string; href?: string }[];
  products: Product[];
  total: number;
  page: number;
  totalPages: number;
  basePath: string;
  categories: Category[];
  activeCategorySlug?: string;
  /** background image behind the page-header band (category image, else theme default) */
  heroImage?: string;
  /** active sort + price filter (already applied to `products`/`total`); basePath carries them too,
   * so pagination keeps them — build new filter links with lib/listing-filters listingHref() */
  filters?: ListingFilters;
  /** price bounds of the unfiltered set, for a price slider (null = no products / unknown) */
  priceRange?: { minCents: number; maxCents: number } | null;
  /** brands present in the listing (for a brand filter), most products first */
  brandFacets?: { name: string; count: number }[];
};

export type ProductDetailProps = {
  product: Product;
  related: Product[];
  categoryName: string | null;
  headerImage?: string;
  /** for store-branded copy ("Why buy from …") */
  storeName?: string;
};

/** `payments`: what this store offers at checkout — Pay now with M-Pesa and/or Pay later. */
export type CheckoutProps = { methods: DeliveryOption[]; payments: StorePayments };

/** The category landing page (/categories): every category with its image + count, and a short
 * "popular in" product row per category (fetched by the route). */
export type CategoriesProps = {
  categories: Category[];
  /** category id → image URL (the shop's picks, themeJson.categoryImages) */
  categoryImages: Record<string, string>;
  rows: { category: Category; products: Product[] }[];
  /** background behind the page-header band (theme default header image) */
  heroImage?: string | undefined;
  storeName: string;
};

export type StorefrontTemplate = {
  id: string;
  /** shown in the admin dashboard picker (mirrored there — see SERVER lib/storefront-templates.ts) */
  name: string;
  /** the template's own brand colours, used for any role the admin hasn't overridden */
  colorDefaults: BrandColors;
  /**
   * true = globals.css carries this template's exact, hand-tuned --brand-* values, so only
   * admin-overridden roles are emitted (an untouched store stays pixel-identical). false = every
   * token is derived from colorDefaults + overrides. Only the default template can be pinned —
   * the :root fallbacks are its values.
   */
  pinnedColors: boolean;
  /** extra classes for <html> (next/font variables, …) */
  htmlClassName: string;
  /** Sample CONTENT merged over the empty theme in preview mode only (no live store — local dev),
   * so the template's content-driven sections (deal badge, brand strip…) are visible. */
  previewContent?: Partial<TrylistTheme>;
  Chrome: ComponentType<ChromeProps>;
  Home: ComponentType<HomeProps>;
  /** Product rows this template's home page shows (the route fetches them into HomeProps.rows). */
  homeRows?: (theme: TrylistTheme) => HomeRowRequest[];
  Listing: ComponentType<ListingProps>;
  ProductDetail: ComponentType<ProductDetailProps>;
  Checkout: ComponentType<CheckoutProps>;
  /** optional — a template without one sends /categories to /products */
  Categories?: ComponentType<CategoriesProps>;
  NotFound: ComponentType;
};

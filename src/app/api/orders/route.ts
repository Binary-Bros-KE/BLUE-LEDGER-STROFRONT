import { NextResponse } from "next/server";
import { shopperIp } from "@/lib/shopper-ip";
import { placeOrder, ShopApiError } from "@/lib/shop-api";
import type { OrderRequest } from "@/lib/types";

// Same-origin order endpoint for the checkout page. Runs server-side so the SERVER call carries this
// deployment's storefront key and the tenant resolves from the request's own Host — the browser
// never sees either. SERVER re-validates and re-prices everything; this just relays.
export const dynamic = "force-dynamic";


export async function POST(req: Request) {
  let body: OrderRequest;
  try {
    body = (await req.json()) as OrderRequest;
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  try {
    return NextResponse.json(await placeOrder(body, shopperIp(req)), { status: 201 });
  } catch (err) {
    if (err instanceof ShopApiError) {
      // SERVER's messages are written for shoppers ("choose a delivery option", "too many orders…").
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "We couldn't reach the shop just now. Please try again." }, { status: 503 });
  }
}

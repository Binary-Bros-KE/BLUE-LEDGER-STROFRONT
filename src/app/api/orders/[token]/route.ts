import { NextResponse } from "next/server";
import { getOrderByToken, ShopApiError } from "@/lib/shop-api";

// The shopper's own order (the /order/<token> page polls this while an M-Pesa prompt is on their
// phone). Relayed server-side like /api/orders: the storefront key and the Host-resolved tenant never
// reach the browser.
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  try {
    return NextResponse.json(await getOrderByToken(token), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof ShopApiError) {
      return NextResponse.json({ error: err.status === 400 ? "Order not found" : err.message }, { status: err.status === 400 ? 404 : err.status });
    }
    return NextResponse.json({ error: "We couldn't reach the shop just now." }, { status: 503 });
  }
}

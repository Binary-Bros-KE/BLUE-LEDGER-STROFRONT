import { NextResponse } from "next/server";
import { payOrderWithCard, ShopApiError } from "@/lib/shop-api";
import { shopperIp } from "@/lib/shopper-ip";

// Pay by card / Airtel Money: SERVER opens the shop's Pesapal checkout for the order's balance and
// returns its page; the browser goes there and Pesapal brings the shopper back to /order/<token>.
export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  try {
    return NextResponse.json(await payOrderWithCard(token, shopperIp(req)));
  } catch (err) {
    if (err instanceof ShopApiError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: "We couldn't open the card payment page just now. Please try again." }, { status: 503 });
  }
}

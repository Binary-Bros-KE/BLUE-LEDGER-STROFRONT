import { NextResponse } from "next/server";
import { payOrderWithMpesa, ShopApiError } from "@/lib/shop-api";
import { shopperIp } from "@/lib/shopper-ip";

// Pay now: SERVER sends the M-Pesa prompt for the order's whole balance (the amount is never taken
// from the browser). Its messages are written for shoppers.
export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let phone = "";
  try {
    phone = String(((await req.json()) as { phone?: unknown }).phone ?? "");
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  try {
    return NextResponse.json(await payOrderWithMpesa(token, phone, shopperIp(req)));
  } catch (err) {
    if (err instanceof ShopApiError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: "We couldn't reach M-Pesa just now. Please try again." }, { status: 503 });
  }
}

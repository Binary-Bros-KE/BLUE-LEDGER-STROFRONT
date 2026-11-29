import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrderStatusView } from "@/components/pages/OrderStatusView";
import { getOrderByToken, ShopApiError } from "@/lib/shop-api";
import { loadShell } from "@/lib/store";
import { getTemplate } from "@/templates/registry";

export const dynamic = "force-dynamic";

// A shopper's private order link — never indexed or followed.
export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false } };

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ prompt?: string; reason?: string; paid?: string }>;
}) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  const { shell } = await loadShell();
  const T = getTemplate(shell.templateId);

  const order = await getOrderByToken(token).catch((err: unknown) => {
    if (err instanceof ShopApiError && (err.status === 404 || err.status === 400)) notFound();
    throw err;
  });

  const promptFailed = query.prompt === "failed";
  return (
    <T.Chrome {...shell}>
      <OrderStatusView
        token={token}
        initial={order}
        // back from the shop's Pesapal checkout (?paid=pesapal) — watch for the result the same way
        promptSent={query.prompt === "sent" || query.paid === "pesapal"}
        promptError={promptFailed ? (query.reason?.slice(0, 200) || "We couldn't send the M-Pesa prompt. Please try again.") : null}
      />
    </T.Chrome>
  );
}

import type { Metadata } from "next";
import { getDeliveryMethods, getStore } from "@/lib/shop-api";
import { loadShell } from "@/lib/store";
import { getTemplate } from "@/templates/registry";
import { PAY_LATER_ONLY, type DeliveryOption, type StorePayments } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Checkout", robots: { index: false, follow: false } };

export default async function CheckoutPage() {
  const { shell, preview } = await loadShell();
  const T = getTemplate(shell.templateId);

  let methods: DeliveryOption[] = [];
  let payments: StorePayments = PAY_LATER_ONLY;
  if (!preview) {
    const [m, store] = await Promise.all([getDeliveryMethods().catch(() => []), getStore().catch(() => null)]);
    methods = m;
    payments = store?.payments ?? PAY_LATER_ONLY;
  }

  return (
    <T.Chrome {...shell}>
      <T.Checkout methods={methods} payments={payments} />
    </T.Chrome>
  );
}

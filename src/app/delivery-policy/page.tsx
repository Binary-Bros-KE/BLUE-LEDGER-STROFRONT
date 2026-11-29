import { InfoPage, InfoSection } from "@/components/pages/InfoPage";
import { money } from "@/lib/money";
import { loadPolicyPage, PolicyContact, policyMetadata } from "@/lib/policies";
import { getDeliveryMethods } from "@/lib/shop-api";
import { getTemplate } from "@/templates/registry";

export const dynamic = "force-dynamic";

export function generateMetadata() {
  return policyMetadata("/delivery-policy", "Delivery policy", (name) => `Delivery areas, costs and pickup at ${name}.`);
}

export default async function DeliveryPolicyPage() {
  const { shell, policies: p, email, whatsapp } = await loadPolicyPage();
  const T = getTemplate(shell.templateId);
  const area = p.freeDeliveryArea;
  // The shop's real delivery options (the ones checkout offers), cheapest first — Merchant Center
  // wants the policy to state actual costs, and they must match what checkout charges.
  const rates = (await getDeliveryMethods().catch(() => [])).slice().sort((a, b) => a.priceCents - b.priceCents);

  return (
    <T.Chrome {...shell}>
      <InfoPage title="Delivery policy" intro={`How orders from ${shell.storeName} reach you.`}>
        <InfoSection heading="Confirming your order">
          <p>
            After you place an order on this website we contact you by phone or WhatsApp to confirm it, the delivery
            details and payment. Your order is dispatched once it is confirmed.
          </p>
        </InfoSection>

        <InfoSection heading="Delivery areas and costs">
          {area ? <p>Delivery within {area} is free.</p> : null}
          {p.delivery === "courier_cost_agreed" ? (
            <p>
              We deliver {area ? "elsewhere in Kenya" : "across Kenya"} by courier or rider. The delivery cost and expected
              delivery time depend on your location and are agreed with you when we confirm your order, before anything is
              dispatched.
            </p>
          ) : p.delivery === "local_only" ? (
            <p>
              We only deliver {area ? `within ${area}` : "locally"}. Customers elsewhere can collect their order from our shop
              or arrange their own courier.
            </p>
          ) : rates.length ? (
            <p>
              Delivery {area ? `outside ${area} ` : ""}is charged by area at the rates below — the same rates you pick from
              at checkout. Delivery times are shown beside each area.
            </p>
          ) : (
            <p>Delivery outside {area ?? "our local area"} is charged at a fixed rate, which we confirm with your order.</p>
          )}
        </InfoSection>

        {rates.length ? (
          <InfoSection heading="Delivery rates">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-[14px]">
                <thead>
                  <tr className="border-b border-line text-navy">
                    <th className="py-2 pr-4 font-bold">Area</th>
                    <th className="whitespace-nowrap py-2 text-right font-bold">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {rates.map((r) => (
                    <tr key={r.id} className="border-b border-line align-top">
                      <td className="py-2 pr-4">
                        <span className="text-navy">{r.name}</span>
                        {r.description ? <span className="block text-[13px]">{r.description}</span> : null}
                      </td>
                      <td className="whitespace-nowrap py-2 text-right font-semibold text-navy">
                        {r.priceCents > 0 ? money(r.priceCents, shell.currency) : "Free"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </InfoSection>
        ) : null}

        <InfoSection heading="Pickup">
          <p>
            You can choose to collect your order from our shop{shell.address ? ` at ${shell.address}` : ""} once we&apos;ve
            confirmed it is ready.
          </p>
        </InfoSection>

        <InfoSection heading="Damaged or wrong deliveries">
          <p>
            Please check your order when it arrives. If anything is damaged or not what you ordered, contact us within{" "}
            {p.returnDays} day{p.returnDays === 1 ? "" : "s"} — see our <a href="/returns-refunds">returns policy</a>.
          </p>
        </InfoSection>

        <PolicyContact storeName={shell.storeName} address={shell.address} phone={shell.phone} email={email} whatsapp={whatsapp} />
      </InfoPage>
    </T.Chrome>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "./cart";
import { rememberPayPhone } from "./use-order-status";
import type { OrderConfirmation, OrderRequest } from "./types";

export type CheckoutDetails = Omit<OrderRequest, "items">;

/**
 * Submits the cart as an order (via the same-origin /api/orders relay) — shared by every template's
 * checkout. On success the cart is cleared and:
 *  - pay later: the SERVER's own confirmation (order number + authoritative totals) is returned for
 *    the thank-you screen;
 *  - pay now (M-Pesa): the prompt is sent to the shopper's phone and they're taken to their order
 *    page (/order/<token>), which waits for the payment. A prompt that couldn't be sent is retried
 *    from there, so the order is never lost.
 *  - pay now (card / Airtel Money): the shopper goes to the shop's Pesapal checkout, which brings
 *    them back to the same order page.
 */
export function usePlaceOrder() {
  const router = useRouter();
  const { lines, clearCart } = useCart();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);
  /** Pay now: the order is placed and the shopper is on their way to the order page. */
  const [redirecting, setRedirecting] = useState(false);

  async function submit(details: CheckoutDetails): Promise<boolean> {
    if (submitting) return false;
    setSubmitting(true);
    setError(null);
    let leaving = false;
    try {
      const body: OrderRequest = {
        ...details,
        items: lines.map((l) => ({ productId: l.productId ?? l.id, variantKey: l.variantKey ?? null, qty: l.qty })),
      };
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json().catch(() => null)) as (OrderConfirmation & { error?: string }) | null;
      if (!res.ok || !json || !json.orderNumber) {
        setError(json?.error ?? "We couldn't place your order. Please try again.");
        return false;
      }
      const payByCard = json.paymentMethod === "card_online" && Boolean(json.orderToken);
      const payNow = (json.paymentMethod === "mpesa_online" || payByCard) && Boolean(json.orderToken);
      if (payNow) setRedirecting(true);
      clearCart();

      if (payByCard && json.orderToken) {
        // Off to the shop's Pesapal checkout; it brings the shopper back to their order page.
        const res = await fetch(`/api/orders/${json.orderToken}/pay-card`, { method: "POST" }).catch(() => null);
        const body = res ? ((await res.json().catch(() => null)) as { redirectUrl?: string; error?: string } | null) : null;
        leaving = true;
        if (res?.ok && body?.redirectUrl) {
          window.location.assign(body.redirectUrl);
        } else {
          const reason = body?.error ? `&reason=${encodeURIComponent(body.error)}` : "";
          router.push(`/order/${json.orderToken}?prompt=failed${reason}`);
        }
        return true;
      }

      if (payNow && json.orderToken) {
        rememberPayPhone(json.orderToken, details.customerPhone);
        const pay = await fetch(`/api/orders/${json.orderToken}/pay`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone: details.customerPhone }),
        }).catch(() => null);
        const payError = pay && !pay.ok ? ((await pay.json().catch(() => null)) as { error?: string } | null)?.error : null;
        leaving = true;
        const query = !pay ? "?prompt=failed" : payError ? `?prompt=failed&reason=${encodeURIComponent(payError)}` : "?prompt=sent";
        router.push(`/order/${json.orderToken}${query}`);
        return true;
      }

      setConfirmation(json);
      return true;
    } catch {
      setError("You appear to be offline. Check your connection and try again.");
      return false;
    } finally {
      // Stays "busy" while the order page loads, so the empty cart never flashes.
      if (!leaving) setSubmitting(false);
    }
  }

  return { submit, submitting, error, confirmation, redirecting };
}

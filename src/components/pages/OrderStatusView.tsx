"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Container } from "@/components/shared/Container";
import { FiArrowRight, FiCheck, FiCreditCard, FiSmartphone } from "@/components/shared/icons";
import { useMoney } from "@/lib/currency";
import { readPayPhone, useOrderStatus } from "@/lib/use-order-status";
import type { PublicOrder } from "@/lib/types";

// The shopper's own order page (/order/<token>): where Pay now happens and where they land after
// choosing M-Pesa at checkout. Shared by every template — it uses only the semantic colour tokens
// (ink, surface, line, primary, success, danger) every template defines, and the Classic template's
// own base rules square its corners.

const STATUS_LABEL: Record<string, string> = {
  NEW: "Received",
  CONFIRMED: "Confirmed",
  READY: "Ready for pick up",
  PICKED_UP: "Picked up",
  SHIPPED: "On the way",
  DELIVERED: "Delivered",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

function nextStep(order: PublicOrder): string {
  if (order.status === "CANCELLED") return "This order was cancelled. Contact the shop if you have any questions.";
  if (order.status === "COMPLETED" || order.status === "PICKED_UP" || order.status === "DELIVERED") return "This order has been handed over. Thank you for shopping with us!";
  const handover = order.deliveryType === "pickup" ? "let you know when it's ready to pick up" : "arrange delivery";
  return order.payment.state === "paid"
    ? `Your payment is in. The shop will confirm your order and ${handover}.`
    : `The shop will contact you to confirm your order${order.paymentMethod === "mpesa_online" || order.paymentMethod === "card_online" ? "" : " and agree on payment"}, then ${handover}.`;
}

export function OrderStatusView({
  token,
  initial,
  promptSent,
  promptError,
}: {
  token: string;
  initial: PublicOrder;
  promptSent: boolean;
  promptError: string | null;
}) {
  const fmt = useMoney();
  const { order, paid, waiting, sending, error, payWithMpesa, payWithCard } = useOrderStatus(token, initial, promptSent);
  const canPay = order.canPayMpesa || Boolean(order.canPayCard);
  const [phone, setPhone] = useState("");
  const [shownError, setShownError] = useState<string | null>(promptError);

  // The number used at checkout, remembered for this tab (after mount — storage isn't on the server).
  useEffect(() => {
    const saved = readPayPhone(token);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved) setPhone(saved);
  }, [token]);

  const message = error ?? shownError ?? (order.payment.state === "failed" ? order.payment.message : null);
  const phoneOk = /^(?:\+?254|0)?[17]\d{8}$/.test(phone.replace(/[\s-]/g, ""));

  async function pay() {
    setShownError(null);
    if (!phoneOk) {
      setShownError("Enter your M-Pesa phone number, e.g. 0712 345 678");
      return;
    }
    await payWithMpesa(phone.trim());
  }

  return (
    <Container className="py-10 lg:py-14">
      <div className="mx-auto max-w-[620px]">
        <p className="text-[13px] font-medium uppercase tracking-[1.4px] text-ink-muted">Your order</p>
        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="font-display text-[28px] font-bold text-ink">{order.orderNumber}</h1>
          <span className="rounded-full border border-line px-3 py-1 text-[13px] font-semibold text-ink">
            {STATUS_LABEL[order.status] ?? order.status}
          </span>
        </div>

        {/* ── payment ─────────────────────────────────────────────────────── */}
        <div className="mt-6 rounded-2xl border border-line bg-surface p-5 lg:p-6">
          {paid ? (
            <div className="flex items-start gap-4">
              <span className="grid size-12 flex-none place-items-center rounded-full bg-success text-white">
                <FiCheck size={24} strokeWidth={2.5} />
              </span>
              <div>
                <p className="font-display text-[19px] font-bold text-ink">Paid — thank you!</p>
                <p className="mt-1 text-[14px] text-ink-muted">
                  {fmt(order.paidCents)} received{order.payment.via === "card" ? "" : " by M-Pesa"}
                  {order.payment.receipt ? (
                    <>
                      {" "}· receipt <span className="font-semibold text-ink">{order.payment.receipt}</span>
                    </>
                  ) : null}
                </p>
              </div>
            </div>
          ) : waiting && order.payment.via === "card" ? (
            <div className="flex items-start gap-4" role="status" aria-live="polite">
              <span className="grid size-12 flex-none animate-pulse place-items-center rounded-full bg-primary text-on-primary">
                <FiCreditCard size={22} />
              </span>
              <div>
                <p className="font-display text-[19px] font-bold text-ink">Confirming your payment…</p>
                <p className="mt-1 text-[14px] leading-relaxed text-ink-muted">
                  We&apos;re checking your card / Airtel Money payment with Pesapal — this page updates by itself.
                </p>
                {order.canPayCard ? (
                  <button type="button" onClick={() => void payWithCard()} disabled={sending} className="mt-3 text-[13px] font-semibold text-primary-ink underline">
                    Didn&apos;t finish paying? Open the payment page again
                  </button>
                ) : null}
              </div>
            </div>
          ) : waiting ? (
            <div className="flex items-start gap-4" role="status" aria-live="polite">
              <span className="grid size-12 flex-none animate-pulse place-items-center rounded-full bg-primary text-on-primary">
                <FiSmartphone size={22} />
              </span>
              <div>
                <p className="font-display text-[19px] font-bold text-ink">Check your phone</p>
                <p className="mt-1 text-[14px] leading-relaxed text-ink-muted">
                  We sent an M-Pesa request for <span className="font-semibold text-ink">{fmt(order.balanceCents)}</span>. Enter your
                  M-Pesa PIN on your phone to pay — this page updates by itself.
                </p>
              </div>
            </div>
          ) : canPay ? (
            <div>
              <p className="font-display text-[19px] font-bold text-ink">Pay {fmt(order.balanceCents)}</p>
              {message ? (
                <p role="alert" className="mt-3 rounded-lg bg-danger/10 px-3 py-2.5 text-[13px] font-medium text-danger">
                  {message}
                </p>
              ) : null}
              {order.canPayMpesa ? (
                <>
              <p className="mt-2 text-[14px] text-ink-muted">With M-Pesa: we&apos;ll send a payment request to your phone — just enter your PIN.</p>
              <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="M-Pesa number, e.g. 0712 345 678"
                  aria-label="M-Pesa phone number"
                  className="h-12 min-w-0 flex-1 rounded-lg border border-line-strong bg-surface px-3.5 text-[15px] text-ink outline-none placeholder:text-ink-faint focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => void pay()}
                  disabled={sending}
                  className="flex h-12 items-center justify-center gap-2 rounded-lg bg-primary px-6 font-display text-[15px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-wait disabled:opacity-70"
                >
                  {sending ? "Sending…" : `Pay ${fmt(order.balanceCents)}`}
                </button>
              </div>
                </>
              ) : null}
              {order.canPayCard ? (
                <button
                  type="button"
                  onClick={() => void payWithCard()}
                  disabled={sending}
                  className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-lg border-2 border-line-strong px-6 font-display text-[15px] font-semibold text-ink transition-colors hover:border-primary disabled:cursor-wait disabled:opacity-70"
                >
                  <FiCreditCard size={17} /> Pay by card / Airtel Money
                </button>
              ) : null}
            </div>
          ) : order.balanceCents > 0 && order.status !== "CANCELLED" ? (
            <div>
              <p className="font-display text-[19px] font-bold text-ink">Payment</p>
              <p className="mt-1 text-[14px] leading-relaxed text-ink-muted">
                {order.paidCents > 0 ? `${fmt(order.paidCents)} paid, ${fmt(order.balanceCents)} to go. ` : ""}
                The shop will contact you to arrange payment.
              </p>
            </div>
          ) : (
            <p className="text-[14px] text-ink-muted">{nextStep(order)}</p>
          )}
          {paid || waiting || canPay ? <p className="mt-4 border-t border-line pt-4 text-[14px] text-ink-muted">{nextStep(order)}</p> : null}
        </div>

        {/* ── what was ordered ────────────────────────────────────────────── */}
        <div className="mt-5 rounded-2xl border border-line bg-surface">
          {order.items.map((it, i) => (
            <div key={i} className="flex items-start justify-between gap-4 border-b border-line px-5 py-3 last:border-b-0">
              <span className="line-clamp-2 text-[14px] text-ink">
                {it.name} <span className="text-ink-faint">× {it.qty}</span>
              </span>
              <span className="flex-none text-[14px] font-semibold text-ink">{fmt(it.lineTotalCents)}</span>
            </div>
          ))}
          <div className="space-y-1.5 border-t border-line bg-surface-alt px-5 py-4 text-[14px]">
            <div className="flex justify-between text-ink-muted">
              <span>Subtotal</span>
              <span>{fmt(order.subtotalCents)}</span>
            </div>
            <div className="flex justify-between text-ink-muted">
              <span>{order.deliveryType === "pickup" ? "Pick up from the shop" : `Delivery${order.deliveryMethodName ? ` · ${order.deliveryMethodName}` : ""}`}</span>
              <span>{order.deliveryFeeCents ? fmt(order.deliveryFeeCents) : order.deliveryType === "pickup" ? "—" : "Free"}</span>
            </div>
            <div className="flex justify-between pt-1 font-display text-[18px] font-bold text-ink">
              <span>Total</span>
              <span>{fmt(order.totalCents)}</span>
            </div>
            {order.paidCents > 0 ? (
              <div className="flex justify-between text-success">
                <span>Paid</span>
                <span>{fmt(order.paidCents)}</span>
              </div>
            ) : null}
          </div>
        </div>

        <p className="mt-4 text-[13px] text-ink-faint">Keep this page&apos;s link to check on your order later.</p>
        <Link
          href="/products"
          className="mt-6 inline-flex items-center gap-2 rounded-lg border-2 border-line-strong px-6 py-3 font-display text-[14px] font-semibold text-ink transition-colors hover:border-primary"
        >
          Continue shopping <FiArrowRight size={15} />
        </Link>
      </div>
    </Container>
  );
}

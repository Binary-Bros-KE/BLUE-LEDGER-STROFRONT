"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PublicOrder } from "./types";

// The number the shopper paid from, remembered for this tab only so the order page can offer it for
// a retry. A per-viewer convenience: if storage is blocked the field simply starts empty.
const PHONE_KEY = (token: string) => `bl-pay-phone:${token}`;

export function rememberPayPhone(token: string, phone: string): void {
  try {
    window.sessionStorage.setItem(PHONE_KEY(token), phone);
  } catch {
    /* private mode */
  }
}

export function readPayPhone(token: string): string {
  try {
    return window.sessionStorage.getItem(PHONE_KEY(token)) ?? "";
  } catch {
    return "";
  }
}

/** How often the page checks the order while an M-Pesa prompt is on the shopper's phone. */
const FAST_POLL_MS = 3000;
/** At most this many checks per prompt (~3 minutes) — the prompt itself expires after about one. */
const MAX_POLLS = 60;

/**
 * The shopper's order page state: the order (from SERVER, by its private token), Pay now, and
 * polling while a payment is in flight. Stops polling once the order is paid or nothing is pending.
 */
export function useOrderStatus(token: string, initial: PublicOrder, promptSent: boolean) {
  const [order, setOrder] = useState<PublicOrder>(initial);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** a prompt went out from this page (or checkout) and hasn't settled yet */
  const [sent, setSent] = useState(promptSent);
  const polls = useRef(0);
  /** bumped after every check, successful or not — re-arms the next one */
  const [tick, setTick] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders/${token}`, { cache: "no-store" });
      if (res.ok) setOrder((await res.json()) as PublicOrder);
    } catch {
      /* offline for a moment — the next tick tries again */
    } finally {
      setTick((t) => t + 1);
    }
  }, [token]);

  const paid = order.payment.state === "paid";
  // A card checkout left open on Pesapal's page stays "pending" there — only wait on it right after the
  // shopper came back from it (sent); an M-Pesa prompt pending is always worth waiting for.
  const pending = order.payment.state === "pending" && (order.payment.via !== "card" || sent);
  const waiting = !paid && (pending || (sent && order.payment.state === "unpaid"));

  useEffect(() => {
    if (!waiting || polls.current >= MAX_POLLS) return;
    timer.current = setTimeout(() => {
      polls.current += 1;
      void refresh();
    }, FAST_POLL_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [waiting, tick, refresh]);

  async function payWithMpesa(phone: string): Promise<boolean> {
    if (sending) return false;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${token}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      if (!res.ok) {
        setError(((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? "We couldn't send the M-Pesa prompt. Please try again.");
        await refresh();
        return false;
      }
      rememberPayPhone(token, phone);
      polls.current = 0;
      setSent(true);
      await refresh();
      return true;
    } catch {
      setError("You appear to be offline. Check your connection and try again.");
      return false;
    } finally {
      setSending(false);
    }
  }

  /** Opens the shop's Pesapal checkout for the balance (card / Airtel Money). */
  async function payWithCard(): Promise<void> {
    if (sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${token}/pay-card`, { method: "POST" });
      const body = (await res.json().catch(() => null)) as { redirectUrl?: string; error?: string } | null;
      if (res.ok && body?.redirectUrl) {
        window.location.assign(body.redirectUrl);
        return; // stays "sending" while the browser leaves
      }
      setError(body?.error ?? "We couldn't open the card payment page. Please try again.");
    } catch {
      setError("You appear to be offline. Check your connection and try again.");
    }
    setSending(false);
  }

  return { order, paid, waiting, sending, error, payWithMpesa, payWithCard, refresh };
}

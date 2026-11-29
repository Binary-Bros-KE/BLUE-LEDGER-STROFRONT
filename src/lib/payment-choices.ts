import type { OrderRequest, StorePayments } from "./types";

/** How the shopper chose to pay at checkout — shared by every template's checkout. */
export type PayChoice = "mpesa" | "card" | "later";

export type PayChoiceOption = { id: PayChoice; label: string; note: string };

/** The choices this store offers, in the order checkout shows them. */
export function payChoices(payments: StorePayments): PayChoiceOption[] {
  return [
    ...(payments.mpesa ? [{ id: "mpesa" as const, label: "Pay now with M-Pesa", note: "A payment request comes to your phone" }] : []),
    ...(payments.card ? [{ id: "card" as const, label: "Card / Airtel Money", note: "Visa, Mastercard or Airtel Money on Pesapal" }] : []),
    ...(payments.payLater ? [{ id: "later" as const, label: "Pay later", note: "The shop arranges payment with you" }] : []),
  ];
}

/** Pay now is the default wherever the shop offers it (M-Pesa first). */
export function defaultPayChoice(payments: StorePayments): PayChoice {
  return payChoices(payments)[0]?.id ?? "later";
}

/** Whether this store takes payment on the website at all. */
export function paysOnline(payments: StorePayments): boolean {
  return payments.mpesa || Boolean(payments.card);
}

/** What the order request says for the shopper's choice. */
export function orderPaymentMethod(choice: PayChoice): NonNullable<OrderRequest["paymentMethod"]> {
  return choice === "mpesa" ? "mpesa" : choice === "card" ? "card" : "to_be_arranged";
}

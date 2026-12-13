import "server-only";
import { env } from "../env";
import { payplus } from "./payplus";
import { paypal, paypalEnabled } from "./paypal";
import type { PaymentProvider } from "./types";

const mock: PaymentProvider = {
  name: "mock",
  async createPayment(order, locale) {
    const q = `order=${encodeURIComponent(order.id)}&token=${encodeURIComponent(order.accessToken)}`;
    return { redirectUrl: `${env().APP_URL}/${locale}/checkout/mock-pay?${q}`, reference: `mock_${order.id}` };
  },
};

export type PaymentMethod = "card" | "paypal";

/** Card payments (PayPlus: Visa, Mastercard, Amex, Diners, Isracard, Apple Pay, Google Pay, Bit). */
function cardProvider(): PaymentProvider | null {
  switch (env().PAYMENT_PROVIDER) {
    case "payplus":
      return payplus;
    case "mock":
      return env().NODE_ENV === "production" ? null : mock;
    default:
      return null;
  }
}

/** Payment methods offered at checkout. Empty → "catalog mode" (ordering disabled). */
export function availablePaymentMethods(): PaymentMethod[] {
  const methods: PaymentMethod[] = [];
  if (cardProvider()) methods.push("card");
  if (paypalEnabled()) methods.push("paypal");
  return methods;
}

export function providerFor(method: PaymentMethod): PaymentProvider | null {
  if (method === "paypal") return paypalEnabled() ? paypal : null;
  return cardProvider();
}

export function getProviderByName(name: string): PaymentProvider | null {
  if (name === "payplus") return payplus;
  if (name === "paypal") return paypalEnabled() ? paypal : null;
  return null;
}

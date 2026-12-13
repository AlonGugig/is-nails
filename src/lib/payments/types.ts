import type { Locale } from "@/i18n/config";

export type PayableOrder = {
  id: string;
  number: number;
  accessToken: string;
  total: number; // agorot
  discount: number;
  shippingCost: number;
  customerName: string;
  email: string;
  phone: string;
  items: { nameHe: string; nameEn: string; unitPrice: number; quantity: number }[];
};

export type PaymentCheck = { paid: boolean; amount?: number; orderId?: string; transactionId?: string };

export interface PaymentProvider {
  readonly name: "payplus" | "mock" | "paypal";
  /** Creates a hosted payment page and returns the URL to redirect the customer to. */
  createPayment(order: PayableOrder, locale: Locale): Promise<{ redirectUrl: string; reference: string }>;
  /**
   * Asks the provider directly whether a payment was completed.
   * Used when the customer returns before the server-to-server notification arrived.
   */
  checkPayment?(reference: string): Promise<PaymentCheck | null>;
}

import "server-only";
import crypto from "node:crypto";
import { env } from "../env";
import { safeEqual } from "../security";
import type { PaymentProvider, PayableOrder } from "./types";
import { loc, type Locale } from "@/i18n/config";

/**
 * PayPlus (https://www.payplus.co.il) — Israeli payment processor with a hosted payment page.
 * Card details are entered on PayPlus's PCI-DSS certified page and never reach our server.
 *
 * API docs: https://docs.payplus.co.il  — verify field names against your account's
 * documentation and test everything in the sandbox before going live.
 */

function baseUrl() {
  return env().PAYPLUS_ENV === "production"
    ? "https://restapi.payplus.co.il/api/v1.0"
    : "https://restapidev.payplus.co.il/api/v1.0";
}

function authHeaders() {
  const e = env();
  return {
    "Content-Type": "application/json",
    "api-key": e.PAYPLUS_API_KEY!,
    "secret-key": e.PAYPLUS_SECRET_KEY!,
    // Legacy auth format, still accepted by older accounts
    Authorization: JSON.stringify({ api_key: e.PAYPLUS_API_KEY, secret_key: e.PAYPLUS_SECRET_KEY }),
  };
}

const toShekels = (agorot: number) => Math.round(agorot) / 100;

function buildItems(order: PayableOrder, locale: Locale) {
  // With a discount, send one summary line so line totals always equal the charged amount.
  if (order.discount > 0) {
    return [{ name: locale === "he" ? `הזמנה #${order.number}` : `Order #${order.number}`, quantity: 1, price: toShekels(order.total), vat_type: 0 }];
  }
  const items = order.items.map((i) => ({
    name: loc(i, "name", locale === "he" ? "he" : "en").slice(0, 100),
    quantity: i.quantity,
    price: toShekels(i.unitPrice),
    vat_type: 0, // 0 = VAT included in price
  }));
  if (order.shippingCost > 0) {
    items.push({ name: locale === "he" ? "משלוח" : "Shipping", quantity: 1, price: toShekels(order.shippingCost), vat_type: 0 });
  }
  return items;
}

export const payplus: PaymentProvider = {
  name: "payplus",

  async createPayment(order, locale) {
    const e = env();
    const q = `order=${encodeURIComponent(order.id)}&token=${encodeURIComponent(order.accessToken)}`;
    const body = {
      payment_page_uid: e.PAYPLUS_PAYMENT_PAGE_UID,
      charge_method: 1, // 1 = immediate charge
      amount: toShekels(order.total),
      currency_code: "ILS",
      // PayPlus page language (Hebrew or English)
      language_code: locale === "he" ? "he" : "en",
      sendEmailApproval: true,
      sendEmailFailure: false,
      refURL_success: `${e.APP_URL}/${locale}/checkout/success?${q}`,
      refURL_failure: `${e.APP_URL}/${locale}/checkout/failed?${q}`,
      refURL_callback: `${e.APP_URL}/api/payments/payplus/callback`,
      more_info: order.id,
      customer: {
        customer_name: order.customerName,
        email: order.email,
        phone: order.phone,
      },
      items: buildItems(order, locale),
    };

    const res = await fetch(`${baseUrl()}/PaymentPages/generateLink`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => null)) as {
      results?: { status?: string; description?: string };
      data?: { page_request_uid?: string; payment_page_link?: string };
    } | null;

    if (!res.ok || json?.results?.status !== "success" || !json.data?.payment_page_link) {
      console.error("PayPlus generateLink failed", res.status, json?.results);
      throw new Error("PayPlus: could not create payment page");
    }
    return { redirectUrl: json.data.payment_page_link, reference: json.data.page_request_uid ?? "" };
  },

  async checkPayment(reference) {
    if (!reference) return null;
    try {
      const res = await fetch(`${baseUrl()}/PaymentPages/ipn`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ payment_request_uid: reference }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { data?: Record<string, unknown> };
      return parseTransaction(json?.data);
    } catch (err) {
      console.error("PayPlus ipn check failed", err);
      return null;
    }
  },
};

/** Extracts the fields we care about from a PayPlus transaction object (callback or IPN). */
export function parseTransaction(data: unknown): { paid: boolean; amount?: number; orderId?: string; transactionId?: string } | null {
  if (!data || typeof data !== "object") return null;
  const root = data as Record<string, unknown>;
  const t = (root.transaction && typeof root.transaction === "object" ? root.transaction : root) as Record<string, unknown>;
  const statusCode = String(t.status_code ?? root.status_code ?? "");
  const amountRaw = t.amount ?? root.amount;
  const amount = amountRaw === undefined ? undefined : Math.round(Number(amountRaw) * 100);
  const orderId = String(t.more_info ?? root.more_info ?? "") || undefined;
  const transactionId = String(t.uid ?? t.transaction_uid ?? root.transaction_uid ?? "") || undefined;
  return { paid: statusCode === "000", amount, orderId, transactionId };
}

/**
 * Verifies the callback really came from PayPlus:
 * header "hash" = base64(HMAC-SHA256(secret_key, raw request body)).
 */
export function verifyPayPlusSignature(rawBody: string, hashHeader: string | null): boolean {
  const secret = env().PAYPLUS_SECRET_KEY;
  if (!secret || !hashHeader) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("base64");
  return safeEqual(expected, hashHeader);
}

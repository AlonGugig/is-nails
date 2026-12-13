import "server-only";
import { env } from "../env";
import { getSettings } from "../settings";
import type { PaymentCheck, PaymentProvider } from "./types";
import type { Locale } from "@/i18n/config";

/**
 * PayPal Checkout (Orders API v2), redirect flow — no PayPal script runs on our pages.
 *
 *  1. createPayment  → POST /v2/checkout/orders → customer is sent to PayPal to approve
 *  2. PayPal sends the customer back to /api/payments/paypal/return
 *  3. We CAPTURE the payment server-side and verify status, currency and amount
 *  4. The webhook (/api/payments/paypal/webhook, signature-verified) covers customers who close the tab
 *
 * Docs: https://developer.paypal.com/docs/api/orders/v2/
 */

function apiBase() {
  return env().PAYPAL_ENV === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
}

export function paypalEnabled() {
  const e = env();
  return Boolean(e.PAYPAL_CLIENT_ID && e.PAYPAL_CLIENT_SECRET);
}

let tokenCache: { token: string; expires: number } | null = null;

async function accessToken(): Promise<string> {
  if (tokenCache && tokenCache.expires > Date.now() + 60_000) return tokenCache.token;
  const e = env();
  const res = await fetch(`${apiBase()}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${e.PAYPAL_CLIENT_ID}:${e.PAYPAL_CLIENT_SECRET}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json().catch(() => null)) as { access_token?: string; expires_in?: number } | null;
  if (!res.ok || !json?.access_token) throw new Error(`PayPal auth failed (${res.status})`);
  tokenCache = { token: json.access_token, expires: Date.now() + (json.expires_in ?? 300) * 1000 };
  return json.access_token;
}

async function api<T>(path: string, init: { method: "GET" | "POST"; body?: unknown; requestId?: string }): Promise<{ status: number; json: T | null }> {
  const res = await fetch(`${apiBase()}${path}`, {
    method: init.method,
    headers: {
      Authorization: `Bearer ${await accessToken()}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      // Idempotency key: retries never create a second order/capture
      ...(init.requestId ? { "PayPal-Request-Id": init.requestId } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(20_000),
  });
  return { status: res.status, json: (await res.json().catch(() => null)) as T | null };
}

const PAYPAL_LOCALE: Record<Locale, string> = { he: "he-IL", en: "en-US", es: "es-ES", ru: "ru-RU" };

type Money = { currency_code: string; value: string };
type Capture = { id: string; status: string; amount: Money; custom_id?: string };
type PayPalOrder = {
  id: string;
  status: string; // CREATED | APPROVED | COMPLETED | VOIDED | PAYER_ACTION_REQUIRED
  links?: { href: string; rel: string }[];
  purchase_units?: { reference_id?: string; custom_id?: string; payments?: { captures?: Capture[] } }[];
  details?: { issue: string }[];
};

function toAgorot(m: Money | undefined): number | undefined {
  if (!m || m.currency_code !== "ILS") return undefined; // only ILS is accepted
  const n = Math.round(Number(m.value) * 100);
  return Number.isFinite(n) ? n : undefined;
}

function resultFrom(order: PayPalOrder): PaymentCheck {
  const unit = order.purchase_units?.[0];
  const capture = unit?.payments?.captures?.find((c) => c.status === "COMPLETED");
  return {
    paid: order.status === "COMPLETED" && !!capture,
    amount: toAgorot(capture?.amount),
    orderId: capture?.custom_id || unit?.custom_id || unit?.reference_id,
    transactionId: capture?.id,
  };
}

/** Captures an APPROVED PayPal order. Safe to call repeatedly. */
async function capture(paypalOrderId: string): Promise<PayPalOrder | null> {
  const { status, json } = await api<PayPalOrder>(`/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`, {
    method: "POST",
    body: {},
    requestId: `capture-${paypalOrderId}`,
  });
  if (status === 201 || status === 200) return json;
  console.warn("PayPal capture not completed", status, json?.details?.map((d) => d.issue));
  // 422 = already captured (e.g. by the webhook) or declined (e.g. INSTRUMENT_DECLINED):
  // read the current state — an unpaid order then reports paid:false.
  if (status === 422) return getOrder(paypalOrderId);
  return null;
}

async function getOrder(paypalOrderId: string): Promise<PayPalOrder | null> {
  const { status, json } = await api<PayPalOrder>(`/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}`, { method: "GET" });
  return status === 200 ? json : null;
}

export const paypal: PaymentProvider = {
  name: "paypal",

  async createPayment(order, locale) {
    const e = env();
    const s = await getSettings();
    const q = `o=${encodeURIComponent(order.id)}&k=${encodeURIComponent(order.accessToken)}&l=${locale}`;
    const { status, json } = await api<PayPalOrder>("/v2/checkout/orders", {
      method: "POST",
      requestId: `order-${order.id}`,
      body: {
        intent: "CAPTURE",
        purchase_units: [
          {
            reference_id: order.id,
            custom_id: order.id,
            invoice_id: `${order.id}-${order.number}`,
            description: `${s.storeName} #${order.number}`.slice(0, 127),
            amount: { currency_code: "ILS", value: (order.total / 100).toFixed(2) },
          },
        ],
        payment_source: {
          paypal: {
            experience_context: {
              brand_name: s.storeName.slice(0, 127),
              locale: PAYPAL_LOCALE[locale],
              shipping_preference: "NO_SHIPPING", // the address was collected in our checkout
              user_action: "PAY_NOW",
              return_url: `${e.APP_URL}/api/payments/paypal/return?${q}`,
              cancel_url: `${e.APP_URL}/${locale}/checkout/failed?order=${encodeURIComponent(order.id)}&token=${encodeURIComponent(order.accessToken)}`,
            },
          },
        },
      },
    });
    const approve = json?.links?.find((l) => l.rel === "payer-action" || l.rel === "approve")?.href;
    if ((status !== 200 && status !== 201) || !json?.id || !approve) {
      console.error("PayPal create order failed", status, json?.details);
      throw new Error("PayPal: could not create order");
    }
    return { redirectUrl: approve, reference: json.id };
  },

  async checkPayment(reference) {
    if (!reference || !/^[A-Z0-9]{10,40}$/.test(reference)) return null;
    try {
      let order = await getOrder(reference);
      if (order?.status === "APPROVED") order = await capture(reference);
      return order ? resultFrom(order) : null;
    } catch (err) {
      console.error("PayPal check failed", err);
      return null;
    }
  },
};

/**
 * Verifies a webhook really came from PayPal, using PayPal's verification API
 * (checks the certificate chain, signature and our webhook ID).
 */
export async function verifyPayPalWebhook(headers: Headers, event: unknown): Promise<boolean> {
  const webhookId = env().PAYPAL_WEBHOOK_ID;
  if (!webhookId || !paypalEnabled()) return false;
  const h = (k: string) => headers.get(k) ?? "";
  const certUrl = h("paypal-cert-url");
  // Only accept certificates hosted by PayPal
  try {
    if (!new URL(certUrl).hostname.endsWith(".paypal.com")) return false;
  } catch {
    return false;
  }
  const { status, json } = await api<{ verification_status?: string }>("/v1/notifications/verify-webhook-signature", {
    method: "POST",
    body: {
      auth_algo: h("paypal-auth-algo"),
      cert_url: certUrl,
      transmission_id: h("paypal-transmission-id"),
      transmission_sig: h("paypal-transmission-sig"),
      transmission_time: h("paypal-transmission-time"),
      webhook_id: webhookId,
      webhook_event: event,
    },
  });
  return status === 200 && json?.verification_status === "SUCCESS";
}

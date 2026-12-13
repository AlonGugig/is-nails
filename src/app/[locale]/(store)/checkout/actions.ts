"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/security";
import { providerFor } from "@/lib/payments";
import { env } from "@/lib/env";
import {
  CheckoutError,
  cancelPendingOrder,
  createOrder,
  evaluateCoupon,
  findOrderByToken,
  markOrderPaid,
  releaseExpiredOrders,
  unitPrice,
} from "@/lib/orders";
import { cartLinesSchema, checkoutSchema, fieldErrorsFrom, formToObject } from "@/lib/validation";
import { getDictionary } from "@/i18n";
import { fmt, isLocale, type Locale } from "@/i18n/config";

export type CheckoutState = { error?: string; fieldErrors?: Record<string, string>; redirectUrl?: string };

export async function placeOrder(_prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  const rawLocale = String(formData.get("locale") ?? "he");
  const locale: Locale = isLocale(rawLocale) ? rawLocale : "he";
  const t = getDictionary(locale);

  if (!(await rateLimit(`checkout:${await clientIp()}`, 10, 600))) return { error: t.common.tooManyRequests };

  let lines: unknown;
  try {
    lines = JSON.parse(String(formData.get("lines") ?? "[]"));
  } catch {
    return { error: t.checkout.errCartEmpty };
  }
  const parsedLines = cartLinesSchema.safeParse(lines);
  if (!parsedLines.success) return { error: t.checkout.errCartEmpty };

  const data = formToObject(formData);
  const parsed = checkoutSchema.safeParse(data);
  if (!parsed.success) {
    const fieldErrors = fieldErrorsFrom(parsed.error);
    return { error: fieldErrors.terms ? t.checkout.errTerms : t.checkout.errInvalid, fieldErrors };
  }
  const input = parsed.data;

  const provider = providerFor(input.paymentMethod);
  if (!provider) return { error: t.checkout.disabled };

  await releaseExpiredOrders();
  const user = await getCurrentUser();

  let order;
  try {
    order = await createOrder({
      lines: parsedLines.data,
      customerName: input.customerName,
      email: input.email,
      phone: input.phone,
      country: input.country,
      shippingService: input.shippingService,
      // "Herzl 12, apt 4" — street + house number (+ apartment)
      address: input.street ? `${input.street} ${input.houseNumber ?? ""}${input.apartment ? `, ${input.apartment}` : ""}`.trim() : undefined,
      addressVerified: input.addressVerified === "1",
      city: input.city,
      region: input.region,
      zip: input.zip,
      notes: input.notes,
      couponCode: input.couponCode,
      locale,
      userId: user?.id,
      paymentProvider: provider.name,
    });
  } catch (e) {
    if (e instanceof CheckoutError) {
      const map: Record<CheckoutError["code"], string> = {
        EMPTY: t.checkout.errCartEmpty,
        UNAVAILABLE: t.checkout.errUnavailable,
        OUT_OF_STOCK: fmt(t.checkout.errOutOfStock, { name: e.detail ?? "" }),
        COUPON: t.checkout.couponInvalid,
        ADDRESS: t.checkout.errAddress,
        SHIPPING: t.checkout.errShipping,
      };
      return { error: map[e.code], fieldErrors: e.code === "ADDRESS" ? { street: "1", city: "1", zip: "1" } : undefined };
    }
    console.error("createOrder failed", e);
    return { error: t.common.errorGeneric };
  }

  try {
    const { redirectUrl, reference } = await provider.createPayment(order, locale);
    await db.order.update({ where: { id: order.id }, data: { paymentRef: reference } });
    return { redirectUrl };
  } catch (e) {
    console.error("createPayment failed", e);
    await cancelPendingOrder(order.id);
    return { error: t.checkout.errPayment };
  }
}

/** Live coupon preview in the checkout form (the real check happens again in placeOrder). */
export async function previewCoupon(code: string, lines: unknown): Promise<{ discount: number } | null> {
  if (!(await rateLimit(`coupon:${await clientIp()}`, 20, 600))) return null;
  const c = z.string().trim().min(1).max(40).safeParse(code);
  const l = cartLinesSchema.safeParse(lines);
  if (!c.success || !l.success) return null;
  const products = await db.product.findMany({
    where: { id: { in: l.data.map((x) => x.productId) }, isActive: true },
    select: { id: true, price: true, salePrice: true },
  });
  const byId = new Map(products.map((p) => [p.id, p]));
  const subtotal = l.data.reduce((s, x) => {
    const p = byId.get(x.productId);
    return s + (p ? unitPrice(p) * x.quantity : 0);
  }, 0);
  const result = await evaluateCoupon(c.data, subtotal);
  return result ? { discount: result.discount } : null;
}

/** Development-only fake payment. Refused unless PAYMENT_PROVIDER=mock outside production. */
export async function mockPayment(formData: FormData) {
  const e = env();
  if (e.NODE_ENV === "production" || e.PAYMENT_PROVIDER !== "mock") throw new Error("Not available");
  const orderId = String(formData.get("order") ?? "");
  const token = String(formData.get("token") ?? "");
  const outcome = String(formData.get("outcome") ?? "");
  const locale = isLocale(String(formData.get("locale"))) ? String(formData.get("locale")) : "he";
  const order = await findOrderByToken(orderId, token);
  if (!order || order.paymentProvider !== "mock") throw new Error("Not found");

  const q = `order=${encodeURIComponent(order.id)}&token=${encodeURIComponent(token)}`;
  if (outcome === "success") {
    await markOrderPaid(order.id, { amount: order.total, transactionId: `mock_${Date.now()}` });
    redirect(`/${locale}/checkout/success?${q}`);
  }
  redirect(`/${locale}/checkout/failed?${q}`);
}

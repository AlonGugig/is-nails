import "server-only";
import { db } from "./db";
import { randomToken, safeEqual } from "./security";
import { idSchema } from "./validation";
import { getSettings, shippingConfig } from "./settings";
import { LOW_STOCK_THRESHOLD, PENDING_ORDER_TTL_MINUTES } from "./constants";
import { sendAdminLowStock, sendAdminNewOrder, sendAdminPaymentProblem, sendOrderConfirmation } from "./email";
import { packageWeight, quoteShipping, type ServiceId } from "./shipping";
import { isCountryCode } from "./countries";
import { loc, type Locale } from "@/i18n/config";
import type { Prisma } from "@/generated/prisma/client";

export type CartLine = { productId: string; quantity: number };

export class CheckoutError extends Error {
  constructor(
    public code: "EMPTY" | "UNAVAILABLE" | "OUT_OF_STOCK" | "COUPON" | "ADDRESS" | "SHIPPING",
    public detail?: string,
  ) {
    super(code);
  }
}

export function unitPrice(p: { price: number; salePrice: number | null }) {
  return p.salePrice != null && p.salePrice < p.price ? p.salePrice : p.price;
}

/** Validates a coupon against a subtotal. Returns the discount in agorot or null if not valid. */
export async function evaluateCoupon(code: string | undefined | null, subtotal: number) {
  const normalized = code?.trim().toUpperCase();
  if (!normalized) return null;
  const c = await db.coupon.findUnique({ where: { code: normalized } });
  if (!c || !c.isActive) return null;
  if (c.expiresAt && c.expiresAt < new Date()) return null;
  if (c.maxUses != null && c.usedCount >= c.maxUses) return null;
  if (subtotal < c.minSubtotal) return null;
  const discount = c.type === "PERCENT" ? Math.round((subtotal * Math.min(c.value, 100)) / 100) : Math.min(c.value, subtotal);
  return { code: c.code, discount };
}

/** Merge duplicate lines and clamp quantities. */
function normalizeLines(lines: CartLine[]): CartLine[] {
  const map = new Map<string, number>();
  for (const l of lines) map.set(l.productId, Math.min(99, (map.get(l.productId) ?? 0) + l.quantity));
  return [...map.entries()].map(([productId, quantity]) => ({ productId, quantity }));
}

export type CreateOrderInput = {
  lines: CartLine[];
  customerName: string;
  email: string;
  phone: string;
  country: string;
  shippingService: ServiceId | "pickup";
  address?: string;
  /** true when the street was chosen from the address search (not typed by hand) */
  addressVerified?: boolean;
  city?: string;
  region?: string;
  zip?: string;
  notes?: string;
  couponCode?: string;
  locale: Locale;
  userId?: string;
  paymentProvider: string;
};

/**
 * Creates a PENDING order. All prices are taken from the database — never from the browser.
 * Stock is reserved atomically so two customers can't buy the last item at the same time.
 */
export async function createOrder(input: CreateOrderInput) {
  const lines = normalizeLines(input.lines);
  if (lines.length === 0) throw new CheckoutError("EMPTY");

  const settings = await getSettings();
  const cfg = shippingConfig(settings);
  const pickup = input.shippingService === "pickup";
  if (!isCountryCode(input.country)) throw new CheckoutError("ADDRESS");
  if (!pickup && (!input.address || !input.city)) throw new CheckoutError("ADDRESS");
  if (!pickup && input.country !== "IL" && !input.zip) throw new CheckoutError("ADDRESS");

  const products = await db.product.findMany({
    where: { id: { in: lines.map((l) => l.productId) }, isActive: true },
  });
  if (products.length !== lines.length) throw new CheckoutError("UNAVAILABLE");
  const byId = new Map(products.map((p) => [p.id, p]));

  const items = lines.map((l) => {
    const p = byId.get(l.productId)!;
    return { productId: p.id, nameHe: p.nameHe, nameEn: p.nameEn, unitPrice: unitPrice(p), quantity: l.quantity, _p: p };
  });
  const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);

  let discount = 0;
  let couponCode: string | null = null;
  if (input.couponCode?.trim()) {
    const c = await evaluateCoupon(input.couponCode, subtotal);
    if (!c) throw new CheckoutError("COUPON");
    discount = c.discount;
    couponCode = c.code;
  }
  // Postage is priced on the server from product weights and the admin's rate table
  const weightGrams = packageWeight(
    items.map((i) => ({ weightGrams: i._p.weightGrams, quantity: i.quantity })),
    cfg.packagingGrams,
  );
  const option = quoteShipping(cfg, input.country, weightGrams, subtotal - discount).find(
    (o) => o.service === input.shippingService,
  );
  if (!option) throw new CheckoutError("SHIPPING");
  const shippingCost = option.price;
  const total = subtotal - discount + shippingCost;

  return db.$transaction(async (tx) => {
    for (const item of items) {
      // Conditional decrement — fails if not enough stock (no overselling, even under concurrency).
      const res = await tx.product.updateMany({
        where: { id: item.productId, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });
      if (res.count !== 1) throw new CheckoutError("OUT_OF_STOCK", loc(item._p, "name", input.locale));
    }
    return tx.order.create({
      data: {
        accessToken: randomToken(24),
        userId: input.userId,
        email: input.email,
        customerName: input.customerName,
        phone: input.phone,
        shippingMethod: pickup ? "PICKUP" : "DELIVERY",
        shippingService: input.shippingService,
        country: input.country,
        weightGrams,
        address: pickup ? null : input.address,
        city: pickup ? null : input.city,
        region: pickup ? null : input.region || null,
        zip: pickup ? null : input.zip || null,
        notes: input.notes || null,
        adminNotes:
          !pickup && !input.addressVerified
            ? "⚠ הכתובת הוקלדה ידנית ולא נבחרה מחיפוש הכתובות — כדאי לוודא אותה לפני המשלוח."
            : null,
        locale: input.locale,
        subtotal,
        discount,
        shippingCost,
        total,
        couponCode,
        paymentProvider: input.paymentProvider,
        items: { create: items.map(({ _p, ...i }) => i) },
      },
      include: { items: true },
    });
  });
}

async function giveBackStock(tx: Prisma.TransactionClient, orderId: string) {
  const items = await tx.orderItem.findMany({ where: { orderId, productId: { not: null } } });
  for (const i of items) {
    await tx.product.updateMany({ where: { id: i.productId! }, data: { stock: { increment: i.quantity } } });
  }
}

/** Cancels a PENDING order and returns its reserved stock (idempotent). */
export async function cancelPendingOrder(orderId: string) {
  await db.$transaction(async (tx) => {
    const res = await tx.order.updateMany({
      where: { id: orderId, status: "PENDING", stockReleased: false },
      data: { status: "CANCELLED", stockReleased: true },
    });
    if (res.count === 1) await giveBackStock(tx, orderId);
  });
}

/** Returns stock for an order that was cancelled/refunded by the admin (idempotent). */
export async function restoreOrderStock(orderId: string) {
  await db.$transaction(async (tx) => {
    const res = await tx.order.updateMany({ where: { id: orderId, stockReleased: false }, data: { stockReleased: true } });
    if (res.count === 1) await giveBackStock(tx, orderId);
  });
}

/** Unpaid orders older than the TTL are cancelled so their stock becomes available again. */
export async function releaseExpiredOrders() {
  const cutoff = new Date(Date.now() - PENDING_ORDER_TTL_MINUTES * 60_000);
  const expired = await db.order.findMany({
    where: { status: "PENDING", stockReleased: false, createdAt: { lt: cutoff } },
    select: { id: true },
    take: 50,
  });
  for (const o of expired) await cancelPendingOrder(o.id);
}

/**
 * Marks an order as paid after the payment provider confirmed it.
 * Idempotent: safe to call multiple times (callback + return page). Verifies the paid amount.
 */
export async function markOrderPaid(orderId: string, payment: { amount: number; transactionId?: string }) {
  const result = await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order) return { ok: false as const, reason: "not_found" };
    if (order.status !== "PENDING" && order.status !== "CANCELLED") return { ok: true as const, transitioned: false, order };
    if (order.status === "CANCELLED" && !order.stockReleased) return { ok: true as const, transitioned: false, order };

    if (!Number.isFinite(payment.amount) || payment.amount !== order.total) {
      console.error(`Amount mismatch for order ${order.number}: paid ${payment.amount}, expected ${order.total}`);
      void sendAdminPaymentProblem(order.number, `Paid ${payment.amount / 100} ILS, expected ${order.total / 100} ILS`);
      await tx.order.update({
        where: { id: order.id },
        data: { adminNotes: `${order.adminNotes ?? ""}\n⚠ Payment amount mismatch: ${payment.amount / 100} vs ${order.total / 100}`.trim() },
      });
      return { ok: false as const, reason: "amount_mismatch" };
    }

    const updated = await tx.order.updateMany({
      where: { id: order.id, status: order.status },
      data: { status: "PAID", paidAt: new Date(), transactionId: payment.transactionId ?? order.transactionId },
    });
    if (updated.count !== 1) return { ok: true as const, transitioned: false, order };

    // Paid after the reservation expired → re-reserve stock (may go negative; admin is warned).
    if (order.status === "CANCELLED" && order.stockReleased) {
      for (const i of order.items) {
        if (i.productId) await tx.product.updateMany({ where: { id: i.productId }, data: { stock: { decrement: i.quantity } } });
      }
      await tx.order.update({
        where: { id: order.id },
        data: {
          stockReleased: false,
          adminNotes: `${order.adminNotes ?? ""}\n⚠ Paid after reservation expired — verify stock.`.trim(),
        },
      });
    }
    if (order.couponCode) {
      await tx.coupon.updateMany({ where: { code: order.couponCode }, data: { usedCount: { increment: 1 } } });
    }
    return { ok: true as const, transitioned: true, order };
  });

  if (result.ok && result.transitioned) {
    // Emails are sent outside the transaction; failures are logged, not thrown.
    const lowStock = await db.product.findMany({
      where: {
        id: { in: result.order.items.flatMap((i) => (i.productId ? [i.productId] : [])) },
        stock: { lte: LOW_STOCK_THRESHOLD },
      },
      select: { nameHe: true, stock: true },
    });
    await Promise.allSettled([
      sendOrderConfirmation(result.order),
      sendAdminNewOrder(result.order),
      lowStock.length ? sendAdminLowStock(lowStock) : Promise.resolve(),
    ]);
  }
  return result;
}

/** Looks up an order by id + secret access token (for guest confirmation pages). */
export async function findOrderByToken(orderId: string, token: string) {
  if (!idSchema.safeParse(orderId).success || !token || token.length > 64) return null;
  const order = await db.order.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!order || !safeEqual(order.accessToken, token)) return null;
  return order;
}

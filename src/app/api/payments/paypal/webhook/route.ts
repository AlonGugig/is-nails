import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { markOrderPaid } from "@/lib/orders";
import { paypal, verifyPayPalWebhook } from "@/lib/payments/paypal";
import { idSchema } from "@/lib/validation";

/**
 * PayPal webhook (configure in developer.paypal.com → your app → Webhooks):
 *   CHECKOUT.ORDER.APPROVED, PAYMENT.CAPTURE.COMPLETED, PAYMENT.CAPTURE.REFUNDED
 *
 * Covers customers who approve the payment and close the tab before returning to the site.
 * Security: the signature is verified with PayPal's API, and the event content itself is NOT
 * trusted — we re-read the order from PayPal's API before marking anything as paid.
 */
type WebhookEvent = {
  event_type?: string;
  resource?: {
    id?: string;
    custom_id?: string;
    purchase_units?: { custom_id?: string }[];
    supplementary_data?: { related_ids?: { order_id?: string } };
  };
};

export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (raw.length > 200_000) return NextResponse.json({ ok: false }, { status: 413 });

  let event: WebhookEvent;
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  if (!(await verifyPayPalWebhook(req.headers, event))) {
    console.warn("PayPal webhook: signature verification failed");
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const type = event.event_type ?? "";
  const r = event.resource ?? {};
  const orderId = r.custom_id || r.purchase_units?.[0]?.custom_id;
  const paypalOrderId = type === "CHECKOUT.ORDER.APPROVED" ? r.id : r.supplementary_data?.related_ids?.order_id;
  if (!orderId || !idSchema.safeParse(orderId).success) return NextResponse.json({ ok: true });

  const order = await db.order.findUnique({ where: { id: orderId }, select: { id: true, paymentProvider: true, paymentRef: true, adminNotes: true } });
  if (!order || order.paymentProvider !== "paypal" || !order.paymentRef) return NextResponse.json({ ok: true });
  if (paypalOrderId && paypalOrderId !== order.paymentRef) return NextResponse.json({ ok: true });

  if (type === "CHECKOUT.ORDER.APPROVED" || type === "PAYMENT.CAPTURE.COMPLETED") {
    const result = await paypal.checkPayment!(order.paymentRef); // captures if only approved
    if (result?.paid && result.orderId === order.id && result.amount !== undefined) {
      await markOrderPaid(order.id, { amount: result.amount, transactionId: result.transactionId });
    }
  } else if (type === "PAYMENT.CAPTURE.REFUNDED") {
    await db.order.update({
      where: { id: order.id },
      data: { adminNotes: `${order.adminNotes ?? ""}\nPayPal: refund issued (${new Date().toISOString().slice(0, 10)}).`.trim() },
    });
  }
  return NextResponse.json({ ok: true });
}

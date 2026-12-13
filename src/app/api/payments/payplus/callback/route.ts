import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { markOrderPaid } from "@/lib/orders";
import { parseTransaction, verifyPayPlusSignature } from "@/lib/payments/payplus";
import { idSchema } from "@/lib/validation";

/**
 * Server-to-server payment notification from PayPlus (refURL_callback).
 * This — not the customer's browser redirect — is what marks an order as paid.
 *
 * Security:
 *  1. HMAC signature verified with our secret key (rejects forged requests)
 *  2. Order reference must exist and belong to PayPlus
 *  3. Paid amount must equal the order total (checked in markOrderPaid)
 *  4. Idempotent — repeated callbacks are harmless
 */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (raw.length > 100_000) return NextResponse.json({ ok: false }, { status: 413 });

  if (!verifyPayPlusSignature(raw, req.headers.get("hash"))) {
    console.warn("PayPlus callback: invalid signature");
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const tx = parseTransaction(body);
  if (!tx?.orderId || !idSchema.safeParse(tx.orderId).success) {
    console.warn("PayPlus callback: missing order reference");
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const order = await db.order.findUnique({ where: { id: tx.orderId }, select: { id: true, paymentProvider: true } });
  if (!order || order.paymentProvider !== "payplus") return NextResponse.json({ ok: false }, { status: 404 });

  if (!tx.paid) {
    // Declined/failed attempt — the customer may still retry on the payment page; nothing to do.
    return NextResponse.json({ ok: true });
  }

  if (tx.amount === undefined) {
    console.warn("PayPlus callback: missing amount");
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const result = await markOrderPaid(order.id, { amount: tx.amount, transactionId: tx.transactionId });
  if (!result.ok) console.error("PayPlus callback: could not mark paid", result.reason);
  return NextResponse.json({ ok: result.ok });
}

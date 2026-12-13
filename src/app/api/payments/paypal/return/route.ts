import { NextResponse, type NextRequest } from "next/server";
import { findOrderByToken, markOrderPaid } from "@/lib/orders";
import { paypal } from "@/lib/payments/paypal";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/security";
import { env } from "@/lib/env";
import { isLocale } from "@/i18n/config";

/**
 * The customer comes back here from PayPal after approving the payment.
 * We capture the payment SERVER-SIDE and verify it (status, ILS currency, exact amount, our order id).
 * The redirect itself is never trusted as proof of payment.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const locale = isLocale(sp.get("l")) ? sp.get("l")! : "he";
  const app = env().APP_URL;

  if (!(await rateLimit(`paypal-return:${await clientIp()}`, 30, 600))) {
    return new NextResponse("Too many requests", { status: 429 });
  }

  const order = await findOrderByToken(sp.get("o") ?? "", sp.get("k") ?? "");
  if (!order || order.paymentProvider !== "paypal" || !order.paymentRef) {
    return NextResponse.redirect(`${app}/${locale}`, 303);
  }
  const q = `order=${encodeURIComponent(order.id)}&token=${encodeURIComponent(order.accessToken)}`;

  // PayPal appends its own order id as ?token= — it must match the one we stored
  if (sp.get("token") && sp.get("token") !== order.paymentRef) {
    return NextResponse.redirect(`${app}/${locale}/checkout/failed?${q}`, 303);
  }

  if (order.status === "PENDING" || order.status === "CANCELLED") {
    const result = await paypal.checkPayment!(order.paymentRef);
    if (result?.paid && result.orderId === order.id && result.amount !== undefined) {
      await markOrderPaid(order.id, { amount: result.amount, transactionId: result.transactionId });
    } else if (result && !result.paid) {
      // Declined card / insufficient funds etc. — nothing was charged.
      // (result === null means PayPal couldn't be reached: the success page shows "pending" and checks again.)
      return NextResponse.redirect(`${app}/${locale}/checkout/failed?${q}`, 303);
    }
  }
  return NextResponse.redirect(`${app}/${locale}/checkout/success?${q}`, 303);
}

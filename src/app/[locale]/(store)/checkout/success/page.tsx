import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary } from "@/i18n";
import { fmt, isLocale, loc, type Locale } from "@/i18n/config";
import { findOrderByToken, markOrderPaid } from "@/lib/orders";
import { getProviderByName } from "@/lib/payments";
import { formatPrice } from "@/lib/money";
import { ClearCart } from "@/components/ClearCart";
import { getSettings, trackingLink } from "@/lib/settings";

export const metadata = { robots: { index: false } };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function SuccessPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: SP }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "he";
  const t = getDictionary(locale);
  const sp = await searchParams;
  let order = await findOrderByToken(String(sp.order ?? ""), String(sp.token ?? ""));
  if (!order) notFound();

  // If the customer returned before the provider's server callback arrived, ask the provider directly.
  // We never trust the redirect URL itself as proof of payment.
  if (order.status === "PENDING" && order.paymentRef) {
    const provider = getProviderByName(order.paymentProvider);
    const check = await provider?.checkPayment?.(order.paymentRef);
    if (check?.paid && check.orderId === order.id && check.amount !== undefined) {
      await markOrderPaid(order.id, { amount: check.amount, transactionId: check.transactionId });
      order = (await findOrderByToken(order.id, order.accessToken))!;
    }
  }
  const paid = order.status !== "PENDING" && order.status !== "CANCELLED";
  // Opened from an email link (view=1) → don't empty the visitor's current cart
  const fromCheckout = sp.view !== "1";
  const track = trackingLink(await getSettings(), order.trackingNumber);

  return (
    <div className="container-page max-w-2xl py-16">
      {fromCheckout && <ClearCart />}
      <div className="card p-8 text-center">
        <p className="text-5xl" aria-hidden>{order.status === "SHIPPED" ? "📦" : paid ? "💅" : "⏳"}</p>
        <h1 className="mt-4 text-2xl font-bold">{fromCheckout ? t.success.title : fmt(t.success.orderTitle, { number: order.number })}</h1>
        {fromCheckout && <p className="mt-3 text-muted">{fmt(t.success.text, { number: order.number, email: order.email })}</p>}
        <p className="mt-3">
          <span className="rounded-full bg-sand px-3 py-1 text-sm font-medium">{t.account.status}: {t.status[order.status]}</span>
        </p>
        {order.status === "PENDING" && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{t.success.pending}</p>}
        {order.trackingNumber && (
          <p className="mt-4 text-sm">
            {t.account.tracking}: <b dir="ltr">{order.trackingNumber}</b>
            {track && (
              <a href={track} target="_blank" rel="noopener noreferrer" className="btn-outline ms-3 px-3 py-1 text-xs">{t.success.track}</a>
            )}
          </p>
        )}

        <ul className="mt-8 space-y-2 border-t border-line pt-6 text-start text-sm">
          {order.items.map((i) => (
            <li key={i.id} className="flex justify-between">
              <span>{loc(i, "name", locale)} × {i.quantity}</span>
              <span>{formatPrice(i.unitPrice * i.quantity, locale)}</span>
            </li>
          ))}
          <li className="flex justify-between">
            <span>{t.common.shipping}</span>
            <span>{order.shippingCost ? formatPrice(order.shippingCost, locale) : t.common.free}</span>
          </li>
          <li className="flex justify-between border-t border-line pt-2 font-bold">
            <span>{t.common.total}</span>
            <span>{formatPrice(order.total, locale)}</span>
          </li>
        </ul>
        <Link href={`/${locale}/shop`} className="btn-primary mt-8">{t.success.back}</Link>
      </div>
    </div>
  );
}

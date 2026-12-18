import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { formatPrice } from "@/lib/money";
import { getSettings, trackingLink } from "@/lib/settings";
import { buildReorderPlan, loadOrderProducts } from "@/lib/reorder";
import { getDictionary } from "@/i18n";
import { INTL_LOCALE, fmt, formatDate, isLocale, loc, type Locale } from "@/i18n/config";
import { ReorderButton } from "@/components/ReorderButton";

export const metadata: Metadata = { robots: { index: false } };

export default async function OrderDetailPage({ params }: { params: Promise<{ locale: string; number: string }> }) {
  const { locale: raw, number } = await params;
  const locale: Locale = isLocale(raw) ? raw : "he";
  const t = getDictionary(locale);
  const user = await getCurrentUser();
  if (!user) redirect(`/${locale}/account/login?next=/${locale}/account/orders/${encodeURIComponent(number)}`);

  const n = /^\d{1,9}$/.test(number) ? Number(number) : NaN;
  if (!Number.isInteger(n)) notFound();
  // Only the owner can open an order — the userId in the query makes other people's orders a 404
  const order = await db.order.findFirst({ where: { number: n, userId: user.id }, include: { items: true } });
  if (!order) notFound();

  const [products, settings] = await Promise.all([loadOrderProducts(order.items), getSettings()]);
  const track = trackingLink(settings, order.trackingNumber);
  const canReorder = order.status !== "PENDING" && order.status !== "CANCELLED";

  let country = order.country;
  try {
    country = new Intl.DisplayNames([INTL_LOCALE[locale]], { type: "region" }).of(order.country) ?? order.country;
  } catch {
    /* unknown region code: show the code */
  }
  const service = order.shippingService as keyof typeof t.shipping.services | null;
  const shippingLabel = order.shippingMethod === "PICKUP" ? t.shipping.services.pickup : service && service in t.shipping.services ? t.shipping.services[service] : null;
  const addressLines = [order.address, [order.zip, order.city].filter(Boolean).join(" "), order.region, country].filter(Boolean);

  return (
    <div className="container-page max-w-3xl py-12">
      <Link href={`/${locale}/account`} className="text-sm underline">{t.account.backToAccount}</Link>
      <div className="mt-4 mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{fmt(t.success.orderTitle, { number: order.number })}</h1>
          <p className="text-muted">{formatDate(order.createdAt, locale)}</p>
        </div>
        <span className="rounded-full bg-sand px-3 py-1 text-sm font-medium">{t.status[order.status]}</span>
      </div>

      {order.trackingNumber && (
        <p className="card mb-6 p-5 text-sm">
          {t.account.tracking}: <b dir="ltr">{order.trackingNumber}</b>
          {track && <a href={track} target="_blank" rel="noopener noreferrer" className="btn-outline ms-3 px-3 py-1 text-xs">{t.success.track}</a>}
        </p>
      )}

      <section className="card mb-6 p-5">
        <ul className="divide-y divide-line">
          {order.items.map((i) => {
            const p = i.productId ? products.get(i.productId) : undefined;
            const live = !!p && p.isActive;
            const img = p?.images[0]?.url;
            return (
              <li key={i.id} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                <div className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-sand">
                  {img && <Image src={img} alt="" fill sizes="64px" className="object-cover" />}
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  {live ? (
                    <Link href={`/${locale}/product/${p!.slug}`} className="font-medium hover:underline">{loc(i, "name", locale)}</Link>
                  ) : (
                    <p className="font-medium">{loc(i, "name", locale)}</p>
                  )}
                  <p className="text-muted">
                    {i.quantity} × {formatPrice(i.unitPrice, locale)}
                    {!live && <span className="ms-2 text-xs">· {t.account.unavailableNow}</span>}
                  </p>
                </div>
                <p className="text-sm font-medium">{formatPrice(i.unitPrice * i.quantity, locale)}</p>
              </li>
            );
          })}
        </ul>
        <dl className="mt-4 space-y-1 border-t border-line pt-4 text-sm">
          <div className="flex justify-between"><dt>{t.common.subtotal}</dt><dd>{formatPrice(order.subtotal, locale)}</dd></div>
          {order.discount > 0 && <div className="flex justify-between"><dt>{t.common.discount}</dt><dd>−{formatPrice(order.discount, locale)}</dd></div>}
          <div className="flex justify-between"><dt>{t.common.shipping}</dt><dd>{order.shippingCost ? formatPrice(order.shippingCost, locale) : t.common.free}</dd></div>
          <div className="flex justify-between border-t border-line pt-2 font-bold"><dt>{t.common.total}</dt><dd>{formatPrice(order.total, locale)}</dd></div>
        </dl>
      </section>

      <section className="card mb-6 grid gap-6 p-5 text-sm sm:grid-cols-2">
        <div>
          <h2 className="mb-1 font-semibold">{t.account.shippingMethod}</h2>
          <p className="text-muted">{shippingLabel ?? "—"}</p>
        </div>
        {order.shippingMethod !== "PICKUP" && (
          <div>
            <h2 className="mb-1 font-semibold">{t.account.shippingAddress}</h2>
            <p className="text-muted">
              {order.customerName}
              {addressLines.map((l, idx) => <span key={idx}><br />{l}</span>)}
            </p>
          </div>
        )}
      </section>

      {canReorder && <ReorderButton plan={buildReorderPlan(order.items, products)} />}
    </div>
  );
}

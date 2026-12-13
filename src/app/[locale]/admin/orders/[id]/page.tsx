import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/money";
import { getDictionary } from "@/i18n";
import { loc } from "@/i18n/config";
import { countryName } from "@/lib/countries";
import { getSettings, trackingLink } from "@/lib/settings";
import { adminLocale, dateFmt, STATUS_COLORS } from "../../_util";
import { OrderForm } from "../../forms";

export default async function AdminOrder({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const locale = await adminLocale(params);
  const { id } = await params;
  const t = getDictionary(locale);
  const o = await db.order.findUnique({ where: { id: id.slice(0, 40) }, include: { items: true } });
  if (!o) notFound();
  const track = trackingLink(await getSettings(), o.trackingNumber);
  const serviceId = o.shippingMethod === "PICKUP" ? "pickup" : o.shippingService;
  const serviceName = serviceId && serviceId in t.shipping.services ? t.shipping.services[serviceId as keyof typeof t.shipping.services] : "—";

  return (
    <div className="max-w-5xl space-y-6">
      <Link href={`/${locale}/admin/orders`} className="text-sm underline">{t.common.back}</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">{t.account.order} #{o.number}</h1>
        <span className={`rounded-full px-3 py-1 text-xs ${STATUS_COLORS[o.status]}`}>{t.status[o.status]}</span>
        <span className="text-sm text-muted">{dateFmt(o.createdAt, locale)}</span>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="card p-6">
            <h2 className="mb-3 font-semibold">{t.admin.items}</h2>
            <ul className="divide-y divide-line text-sm">
              {o.items.map((i) => (
                <li key={i.id} className="flex justify-between py-2">
                  <span>
                    {i.productId ? (
                      <Link href={`/${locale}/admin/products/${i.productId}`} className="underline">{loc(i, "name", locale)}</Link>
                    ) : (
                      loc(i, "name", locale)
                    )}{" "}
                    × {i.quantity}
                  </span>
                  <span>{formatPrice(i.unitPrice * i.quantity, locale)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-1 border-t border-line pt-4 text-sm">
              <div className="flex justify-between"><dt>{t.common.subtotal}</dt><dd>{formatPrice(o.subtotal, locale)}</dd></div>
              {o.discount > 0 && (
                <div className="flex justify-between"><dt>{t.common.discount} ({o.couponCode})</dt><dd>-{formatPrice(o.discount, locale)}</dd></div>
              )}
              <div className="flex justify-between"><dt>{t.common.shipping}</dt><dd>{formatPrice(o.shippingCost, locale)}</dd></div>
              <div className="flex justify-between text-base font-bold"><dt>{t.common.total}</dt><dd>{formatPrice(o.total, locale)}</dd></div>
            </dl>
          </section>

          <section className="card grid gap-6 p-6 text-sm sm:grid-cols-2">
            <div>
              <h2 className="mb-2 font-semibold">{t.admin.customer}</h2>
              <p>{o.customerName}</p>
              <p><a href={`mailto:${o.email}`} className="underline">{o.email}</a></p>
              <p dir="ltr" className="text-start"><a href={`tel:${o.phone}`} className="underline">{o.phone}</a></p>
            </div>
            <div>
              <h2 className="mb-2 font-semibold">{t.admin.shipTo}</h2>
              {o.shippingMethod === "PICKUP" ? (
                <p>{t.shipping.services.pickup}</p>
              ) : (
                <p>
                  {o.customerName}<br />{o.address}<br />{[o.city, o.region, o.zip].filter(Boolean).join(", ")}<br />
                  <b>{countryName(o.country, locale)} ({o.country})</b>
                </p>
              )}
              <p className="mt-2 text-muted">{t.admin.shippingService}: {serviceName}</p>
              <p className="text-muted">{t.admin.packageWeight}: {o.weightGrams} g</p>
              {o.trackingNumber && (
                <p className="mt-1">
                  {t.admin.trackingNumber}: <span dir="ltr">{o.trackingNumber}</span>
                  {track && <> · <a href={track} target="_blank" rel="noopener noreferrer" className="underline">{t.success.track}</a></>}
                </p>
              )}
              {o.country !== "IL" && o.shippingMethod !== "PICKUP" && (
                <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">{t.admin.customsNote}</p>
              )}
            </div>
            {o.notes && (
              <div className="sm:col-span-2">
                <h2 className="mb-2 font-semibold">{t.checkout.notes}</h2>
                <p className="whitespace-pre-line">{o.notes}</p>
              </div>
            )}
            <div className="text-xs text-muted sm:col-span-2">
              {t.admin.language}: {o.locale.toUpperCase()} · {t.admin.paymentRef}: {o.paymentProvider} · {o.transactionId ?? o.paymentRef ?? "—"}
              {o.paidAt && ` · ${dateFmt(o.paidAt, locale)}`}
            </div>
          </section>
        </div>
        <OrderForm order={{ id: o.id, status: o.status, trackingNumber: o.trackingNumber, adminNotes: o.adminNotes }} />
      </div>
    </div>
  );
}

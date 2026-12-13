import Link from "next/link";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/money";
import { releaseExpiredOrders } from "@/lib/orders";
import { LOW_STOCK_THRESHOLD } from "@/lib/constants";
import { getDictionary } from "@/i18n";
import { loc } from "@/i18n/config";
import { adminLocale, dateFmt, STATUS_COLORS } from "./_util";
import { getCurrentUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

const PAID_STATUSES = ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"] as const;

export default async function Dashboard({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await adminLocale(params);
  const t = getDictionary(locale);
  await releaseExpiredOrders();

  // "Today" in Israel time
  const nowIL = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jerusalem" }));
  const startOfToday = new Date(Date.now() - (nowIL.getHours() * 3600 + nowIL.getMinutes() * 60 + nowIL.getSeconds()) * 1000);
  const days30 = new Date(Date.now() - 30 * 86_400_000);

  const [user, settings] = await Promise.all([getCurrentUser(), getSettings()]);
  const me = user ? await db.user.findUnique({ where: { id: user.id }, select: { totpEnabled: true } }) : null;
  const banners = [
    ...(me && !me.totpEnabled ? [{ text: t.admin.twoFactorRecommend, href: `/${locale}/admin/security` }] : []),
    ...(settings.shippingRatesReviewed !== "true" ? [{ text: t.admin.ratesReviewBanner, href: `/${locale}/admin/shipping` }] : []),
  ];

  const [today, month, toHandle, lowStock, unread, recent] = await Promise.all([
    db.order.aggregate({ _sum: { total: true }, where: { status: { in: [...PAID_STATUSES] }, paidAt: { gte: startOfToday } } }),
    db.order.aggregate({ _sum: { total: true }, _count: true, where: { status: { in: [...PAID_STATUSES] }, paidAt: { gte: days30 } } }),
    db.order.count({ where: { status: { in: ["PAID", "PROCESSING"] } } }),
    db.product.findMany({ where: { isActive: true, stock: { lte: LOW_STOCK_THRESHOLD } }, orderBy: { stock: "asc" }, take: 10 }),
    db.contactMessage.count({ where: { isRead: false } }),
    db.order.findMany({ where: { status: { not: "PENDING" } }, orderBy: { createdAt: "desc" }, take: 8 }),
  ]);

  const stats = [
    { label: t.admin.revenueToday, value: formatPrice(today._sum.total ?? 0, locale) },
    { label: t.admin.revenue30, value: formatPrice(month._sum.total ?? 0, locale), sub: `${month._count} ${t.admin.orders}` },
    { label: t.admin.toShip, value: String(toHandle), href: `/${locale}/admin/orders?status=PAID` },
    { label: t.admin.unread, value: String(unread), href: `/${locale}/admin/messages` },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t.admin.dashboard}</h1>
        <Link href={`/${locale}/admin/products/new`} className="btn-primary">+ {t.admin.newProduct}</Link>
      </div>
      {banners.map((b) => (
        <Link key={b.href} href={b.href} className="block rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-medium text-amber-900 hover:bg-amber-100">
          ⚠ {b.text} →
        </Link>
      ))}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => {
          const inner = (
            <>
              <p className="text-sm text-muted">{s.label}</p>
              <p className="mt-1 text-2xl font-bold">{s.value}</p>
              {s.sub && <p className="text-xs text-muted">{s.sub}</p>}
            </>
          );
          return s.href ? (
            <Link key={s.label} href={s.href} className="card p-5 hover:border-ink">{inner}</Link>
          ) : (
            <div key={s.label} className="card p-5">{inner}</div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card overflow-hidden lg:col-span-2">
          <h2 className="border-b border-line p-4 font-semibold">{t.admin.recentOrders}</h2>
          {recent.length === 0 ? (
            <p className="p-4 text-sm text-muted">{t.admin.empty}</p>
          ) : (
            <ul className="divide-y divide-line">
              {recent.map((o) => (
                <li key={o.id}>
                  <Link href={`/${locale}/admin/orders/${o.id}`} className="grid grid-cols-2 gap-2 p-4 text-sm hover:bg-sand/50 sm:grid-cols-4 sm:items-center">
                    <span className="font-medium">#{o.number} · {o.customerName}</span>
                    <span className="text-muted">{dateFmt(o.createdAt, locale)}</span>
                    <span><span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_COLORS[o.status]}`}>{t.status[o.status]}</span></span>
                    <span className="font-semibold sm:text-end">{formatPrice(o.total, locale)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card overflow-hidden">
          <h2 className="border-b border-line p-4 font-semibold">{t.admin.lowStockList}</h2>
          {lowStock.length === 0 ? (
            <p className="p-4 text-sm text-muted">✓</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {lowStock.map((p) => (
                <li key={p.id}>
                  <Link href={`/${locale}/admin/products/${p.id}`} className="flex justify-between p-3 hover:bg-sand/50">
                    <span>{loc(p, "name", locale)}</span>
                    <span className={p.stock <= 0 ? "font-bold text-sale" : "text-muted"}>{p.stock}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

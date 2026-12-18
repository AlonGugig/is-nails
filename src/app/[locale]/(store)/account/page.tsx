import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { formatPrice } from "@/lib/money";
import { getDictionary } from "@/i18n";
import { fmt, formatDate, isLocale, loc, type Locale } from "@/i18n/config";
import { buildReorderPlan, loadOrderProducts } from "@/lib/reorder";
import { ReorderButton } from "@/components/ReorderButton";
import { logout } from "./actions";

export const metadata: Metadata = { robots: { index: false } };

export default async function AccountPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "he";
  const t = getDictionary(locale);
  const user = await getCurrentUser();
  if (!user) redirect(`/${locale}/account/login?next=/${locale}/account`);

  // Full history (including cancelled/refunded), newest first
  const orders = await db.order.findMany({
    where: { userId: user.id },
    include: { items: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const products = await loadOrderProducts(orders.flatMap((o) => o.items));

  return (
    <div className="container-page max-w-4xl py-12">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{t.account.title}</h1>
          <p className="text-muted">{fmt(t.account.hello, { name: user.name })} · {user.email}</p>
        </div>
        <div className="flex gap-2">
          {user.role === "ADMIN" && <Link href={`/${locale}/admin`} className="btn-brand">{t.nav.admin}</Link>}
          <form action={logout}>
            <input type="hidden" name="locale" value={locale} />
            <button type="submit" className="btn-outline">{t.nav.logout}</button>
          </form>
        </div>
      </div>

      <h2 className="mb-1 text-xl font-semibold">{t.account.orders}</h2>
      <p className="mb-4 text-sm text-muted">{t.account.ordersIntro}</p>
      {orders.length === 0 ? (
        <p className="card p-6 text-muted">{t.account.noOrders}</p>
      ) : (
        <ul className="space-y-4">
          {orders.map((o) => {
            // Re-ordering only makes sense for orders that were actually placed and not cancelled
            const canReorder = o.status !== "PENDING" && o.status !== "CANCELLED";
            return (
              <li key={o.id} className="card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{t.account.order} #{o.number}</p>
                  <span className="rounded-full bg-sand px-3 py-1 text-xs font-medium">{t.status[o.status]}</span>
                </div>
                <p className="mt-1 text-sm text-muted">
                  {formatDate(o.createdAt, locale)} · {formatPrice(o.total, locale)}
                </p>
                <p className="mt-2 text-sm">{o.items.map((i) => `${loc(i, "name", locale)} × ${i.quantity}`).join(", ")}</p>
                {o.trackingNumber && <p className="mt-2 text-sm">{t.account.tracking}: <span dir="ltr">{o.trackingNumber}</span></p>}
                <div className="mt-4 flex flex-wrap items-start gap-3">
                  <Link href={`/${locale}/account/orders/${o.number}`} className="btn-outline">{t.account.viewOrder}</Link>
                  {canReorder && <ReorderButton plan={buildReorderPlan(o.items, products)} className="btn-primary" />}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

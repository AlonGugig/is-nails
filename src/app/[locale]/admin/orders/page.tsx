import Link from "next/link";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/money";
import { releaseExpiredOrders } from "@/lib/orders";
import { getDictionary } from "@/i18n";
import { Pagination } from "@/components/Pagination";
import { adminLocale, dateFmt, STATUS_COLORS } from "../_util";
import type { OrderStatus } from "@/generated/prisma/client";

const STATUSES: OrderStatus[] = ["PAID", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED", "PENDING"];
const PER_PAGE = 30;

export default async function AdminOrders({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ status?: string; q?: string; page?: string }>;
}) {
  const locale = await adminLocale(params);
  const t = getDictionary(locale);
  await releaseExpiredOrders();
  const sp = await searchParams;
  const status = STATUSES.find((s) => s === sp.status);
  const q = String(sp.q ?? "").slice(0, 100).trim();
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  const num = Number(q.replace("#", ""));

  const where = {
    // Unpaid (PENDING) orders are hidden unless explicitly filtered
    status: status ?? { notIn: ["PENDING", "CANCELLED"] as OrderStatus[] },
    ...(q && {
      OR: [
        ...(Number.isInteger(num) && num > 0 ? [{ number: num }] : []),
        { email: { contains: q, mode: "insensitive" as const } },
        { customerName: { contains: q, mode: "insensitive" as const } },
        { phone: { contains: q } },
      ],
    }),
  };
  const [total, orders] = await Promise.all([
    db.order.count({ where }),
    db.order.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE }),
  ]);

  const href = (p: number) => {
    const u = new URLSearchParams();
    if (status) u.set("status", status);
    if (q) u.set("q", q);
    if (p > 1) u.set("page", String(p));
    return `/${locale}/admin/orders?${u}`;
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t.admin.orders}</h1>
      <form className="flex flex-wrap gap-2">
        <select name="status" defaultValue={status ?? ""} className="input w-auto">
          <option value="">{t.admin.filterAll}</option>
          {STATUSES.map((s) => <option key={s} value={s}>{t.status[s]}</option>)}
        </select>
        <input name="q" type="search" defaultValue={q} placeholder="# / email / phone" className="input max-w-xs" />
        <button className="btn-outline">{t.shop.apply}</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-line bg-sand/50">
            <tr>
              <th className="p-3 text-start">#</th>
              <th className="p-3 text-start">{t.account.date}</th>
              <th className="p-3 text-start">{t.admin.customer}</th>
              <th className="p-3 text-start">{t.account.status}</th>
              <th className="p-3 text-start">{t.common.total}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {orders.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-muted">{t.admin.empty}</td></tr>}
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-sand/40">
                <td className="p-3 font-medium">
                  <Link href={`/${locale}/admin/orders/${o.id}`} className="underline">#{o.number}</Link>
                </td>
                <td className="whitespace-nowrap p-3 text-muted">{dateFmt(o.createdAt, locale)}</td>
                <td className="p-3">{o.customerName}<br /><span className="text-xs text-muted">{o.email}</span></td>
                <td className="p-3"><span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_COLORS[o.status]}`}>{t.status[o.status]}</span></td>
                <td className="whitespace-nowrap p-3 font-semibold">{formatPrice(o.total, locale)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} totalPages={Math.max(1, Math.ceil(total / PER_PAGE))} makeHref={href} t={t} />
    </div>
  );
}

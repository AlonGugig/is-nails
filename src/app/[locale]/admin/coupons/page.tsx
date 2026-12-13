import { db } from "@/lib/db";
import { formatPrice } from "@/lib/money";
import { getDictionary } from "@/i18n";
import { formatDate } from "@/i18n/config";
import { adminLocale } from "../_util";
import { CouponForm } from "../forms";
import { ConfirmButton } from "../components";
import { deleteCoupon, toggleCoupon } from "../actions";

export default async function AdminCoupons({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await adminLocale(params);
  const t = getDictionary(locale);
  const coupons = await db.coupon.findMany({ orderBy: { createdAt: "desc" } });

  return (
    <div className="max-w-5xl space-y-6">
      <h1 className="text-2xl font-bold">{t.admin.coupons}</h1>
      <h2 className="font-semibold">{t.admin.newCoupon}</h2>
      <CouponForm />
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-line bg-sand/50">
            <tr>
              <th className="p-3 text-start">{t.admin.code}</th>
              <th className="p-3 text-start">{t.admin.value}</th>
              <th className="p-3 text-start">{t.admin.used}</th>
              <th className="p-3 text-start">{t.admin.expiresAt}</th>
              <th className="p-3"><span className="sr-only">{t.common.actions}</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {coupons.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-muted">{t.admin.empty}</td></tr>}
            {coupons.map((c) => (
              <tr key={c.id} className={c.isActive ? "" : "opacity-50"}>
                <td className="p-3 font-mono font-semibold" dir="ltr">{c.code}</td>
                <td className="p-3">
                  {c.type === "PERCENT" ? `${c.value}%` : formatPrice(c.value, locale)}
                  {c.minSubtotal > 0 && <span className="text-xs text-muted"> (≥ {formatPrice(c.minSubtotal, locale)})</span>}
                </td>
                <td className="p-3">{c.usedCount}{c.maxUses ? ` / ${c.maxUses}` : ""}</td>
                <td className="p-3">{c.expiresAt ? formatDate(c.expiresAt, locale) : "—"}</td>
                <td className="flex justify-end gap-2 p-3">
                  <form action={toggleCoupon}>
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="locale" value={locale} />
                    <button className="btn-outline px-3 py-1.5 text-xs">{c.isActive ? "⏸" : "▶"}</button>
                  </form>
                  <form action={deleteCoupon}>
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="locale" value={locale} />
                    <ConfirmButton className="btn-danger px-3 py-1.5 text-xs">{t.common.delete}</ConfirmButton>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

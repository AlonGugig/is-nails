import Link from "next/link";
import Image from "next/image";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/money";
import { getDictionary } from "@/i18n";
import { fmt, loc } from "@/i18n/config";
import { adminLocale } from "../_util";

export default async function AdminProducts({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; saved?: string }>;
}) {
  const locale = await adminLocale(params);
  const t = getDictionary(locale);
  const { q = "", saved } = await searchParams;
  const query = String(q).slice(0, 100).trim();
  const products = await db.product.findMany({
    where: query
      ? { OR: [{ nameHe: { contains: query, mode: "insensitive" } }, { nameEn: { contains: query, mode: "insensitive" } }, { sku: { contains: query } }] }
      : undefined,
    include: { category: true, images: { take: 1, orderBy: { sortOrder: "asc" } } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">
          {t.admin.products} <span className="text-base font-normal text-muted">({fmt(t.admin.productsCount, { n: products.length })})</span>
        </h1>
        <Link href={`/${locale}/admin/products/new`} className="btn-primary">+ {t.admin.newProduct}</Link>
      </div>
      {saved && <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-ok">{t.admin.saved}</p>}
      <form className="flex gap-2">
        <input name="q" defaultValue={query} placeholder={t.common.searchPlaceholder} className="input max-w-xs" type="search" />
        <button className="btn-outline">{t.common.search}</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-line bg-sand/50">
            <tr>
              <th className="p-3 text-start">{t.admin.image}</th>
              <th className="p-3 text-start">{t.admin.nameHe}</th>
              <th className="p-3 text-start">{t.admin.category}</th>
              <th className="p-3 text-start">{t.common.price}</th>
              <th className="p-3 text-start">{t.admin.stock}</th>
              <th className="p-3"><span className="sr-only">{t.common.actions}</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {products.length === 0 && (
              <tr><td colSpan={6} className="p-6 text-center text-muted">{t.admin.empty}</td></tr>
            )}
            {products.map((p) => (
              <tr key={p.id} className={p.isActive ? "" : "opacity-60"}>
                <td className="p-3">
                  <div className="relative size-12 overflow-hidden rounded bg-sand">
                    {p.images[0] && <Image src={p.images[0].url} alt="" fill sizes="48px" className="object-cover" />}
                  </div>
                </td>
                <td className="p-3">
                  <p className="font-medium">{loc(p, "name", locale)}</p>
                  <p className="text-xs text-muted">
                    {!p.isActive && <span className="me-2 rounded bg-gray-200 px-1">{t.admin.hidden}</span>}
                    {p.isFeatured && <span className="me-2">★</span>}
                    {p.sku}
                  </p>
                </td>
                <td className="p-3">{p.category ? loc(p.category, "name", locale) : "—"}</td>
                <td className="whitespace-nowrap p-3">
                  {formatPrice(p.salePrice ?? p.price, locale)}
                  {p.salePrice != null && <s className="ms-1 text-xs text-muted">{formatPrice(p.price, locale)}</s>}
                </td>
                <td className={`p-3 ${p.stock <= 0 ? "font-bold text-sale" : ""}`}>{p.stock}</td>
                <td className="p-3 text-end">
                  <Link href={`/${locale}/admin/products/${p.id}`} className="btn-outline px-3 py-1.5 text-xs">{t.common.edit}</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

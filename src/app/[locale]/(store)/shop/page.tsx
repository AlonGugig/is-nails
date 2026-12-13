import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { shekelsToAgorot } from "@/lib/money";
import { PRODUCTS_PER_PAGE } from "@/lib/constants";
import { getDictionary } from "@/i18n";
import { fmt, isLocale, loc, type Locale } from "@/i18n/config";
import { ProductCard, cardProductSelect } from "@/components/ProductCard";
import { Pagination } from "@/components/Pagination";
import type { Prisma } from "@/generated/prisma/client";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.slice(0, 100);

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: getDictionary(isLocale(locale) ? locale : "he").shop.title };
}

export default async function ShopPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SP> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "he";
  const t = getDictionary(locale);
  const sp = await searchParams;

  const q = one(sp.q)?.trim() ?? "";
  const categorySlug = one(sp.category) ?? "";
  const sort = one(sp.sort) ?? "newest";
  const onSale = one(sp.sale) === "1";
  const min = shekelsToAgorot(one(sp.min) ?? "");
  const max = shekelsToAgorot(one(sp.max) ?? "");
  const page = Math.max(1, Math.min(1000, parseInt(one(sp.page) ?? "1", 10) || 1));

  const categories = await db.category.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { nameHe: "asc" }],
    select: { id: true, slug: true, nameHe: true, nameEn: true, nameEs: true, nameRu: true, parentId: true },
  });
  const current = categories.find((c) => c.slug === categorySlug);
  // Include products of sub-categories too
  const categoryIds = current ? [current.id, ...categories.filter((c) => c.parentId === current.id).map((c) => c.id)] : undefined;

  const where: Prisma.ProductWhereInput = {
    isActive: true,
    ...(categoryIds && { categoryId: { in: categoryIds } }),
    ...(q && {
      OR: [
        { nameHe: { contains: q, mode: "insensitive" } },
        { nameEn: { contains: q, mode: "insensitive" } },
        { descriptionHe: { contains: q, mode: "insensitive" } },
        { descriptionEn: { contains: q, mode: "insensitive" } },
        { nameEs: { contains: q, mode: "insensitive" } },
        { nameRu: { contains: q, mode: "insensitive" } },
        { sku: { equals: q } },
      ],
    }),
    ...(onSale && { salePrice: { not: null } }),
    ...((Number.isFinite(min) || Number.isFinite(max)) && {
      price: { ...(Number.isFinite(min) && { gte: min }), ...(Number.isFinite(max) && { lte: max }) },
    }),
  };

  const orderBy: Prisma.ProductOrderByWithRelationInput =
    sort === "price_asc" ? { price: "asc" } : sort === "price_desc" ? { price: "desc" } : sort === "name" ? { [locale === "he" ? "nameHe" : "nameEn"]: "asc" } : { createdAt: "desc" };

  const [total, products] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({ where, orderBy, select: cardProductSelect, skip: (page - 1) * PRODUCTS_PER_PAGE, take: PRODUCTS_PER_PAGE }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / PRODUCTS_PER_PAGE));

  const makeHref = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (categorySlug) params.set("category", categorySlug);
    if (sort !== "newest") params.set("sort", sort);
    if (onSale) params.set("sale", "1");
    if (one(sp.min)) params.set("min", one(sp.min)!);
    if (one(sp.max)) params.set("max", one(sp.max)!);
    if (p > 1) params.set("page", String(p));
    const s = params.toString();
    return `/${locale}/shop${s ? `?${s}` : ""}`;
  };

  return (
    <div className="container-page py-10">
      <h1 className="mb-6 text-3xl font-bold">{current ? loc(current, "name", locale) : t.shop.title}</h1>

      <div className="mb-6 flex flex-wrap gap-2">
        <Link href={`/${locale}/shop`} className={`rounded-full border px-4 py-1.5 text-sm ${!current ? "border-ink bg-ink text-white" : "border-line bg-white hover:bg-sand"}`}>
          {t.common.all}
        </Link>
        {categories.filter((c) => !c.parentId).map((c) => (
          <Link
            key={c.id}
            href={`/${locale}/shop?category=${c.slug}`}
            className={`rounded-full border px-4 py-1.5 text-sm ${current?.id === c.id ? "border-ink bg-ink text-white" : "border-line bg-white hover:bg-sand"}`}
          >
            {loc(c, "name", locale)}
          </Link>
        ))}
      </div>

      <form className="card mb-8 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end" action={`/${locale}/shop`}>
        {categorySlug && <input type="hidden" name="category" value={categorySlug} />}
        <div className="lg:col-span-2">
          <label htmlFor="q" className="label">{t.common.search}</label>
          <input id="q" name="q" type="search" defaultValue={q} placeholder={t.common.searchPlaceholder} className="input" maxLength={100} />
        </div>
        <div>
          <label htmlFor="sort" className="label">{t.shop.sort}</label>
          <select id="sort" name="sort" defaultValue={sort} className="input">
            <option value="newest">{t.shop.sortNewest}</option>
            <option value="price_asc">{t.shop.sortPriceAsc}</option>
            <option value="price_desc">{t.shop.sortPriceDesc}</option>
            <option value="name">{t.shop.sortName}</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="min" className="label">{t.shop.minPrice}</label>
            <input id="min" name="min" type="number" min={0} step="1" inputMode="numeric" defaultValue={one(sp.min)} className="input" />
          </div>
          <div>
            <label htmlFor="max" className="label">{t.shop.maxPrice}</label>
            <input id="max" name="max" type="number" min={0} step="1" inputMode="numeric" defaultValue={one(sp.max)} className="input" />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="sale" value="1" defaultChecked={onSale} className="size-4 accent-brand" />
          {t.shop.onSale}
        </label>
        <div className="flex gap-2">
          <button type="submit" className="btn-primary flex-1">{t.shop.apply}</button>
          <Link href={`/${locale}/shop`} className="btn-outline">{t.shop.clear}</Link>
        </div>
      </form>

      <p className="mb-4 text-sm text-muted" aria-live="polite">{fmt(t.shop.results, { n: total })}</p>

      {products.length === 0 ? (
        <p className="py-16 text-center text-muted">{t.common.noResults}</p>
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
          {products.map((p) => <ProductCard key={p.slug} product={p} locale={locale} />)}
        </div>
      )}
      <Pagination page={page} totalPages={totalPages} makeHref={makeHref} t={t} />
    </div>
  );
}

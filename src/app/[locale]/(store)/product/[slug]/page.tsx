import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/db";
import { unitPrice } from "@/lib/orders";
import { getDictionary } from "@/i18n";
import { isLocale, loc, type Locale } from "@/i18n/config";
import { AddToCart } from "@/components/AddToCart";
import { ProductGallery } from "@/components/ProductGallery";
import { PriceTag, ProductCard, cardProductSelect } from "@/components/ProductCard";

type Params = Promise<{ locale: string; slug: string }>;

const getProduct = cache((slug: string) =>
  db.product.findFirst({
    where: { slug, isActive: true },
    include: { images: { orderBy: { sortOrder: "asc" } }, category: true },
  }),
);

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale: Locale = isLocale(raw) ? raw : "he";
  const p = await getProduct(slug);
  if (!p) return {};
  const description = loc(p, "description", locale).slice(0, 160);
  return {
    title: loc(p, "name", locale),
    description,
    alternates: { canonical: `/${locale}/product/${p.slug}`, languages: { he: `/he/product/${p.slug}`, en: `/en/product/${p.slug}` } },
    openGraph: { title: loc(p, "name", locale), description, images: p.images[0] ? [p.images[0].url] : [] },
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { locale: raw, slug } = await params;
  const locale: Locale = isLocale(raw) ? raw : "he";
  const t = getDictionary(locale);
  const p = await getProduct(slug);
  if (!p) notFound();

  const name = loc(p, "name", locale);
  const description = loc(p, "description", locale);
  const related = p.categoryId
    ? await db.product.findMany({
        where: { isActive: true, categoryId: p.categoryId, id: { not: p.id } },
        select: cardProductSelect,
        take: 4,
        orderBy: { createdAt: "desc" },
      })
    : [];

  // Structured data so Google can show price & availability in search results
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    description,
    sku: p.sku ?? undefined,
    image: p.images.map((i) => i.url),
    offers: {
      "@type": "Offer",
      priceCurrency: "ILS",
      price: (unitPrice(p) / 100).toFixed(2),
      availability: p.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };

  return (
    <div className="container-page py-10">
      <script
        type="application/ld+json"
        nonce={nonce}
        // JSON.stringify + escaping "<" prevents breaking out of the script tag
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <nav className="mb-6 text-sm text-muted" aria-label="breadcrumb">
        <Link href={`/${locale}/shop`} className="hover:underline">{t.nav.shop}</Link>
        {p.category && (
          <>
            {" / "}
            <Link href={`/${locale}/shop?category=${p.category.slug}`} className="hover:underline">{loc(p.category, "name", locale)}</Link>
          </>
        )}
      </nav>

      <div className="grid gap-10 md:grid-cols-2">
        <ProductGallery images={p.images.map((i) => i.url)} alt={name} />
        <div>
          <h1 className="text-3xl font-bold">{name}</h1>
          <div className="mt-3">
            <PriceTag price={p.price} salePrice={p.salePrice} locale={locale} large />
            <p className="mt-1 text-xs text-muted">{t.common.vatIncluded}</p>
          </div>
          <div className="mt-6">
            <AddToCart
              product={{
                productId: p.id,
                slug: p.slug,
                nameHe: p.nameHe,
                nameEn: p.nameEn,
                nameEs: p.nameEs,
                nameRu: p.nameRu,
                weightGrams: p.weightGrams,
                price: unitPrice(p),
                image: p.images[0]?.url ?? null,
                stock: p.stock,
              }}
            />
          </div>
          {description && (
            <div className="mt-8">
              <h2 className="mb-2 font-semibold">{t.product.description}</h2>
              <div className="whitespace-pre-line leading-7 text-ink/90">{description}</div>
            </div>
          )}
          {p.sku && <p className="mt-6 text-xs text-muted">{t.product.sku}: {p.sku}</p>}
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-6 text-2xl font-bold">{t.product.related}</h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4">
            {related.map((r) => <ProductCard key={r.slug} product={r} locale={locale} />)}
          </div>
        </section>
      )}
    </div>
  );
}

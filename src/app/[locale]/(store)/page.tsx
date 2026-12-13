import Link from "next/link";
import Image from "next/image";
import { db } from "@/lib/db";
import { getSettings, shippingConfig } from "@/lib/settings";
import { formatPrice } from "@/lib/money";
import { getDictionary } from "@/i18n";
import { fmt, isLocale, loc, type Locale } from "@/i18n/config";
import { ProductCard, cardProductSelect } from "@/components/ProductCard";
import { ChatIcon, ImageIcon, LockIcon, TruckIcon } from "@/components/Icons";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "he";
  const t = getDictionary(locale);

  const [featured, newest, categories, settings] = await Promise.all([
    db.product.findMany({ where: { isActive: true, isFeatured: true }, select: cardProductSelect, orderBy: { updatedAt: "desc" }, take: 8 }),
    db.product.findMany({ where: { isActive: true }, select: cardProductSelect, orderBy: { createdAt: "desc" }, take: 8 }),
    db.category.findMany({ where: { isActive: true, parentId: null }, orderBy: [{ sortOrder: "asc" }, { nameHe: "asc" }], take: 8 }),
    getSettings(),
  ]);
  const cfg = shippingConfig(settings);

  return (
    <>
      <section className="container-page flex flex-col items-center gap-5 pt-8 pb-6 text-center sm:pt-12">
        <Image
          src="/brand/logo.webp"
          alt={settings.storeName}
          width={800}
          height={791}
          priority
          sizes="(max-width: 640px) 70vw, 340px"
          className="h-auto w-[70vw] max-w-[340px] drop-shadow-sm"
        />
        <h1 className="max-w-2xl text-3xl font-bold leading-tight sm:text-5xl">{t.home.heroTitle}</h1>
        <p className="max-w-xl text-lg text-muted">{t.home.heroSubtitle}</p>
        <Link href={`/${locale}/shop`} className="btn-brand rounded-full px-10 py-3 text-base">{t.home.heroCta}</Link>
      </section>

      <section className="container-page grid gap-6 py-10 sm:grid-cols-3">
        {[
          {
            icon: <TruckIcon />,
            title: t.home.perkShippingTitle,
            text: cfg.freeShippingIL > 0 ? fmt(t.home.perkShippingFree, { amount: formatPrice(cfg.freeShippingIL, locale) }) : t.home.perkShippingText,
          },
          { icon: <LockIcon />, title: t.home.perkSecureTitle, text: t.home.perkSecureText },
          { icon: <ChatIcon />, title: t.home.perkSupportTitle, text: t.home.perkSupportText },
        ].map((p) => (
          <div key={p.title} className="flex items-start gap-4">
            <span className="rounded-full bg-sand p-3 text-brand">{p.icon}</span>
            <div>
              <p className="font-semibold">{p.title}</p>
              <p className="text-sm text-muted">{p.text}</p>
            </div>
          </div>
        ))}
      </section>

      {categories.length > 0 && (
        <section className="container-page py-8">
          <h2 className="mb-6 text-2xl font-bold">{t.home.categories}</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {categories.map((c) => (
              <Link key={c.id} href={`/${locale}/shop?category=${c.slug}`} className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-sand">
                {c.image ? (
                  <Image src={c.image} alt="" fill sizes="(max-width: 640px) 50vw, 25vw" className="object-cover transition duration-300 group-hover:scale-105" />
                ) : (
                  <div className="flex size-full items-center justify-center text-muted/40"><ImageIcon /></div>
                )}
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-3 font-semibold text-white">
                  {loc(c, "name", locale)}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {featured.length > 0 && (
        <section className="container-page py-8">
          <h2 className="mb-6 text-2xl font-bold">{t.home.featured}</h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
            {featured.map((p) => <ProductCard key={p.slug} product={p} locale={locale} />)}
          </div>
        </section>
      )}

      <section className="container-page py-8">
        <div className="mb-6 flex items-end justify-between">
          <h2 className="text-2xl font-bold">{t.home.newArrivals}</h2>
          <Link href={`/${locale}/shop`} className="text-sm font-medium underline">{t.common.viewAll}</Link>
        </div>
        {newest.length === 0 ? (
          <p className="text-muted">{t.common.noResults}</p>
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
            {newest.map((p) => <ProductCard key={p.slug} product={p} locale={locale} />)}
          </div>
        )}
      </section>
    </>
  );
}

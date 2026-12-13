import Link from "next/link";
import Image from "next/image";
import { formatPrice } from "@/lib/money";
import { getDictionary } from "@/i18n";
import { loc, type Locale } from "@/i18n/config";
import { ImageIcon } from "./Icons";

export type CardProduct = {
  slug: string;
  nameHe: string;
  nameEn: string;
  nameEs: string;
  nameRu: string;
  price: number;
  salePrice: number | null;
  stock: number;
  images: { url: string }[];
};

export function ProductImageBox({ src, alt, sizes, priority }: { src?: string; alt: string; sizes: string; priority?: boolean }) {
  if (!src) {
    return (
      <div className="flex size-full items-center justify-center bg-sand text-muted/50" role="img" aria-label={alt}>
        <ImageIcon />
      </div>
    );
  }
  return <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />;
}

export function PriceTag({ price, salePrice, locale, large }: { price: number; salePrice: number | null; locale: Locale; large?: boolean }) {
  const onSale = salePrice != null && salePrice < price;
  return (
    <p className={`flex items-baseline gap-2 ${large ? "text-2xl" : "text-sm"}`}>
      <span className={`font-semibold ${onSale ? "text-sale" : ""}`}>{formatPrice(onSale ? salePrice! : price, locale)}</span>
      {onSale && <s className="text-muted text-[0.85em]">{formatPrice(price, locale)}</s>}
    </p>
  );
}

export function ProductCard({ product, locale }: { product: CardProduct; locale: Locale }) {
  const t = getDictionary(locale);
  const name = loc(product, "name", locale);
  const onSale = product.salePrice != null && product.salePrice < product.price;
  return (
    <Link href={`/${locale}/product/${product.slug}`} className="group block">
      <div className="relative aspect-square overflow-hidden rounded-xl bg-sand">
        <div className="relative size-full transition duration-300 group-hover:scale-105">
          <ProductImageBox src={product.images[0]?.url} alt={name} sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw" />
        </div>
        {onSale && <span className="absolute start-2 top-2 rounded-full bg-sale px-2 py-0.5 text-xs font-bold text-white">{t.common.sale}</span>}
        {product.stock <= 0 && (
          <span className="absolute inset-x-0 bottom-0 bg-ink/70 py-1 text-center text-xs font-medium text-white">{t.common.outOfStock}</span>
        )}
      </div>
      <h3 className="mt-3 line-clamp-2 text-sm font-medium group-hover:underline">{name}</h3>
      <PriceTag price={product.price} salePrice={product.salePrice} locale={locale} />
    </Link>
  );
}

export const cardProductSelect = {
  slug: true,
  nameHe: true,
  nameEn: true,
  nameEs: true,
  nameRu: true,
  price: true,
  salePrice: true,
  stock: true,
  images: { select: { url: true }, orderBy: { sortOrder: "asc" as const }, take: 1 },
};

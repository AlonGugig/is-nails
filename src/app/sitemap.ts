import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { locales } from "@/i18n/config";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  const products = await db.product.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true } });
  const staticPaths = ["", "/shop", "/about", "/contact", "/faq", "/legal/terms", "/legal/privacy", "/legal/shipping", "/legal/accessibility"];

  return [
    ...staticPaths.flatMap((p) =>
      locales.map((l) => ({ url: `${base}/${l}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.6 })),
    ),
    ...products.flatMap((p) =>
      locales.map((l) => ({ url: `${base}/${l}/product/${p.slug}`, lastModified: p.updatedAt, priority: 0.8 })),
    ),
  ];
}

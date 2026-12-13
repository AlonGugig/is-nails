"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { unitPrice } from "@/lib/orders";
import { idSchema } from "@/lib/validation";

/** Returns fresh price/stock data for products in the browser cart. */
export async function refreshCart(ids: unknown) {
  const parsed = z.array(idSchema).max(50).safeParse(ids);
  if (!parsed.success) return [];
  const products = await db.product.findMany({
    where: { id: { in: parsed.data }, isActive: true },
    select: {
      id: true,
      slug: true,
      nameHe: true,
      nameEn: true,
      nameEs: true,
      nameRu: true,
      weightGrams: true,
      price: true,
      salePrice: true,
      stock: true,
      images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
    },
  });
  return products.map((p) => ({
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
  }));
}

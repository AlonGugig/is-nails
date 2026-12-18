import "server-only";
import { db } from "@/lib/db";
import { unitPrice } from "@/lib/orders";
import type { CartItem } from "@/components/CartProvider";

export type ReorderLine = { item: Omit<CartItem, "quantity">; quantity: number };
export type ReorderPlan = {
  lines: ReorderLine[];
  /** Items that can't be re-ordered (hidden, deleted or out of stock). */
  unavailable: number;
  /** Items added with a lower quantity than before because less is in stock now. */
  reduced: number;
};

type OrderItemLike = { productId: string | null; quantity: number };

/**
 * Current catalogue data for the products of a past order. Prices and stock are read fresh
 * from the database (never from the old order), and the server recalculates again at checkout.
 */
export async function loadOrderProducts(items: OrderItemLike[]) {
  const ids = [...new Set(items.map((i) => i.productId).filter((x): x is string => !!x))];
  const products = ids.length
    ? await db.product.findMany({
        where: { id: { in: ids } },
        include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } },
      })
    : [];
  return new Map(products.map((p) => [p.id, p]));
}

export function buildReorderPlan(items: OrderItemLike[], products: Awaited<ReturnType<typeof loadOrderProducts>>): ReorderPlan {
  const plan: ReorderPlan = { lines: [], unavailable: 0, reduced: 0 };
  for (const i of items) {
    const p = i.productId ? products.get(i.productId) : undefined;
    if (!p || !p.isActive || p.stock <= 0) {
      plan.unavailable++;
      continue;
    }
    const quantity = Math.min(i.quantity, p.stock, 99);
    if (quantity < i.quantity) plan.reduced++;
    plan.lines.push({
      quantity,
      item: {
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
      },
    });
  }
  return plan;
}

"use client";

import { useState } from "react";
import { useCart, type CartItem } from "./CartProvider";
import { useI18n } from "./I18nProvider";
import { fmt } from "@/i18n/config";

export function AddToCart({ product }: { product: Omit<CartItem, "quantity"> }) {
  const { add, items } = useCart();
  const { t } = useI18n();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const inCart = items.find((i) => i.productId === product.productId)?.quantity ?? 0;
  const available = Math.max(0, product.stock - inCart);

  if (product.stock <= 0) {
    return <p className="rounded-lg bg-sand px-4 py-3 text-center font-medium text-muted">{t.common.outOfStock}</p>;
  }

  return (
    <div className="space-y-3">
      {product.stock <= 5 && <p className="text-sm font-medium text-sale">{fmt(t.common.onlyLeft, { n: product.stock })}</p>}
      <div className="flex gap-3">
        <label className="sr-only" htmlFor="qty">{t.common.quantity}</label>
        <select
          id="qty"
          value={qty}
          onChange={(e) => setQty(Number(e.target.value))}
          className="input w-20"
          disabled={available === 0}
        >
          {Array.from({ length: Math.max(1, Math.min(10, available)) }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>{n}</option>
          ))}
        </select>
        <button
          type="button"
          className="btn-primary flex-1"
          disabled={available === 0}
          onClick={() => {
            add(product, qty);
            setAdded(true);
            setTimeout(() => setAdded(false), 2000);
          }}
        >
          {added ? t.common.added : t.common.addToCart}
        </button>
      </div>
      <p aria-live="polite" className="sr-only">{added ? t.common.added : ""}</p>
    </div>
  );
}

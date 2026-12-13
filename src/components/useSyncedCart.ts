"use client";

import { useEffect, useRef, useState } from "react";
import { useCart } from "./CartProvider";
import { refreshCart } from "@/app/[locale]/(store)/cart/actions";

/** Re-validates the cart against the server once (prices, stock, removed products). */
export function useSyncedCart() {
  const cart = useCart();
  const [notice, setNotice] = useState<"unavailable" | "adjusted" | null>(null);
  const [synced, setSynced] = useState(false);
  const done = useRef(false);

  useEffect(() => {
    if (!cart.ready || done.current) return;
    done.current = true;
    if (cart.items.length === 0) {
      setSynced(true);
      return;
    }
    refreshCart(cart.items.map((i) => i.productId))
      .then((fresh) => {
        const byId = new Map(fresh.map((f) => [f.productId, f]));
        let removed = false;
        let adjusted = false;
        const next = cart.items.flatMap((i) => {
          const f = byId.get(i.productId);
          if (!f || f.stock <= 0) {
            removed = true;
            return [];
          }
          const quantity = Math.min(i.quantity, f.stock);
          if (quantity !== i.quantity) adjusted = true;
          return [{ ...f, quantity }];
        });
        cart.replaceAll(next);
        setNotice(removed ? "unavailable" : adjusted ? "adjusted" : null);
      })
      .catch(() => {})
      .finally(() => setSynced(true));
  }, [cart]);

  return { ...cart, notice, synced };
}

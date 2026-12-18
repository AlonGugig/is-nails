"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCart } from "./CartProvider";
import { useI18n } from "./I18nProvider";
import { fmt } from "@/i18n/config";
import type { ReorderPlan } from "@/lib/reorder";

/** "Order again": puts the still-available items of a past order into the cart, then opens the cart. */
export function ReorderButton({ plan, className = "btn-primary" }: { plan: ReorderPlan; className?: string }) {
  const { add } = useCart();
  const { t, locale } = useI18n();
  const router = useRouter();
  const [done, setDone] = useState(false);

  if (plan.lines.length === 0) {
    return <p className="text-sm text-muted">{t.account.reorderNone}</p>;
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        className={className}
        onClick={() => {
          for (const l of plan.lines) add(l.item, l.quantity);
          setDone(true);
          // Give the cart a moment to save to localStorage before leaving the page
          setTimeout(() => router.push(`/${locale}/cart`), 150);
        }}
      >
        {done ? t.common.added : t.account.orderAgain}
      </button>
      {(plan.unavailable > 0 || plan.reduced > 0) && (
        <p className="text-xs text-amber-800">
          {plan.unavailable > 0 && fmt(t.account.reorderUnavailable, { n: plan.unavailable })}{" "}
          {plan.reduced > 0 && fmt(t.account.reorderReduced, { n: plan.reduced })}
        </p>
      )}
    </div>
  );
}

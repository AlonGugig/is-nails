"use client";

import Link from "next/link";
import { useI18n } from "@/components/I18nProvider";
import { useSyncedCart } from "@/components/useSyncedCart";
import { ProductImageBoxClient } from "@/components/ProductImageBoxClient";
import { CountrySelect, useOptionText, type CountryOption } from "@/components/ShippingOptions";
import { useShipTo } from "@/components/useShipTo";
import { formatPrice } from "@/lib/money";
import { missingForFreeShipping, packageWeight, quoteShipping, type ShippingConfig } from "@/lib/shipping";
import { fmt, loc } from "@/i18n/config";

type Props = { shipping: ShippingConfig; countries: CountryOption[]; defaultCountry: string };

export function CartView({ shipping, countries, defaultCountry }: Props) {
  const { t, locale } = useI18n();
  const { items, subtotal, setQuantity, remove, ready, notice } = useSyncedCart();
  const [country, setCountry] = useShipTo(defaultCountry, countries.map((c) => c.code));
  const text = useOptionText();

  if (!ready) return <div className="h-40" aria-busy="true" />;

  if (items.length === 0) {
    return (
      <div className="py-16 text-center">
        <p className="text-lg text-muted">{t.cart.empty}</p>
        <Link href={`/${locale}/shop`} className="btn-primary mt-6">{t.common.continueShopping}</Link>
      </div>
    );
  }

  const weight = packageWeight(items, shipping.packagingGrams);
  const options = country ? quoteShipping(shipping, country, weight, subtotal) : [];
  const missing = country ? missingForFreeShipping(shipping, country, subtotal) : null;

  return (
    <div className="grid gap-8 lg:grid-cols-3">
      <div className="lg:col-span-2">
        {notice && <p role="status" className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{t.cart[notice]}</p>}
        <ul className="divide-y divide-line card">
          {items.map((i) => {
            const name = loc(i, "name", locale);
            return (
              <li key={i.productId} className="flex gap-4 p-4">
                <Link href={`/${locale}/product/${i.slug}`} className="relative size-24 shrink-0 overflow-hidden rounded-lg bg-sand">
                  <ProductImageBoxClient src={i.image} alt={name} sizes="96px" />
                </Link>
                <div className="flex flex-1 flex-col">
                  <Link href={`/${locale}/product/${i.slug}`} className="font-medium hover:underline">{name}</Link>
                  <p className="text-sm text-muted">{formatPrice(i.price, locale)}</p>
                  <div className="mt-auto flex items-center gap-3 pt-2">
                    <label className="sr-only" htmlFor={`q-${i.productId}`}>{t.common.quantity}</label>
                    <select
                      id={`q-${i.productId}`}
                      value={i.quantity}
                      onChange={(e) => setQuantity(i.productId, Number(e.target.value))}
                      className="input w-20 py-1"
                    >
                      {Array.from({ length: Math.max(1, Math.min(20, i.stock)) }, (_, n) => n + 1).map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                    <button type="button" onClick={() => remove(i.productId)} className="text-sm text-muted underline hover:text-sale">
                      {t.common.remove}
                    </button>
                  </div>
                </div>
                <p className="font-semibold">{formatPrice(i.price * i.quantity, locale)}</p>
              </li>
            );
          })}
        </ul>
      </div>

      <aside className="card h-fit space-y-4 p-6">
        <div className="flex justify-between text-lg font-semibold">
          <span>{t.common.subtotal}</span>
          <span>{formatPrice(subtotal, locale)}</span>
        </div>
        <section aria-labelledby="ship-est" className="space-y-3 border-t border-line pt-4">
          <h2 id="ship-est" className="font-semibold">{t.cart.shippingEstimate}</h2>
          <CountrySelect id="cart-country" label={t.cart.shipTo} value={country} onChange={setCountry} countries={countries} />
          {country && (
            <div aria-live="polite">
              {options.length === 0 ? (
                <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{t.cart.noShipping}</p>
              ) : (
                <ul className="space-y-1.5 text-sm">
                  {options.map((o) => (
                    <li key={o.service} className="flex justify-between gap-3">
                      <span>
                        {text.name(o)}
                        {o.days && <span className="block text-xs text-muted">{text.days(o)}</span>}
                      </span>
                      <span className={`whitespace-nowrap font-medium ${o.price === 0 ? "text-ok" : ""}`}>{text.price(o)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {missing !== null && (
                <p className={`mt-2 text-sm ${missing <= 0 ? "text-ok" : "text-muted"}`}>
                  {missing <= 0 ? t.cart.freeShippingReached : fmt(t.cart.freeShippingHint, { amount: formatPrice(missing, locale) })}
                </p>
              )}
            </div>
          )}
          <p className="text-xs text-muted">
            {t.cart.shippingFrom} · {fmt(t.cart.weight, { g: weight })}
          </p>
        </section>
        <p className="text-xs text-muted">{t.common.vatIncluded}</p>
        <Link href={`/${locale}/checkout`} className="btn-primary w-full py-3 text-base">{t.common.checkout}</Link>
        <Link href={`/${locale}/shop`} className="block text-center text-sm underline">{t.common.continueShopping}</Link>
      </aside>
    </div>
  );
}

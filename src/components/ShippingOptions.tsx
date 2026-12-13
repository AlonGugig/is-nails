"use client";

import { useI18n } from "./I18nProvider";
import { formatPrice } from "@/lib/money";
import { fmt } from "@/i18n/config";
import type { ShippingOption } from "@/lib/shipping";

export type CountryOption = { code: string; name: string };

export function CountrySelect({
  id,
  name,
  value,
  onChange,
  countries,
  label,
  required,
}: {
  id: string;
  name?: string;
  value: string;
  onChange: (code: string) => void;
  countries: CountryOption[];
  label: string;
  required?: boolean;
}) {
  const { t } = useI18n();
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
        {required && <span className="text-sale"> *</span>}
      </label>
      <select id={id} name={name} value={value} onChange={(e) => onChange(e.target.value)} className="input" required={required} autoComplete="country">
        <option value="">{t.cart.chooseCountry}</option>
        {countries.map((c) => (
          <option key={c.code} value={c.code}>{c.name}</option>
        ))}
      </select>
    </div>
  );
}

/** Human text for an option's delivery estimate, e.g. "5–7 business days". */
export function useOptionText() {
  const { t, locale } = useI18n();
  return {
    name: (o: ShippingOption) => t.shipping.services[o.service],
    days: (o: ShippingOption) => (o.days ? fmt(t.shipping.days, { min: o.days[0], max: o.days[1] }) : ""),
    price: (o: ShippingOption) => (o.price === 0 ? t.common.free : formatPrice(o.price, locale)),
  };
}

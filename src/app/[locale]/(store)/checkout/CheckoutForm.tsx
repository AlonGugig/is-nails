"use client";

import Link from "next/link";
import { useActionState, useCallback, useEffect, useState, useTransition } from "react";
import { useI18n } from "@/components/I18nProvider";
import { useSyncedCart } from "@/components/useSyncedCart";
import { useShipTo } from "@/components/useShipTo";
import { CountrySelect, useOptionText, type CountryOption } from "@/components/ShippingOptions";
import { StreetAutocomplete, type StreetChoice } from "@/components/StreetAutocomplete";
import { FormMessage } from "@/components/SubmitButton";
import { formatPrice, vatPortion } from "@/lib/money";
import { COUNTRIES_WITH_REGION } from "@/lib/countries";
import { packageWeight, quoteShipping, type ShippingConfig } from "@/lib/shipping";
import {
  APARTMENT_RE,
  EMAIL_RE,
  HOUSE_NUMBER_RE,
  NAME_RE,
  PHONE_RE,
  PLACE_RE,
  STREET_RE,
  isValidPostcode,
  normalizePhone,
  postcodeExample,
} from "@/lib/validation";
import { fmt, loc } from "@/i18n/config";
import { placeOrder, previewCoupon, type CheckoutState } from "./actions";

type Props = {
  shipping: ShippingConfig;
  countries: CountryOption[];
  defaultCountry: string;
  pickupAddress: string;
  vatPercent: number;
  methods: ("card" | "paypal")[];
  prefill: { name: string; email: string; phone: string };
  loggedIn: boolean;
};

type FieldKey = "customerName" | "email" | "phone" | "country" | "street" | "houseNumber" | "apartment" | "city" | "region" | "zip";

export function CheckoutForm(props: Props) {
  const { t, locale } = useI18n();
  const { items, subtotal, ready, synced, notice } = useSyncedCart();
  const [state, action, pending] = useActionState<CheckoutState, FormData>(placeOrder, {});
  const [, startSubmit] = useTransition();
  const [country, setCountryRaw] = useShipTo(props.defaultCountry, props.countries.map((c) => c.code));
  const [service, setService] = useState<string>("");
  const [method, setMethod] = useState(props.methods[0]);
  const [coupon, setCoupon] = useState("");
  const [discount, setDiscount] = useState(0);
  const [couponStatus, setCouponStatus] = useState<"ok" | "bad" | null>(null);
  const [checking, startCheck] = useTransition();
  const text = useOptionText();

  // Address (controlled, so choosing a street can fill in city / postcode / state)
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [region, setRegion] = useState("");
  const [zip, setZip] = useState("");
  const [picked, setPicked] = useState<StreetChoice | null>(null);
  const [manual, setManual] = useState(false);
  const [searchDown, setSearchDown] = useState(false);
  // "" = checked and valid in the browser (hides any older server error for that field)
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [termsMissing, setTermsMissing] = useState(false);

  useEffect(() => {
    // Redirect to the payment provider's secure page
    if (state.redirectUrl) window.location.assign(state.redirectUrl);
  }, [state.redirectUrl]);

  const onSearchUnavailable = useCallback(() => {
    setSearchDown(true);
    setManual(true); // never block a customer because the address service is down
  }, []);

  const lines = items.map((i) => ({ productId: i.productId, quantity: i.quantity }));
  const afterDiscount = subtotal - discount;
  const weight = packageWeight(items, props.shipping.packagingGrams);
  const options = country ? quoteShipping(props.shipping, country, weight, afterDiscount) : [];
  const selected = options.find((o) => o.service === service) ?? options[0];
  const shippingCost = selected?.price ?? 0;
  const total = afterDiscount + shippingCost;
  const isPickup = selected?.service === "pickup";
  const verified = !!picked && picked.street === street && picked.city === city;
  const v = t.checkout.v;

  const setCountry = (c: string) => {
    setCountryRaw(c);
    setStreet("");
    setCity("");
    setRegion("");
    setZip("");
    setPicked(null);
    setManual(searchDown);
    setErrors((e) => ({ ...e, country: c ? "" : v.country, street: undefined, city: undefined, zip: undefined }));
  };

  /** Checks one field; returns the message, or "" when valid. */
  function check(name: FieldKey, raw: string): string {
    const val = raw.trim();
    switch (name) {
      case "customerName":
        return NAME_RE.test(val) ? "" : v.customerName;
      case "email":
        return EMAIL_RE.test(val) ? "" : v.email;
      case "phone":
        return PHONE_RE.test(normalizePhone(val)) ? "" : v.phone;
      case "country":
        return val ? "" : v.country;
      case "street":
        if (!manual && !verified) return v.street;
        return STREET_RE.test(val) ? "" : v.streetManual;
      case "houseNumber":
        return HOUSE_NUMBER_RE.test(val) ? "" : v.houseNumber;
      case "apartment":
        return !val || APARTMENT_RE.test(val) ? "" : v.apartment;
      case "city":
        return PLACE_RE.test(val) ? "" : v.city;
      case "region":
        return !val || PLACE_RE.test(val) ? "" : v.region;
      case "zip":
        if (!val) return country === "IL" ? "" : v.zip;
        return isValidPostcode(country, val) ? "" : v.zip;
    }
  }

  const ADDRESS_FIELDS: FieldKey[] = ["street", "houseNumber", "apartment", "city", "region", "zip"];
  function validateAll(fd: FormData) {
    const keys: FieldKey[] = ["customerName", "email", "phone", "country", ...(isPickup ? [] : ADDRESS_FIELDS)];
    const result: Partial<Record<FieldKey, string>> = {};
    for (const k of keys) {
      const value = k === "country" ? country : k === "street" ? street : String(fd.get(k) ?? "");
      result[k] = check(k, value);
    }
    return result;
  }

  // Browser result first; otherwise the server's verdict for that field
  const err = (k: FieldKey): string | undefined => {
    if (k in errors) return errors[k] || undefined;
    return state.fieldErrors?.[k] ? (v[k as keyof typeof v] ?? t.checkout.errInvalid) : undefined;
  };
  const onBlurField = (e: React.FocusEvent<HTMLFormElement>) => {
    const el = e.target as unknown as HTMLInputElement; // blur bubbles up from the field that lost focus
    const name = el.name as FieldKey;
    if (!name || name === "street" || !(name in v)) return;
    setErrors((prev) => ({ ...prev, [name]: check(name, el.value) }));
  };

  if (!ready || !synced) return <div className="h-60" aria-busy="true" />;
  if (items.length === 0 && !state.redirectUrl) {
    return (
      <div className="py-16 text-center">
        <p className="text-lg text-muted">{t.cart.empty}</p>
        <Link href={`/${locale}/shop`} className="btn-primary mt-6">{t.common.continueShopping}</Link>
      </div>
    );
  }

  const applyCoupon = () =>
    startCheck(async () => {
      const r = coupon.trim() ? await previewCoupon(coupon, lines) : null;
      setDiscount(r?.discount ?? 0);
      setCouponStatus(coupon.trim() ? (r ? "ok" : "bad") : null);
    });

  const hasClientErrors = Object.values(errors).some(Boolean);

  return (
    <form
      noValidate // our own messages (in the visitor's language) replace the browser's bubbles
      onBlur={onBlurField}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const found = validateAll(fd);
        setErrors(found);
        const firstBad = (Object.keys(found) as FieldKey[]).find((k) => found[k]);
        if (firstBad) {
          const el = e.currentTarget.querySelector<HTMLElement>(`[name="${firstBad}"]`);
          el?.focus();
          return;
        }
        if (!fd.get("terms")) {
          setTermsMissing(true);
          (e.currentTarget.querySelector('[name="terms"]') as HTMLElement | null)?.focus();
          return;
        }
        setTermsMissing(false);
        fd.set("phone", normalizePhone(String(fd.get("phone") ?? "")));
        startSubmit(() => action(fd));
      }}
      className="grid gap-8 lg:grid-cols-5"
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="lines" value={JSON.stringify(lines)} />
      <input type="hidden" name="couponCode" value={couponStatus === "ok" ? coupon : ""} />
      <input type="hidden" name="shippingService" value={selected?.service ?? ""} />
      <input type="hidden" name="paymentMethod" value={method ?? ""} />
      <input type="hidden" name="addressVerified" value={verified && !manual ? "1" : ""} />

      <div className="space-y-6 lg:col-span-3">
        {!props.loggedIn && (
          <p className="text-sm text-muted">
            <Link href={`/${locale}/account/login?next=/${locale}/checkout`} className="underline">{t.checkout.loginHint}</Link>
          </p>
        )}
        {notice && <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{t.cart[notice]}</p>}

        <fieldset className="card space-y-4 p-6">
          <legend className="px-1 text-lg font-semibold">{t.checkout.contact}</legend>
          <Field label={t.checkout.fullName} name="customerName" autoComplete="name" defaultValue={props.prefill.name} error={err("customerName")} required maxLength={100} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t.checkout.email} name="email" type="email" inputMode="email" autoComplete="email" defaultValue={props.prefill.email}
              error={err("email")} required dir="ltr" maxLength={254} placeholder="name@example.com" />
            <Field label={t.checkout.phone} name="phone" type="tel" inputMode="tel" autoComplete="tel" defaultValue={props.prefill.phone}
              error={err("phone")} required dir="ltr" maxLength={16} placeholder="+972501234567"
              // Digits only, with an optional "+" at the start
              onInput={(e) => {
                const el = e.currentTarget;
                const clean = el.value.replace(/[^\d+]/g, "").replace(/(?!^)\+/g, "");
                if (clean !== el.value) el.value = clean;
              }} />
          </div>
        </fieldset>

        <fieldset className="card space-y-4 p-6">
          <legend className="px-1 text-lg font-semibold">{t.checkout.shippingAddress}</legend>
          <div>
            <CountrySelect id="country" name="country" label={t.checkout.country} value={country} onChange={setCountry} countries={props.countries} required />
            {err("country") && <p className="mt-1 text-xs text-sale">{err("country")}</p>}
          </div>

          {country && options.length === 0 && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{t.cart.noShipping}</p>
          )}

          {options.length > 0 && (
            <div role="radiogroup" aria-label={t.checkout.shippingOptions} className="space-y-2">
              <p className="label">{t.checkout.shippingOptions}</p>
              {options.map((o) => (
                <Radio
                  key={o.service}
                  name="shippingOptionUi"
                  value={o.service}
                  checked={selected?.service === o.service}
                  onChange={() => setService(o.service)}
                  label={text.name(o)}
                  hint={o.service === "pickup" && props.pickupAddress ? fmt(t.checkout.pickupFrom, { address: props.pickupAddress }) : text.days(o)}
                  price={text.price(o)}
                />
              ))}
            </div>
          )}

          {!isPickup && country && (
            <div className="grid gap-4 sm:grid-cols-6">
              <div className="sm:col-span-4">
                <StreetAutocomplete
                  country={country}
                  value={street}
                  searchEnabled={!manual}
                  label={t.checkout.street}
                  error={err("street")}
                  onUnavailable={onSearchUnavailable}
                  onChange={(val) => {
                    setStreet(val);
                    setErrors((e) => ({ ...e, street: undefined }));
                  }}
                  onSelect={(r) => {
                    setStreet(r.street);
                    setCity(r.city);
                    if (r.state && COUNTRIES_WITH_REGION.has(country)) setRegion(r.state);
                    if (r.postcode && isValidPostcode(country, r.postcode)) setZip(r.postcode);
                    setPicked(r);
                    setErrors((e) => ({ ...e, street: "", city: r.city ? "" : e.city, zip: undefined }));
                  }}
                />
                <label className="mt-2 flex items-center gap-2 text-sm text-muted">
                  <input type="checkbox" checked={manual} onChange={(e) => { setManual(e.target.checked); setErrors((x) => ({ ...x, street: undefined })); }}
                    className="size-4 accent-brand" />
                  {t.checkout.streetManual}
                </label>
                {searchDown ? (
                  <p className="mt-1 text-xs text-amber-800">{t.checkout.searchUnavailable}</p>
                ) : (
                  manual && <p className="mt-1 text-xs text-muted">{t.checkout.streetManualHint}</p>
                )}
              </div>
              <div className="sm:col-span-2">
                <Field label={t.checkout.houseNumber} name="houseNumber" autoComplete="address-line2" required maxLength={16} dir="ltr" error={err("houseNumber")} />
              </div>
              <div className="sm:col-span-2">
                <Field label={t.checkout.apartment} name="apartment" maxLength={30} error={err("apartment")} />
              </div>
              <div className="sm:col-span-4">
                <Field label={t.checkout.city} name="city" autoComplete="address-level2" required maxLength={80} error={err("city")}
                  value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
              {COUNTRIES_WITH_REGION.has(country) && (
                <div className="sm:col-span-3">
                  <Field label={t.checkout.region} name="region" autoComplete="address-level1" maxLength={80} error={err("region")}
                    value={region} onChange={(e) => setRegion(e.target.value)} />
                </div>
              )}
              <div className="sm:col-span-3">
                <Field label={t.checkout.zip} name="zip" autoComplete="postal-code" maxLength={16} dir="ltr" error={err("zip")} required={country !== "IL"}
                  value={zip} onChange={(e) => setZip(e.target.value.toUpperCase())}
                  placeholder={postcodeExample(country) ? fmt(t.checkout.zipExample, { example: postcodeExample(country) }) : ""} />
              </div>
            </div>
          )}
          <div>
            <label htmlFor="notes" className="label">{t.checkout.notes}</label>
            <textarea id="notes" name="notes" rows={3} maxLength={1000} className="input" />
          </div>
        </fieldset>

        {props.methods.length > 1 && (
          <fieldset className="card space-y-3 p-6">
            <legend className="px-1 text-lg font-semibold">{t.checkout.paymentMethod}</legend>
            {props.methods.map((m) => (
              <Radio
                key={m}
                name="paymentMethodUi"
                value={m}
                checked={method === m}
                onChange={() => setMethod(m)}
                label={m === "card" ? t.checkout.payCard : t.checkout.payPaypal}
                hint={m === "card" ? t.checkout.payCardHint : t.checkout.payPaypalHint}
              />
            ))}
          </fieldset>
        )}
      </div>

      <aside className="card h-fit space-y-4 p-6 lg:col-span-2">
        <h2 className="text-lg font-semibold">{t.checkout.summary}</h2>
        <ul className="space-y-2 text-sm">
          {items.map((i) => (
            <li key={i.productId} className="flex justify-between gap-4">
              <span>{loc(i, "name", locale)} × {i.quantity}</span>
              <span className="whitespace-nowrap">{formatPrice(i.price * i.quantity, locale)}</span>
            </li>
          ))}
        </ul>

        <div className="flex gap-2">
          <label htmlFor="coupon" className="sr-only">{t.checkout.coupon}</label>
          <input id="coupon" value={coupon} onChange={(e) => { setCoupon(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "")); setCouponStatus(null); setDiscount(0); }}
            placeholder={t.checkout.coupon} className="input" maxLength={40} dir="ltr" />
          <button type="button" onClick={applyCoupon} disabled={checking} className="btn-outline">{t.checkout.applyCoupon}</button>
        </div>
        {couponStatus && (
          <p className={`text-sm ${couponStatus === "ok" ? "text-ok" : "text-sale"}`}>
            {couponStatus === "ok" ? t.checkout.couponApplied : t.checkout.couponInvalid}
          </p>
        )}

        <dl className="space-y-2 border-t border-line pt-4 text-sm">
          <Row label={t.common.subtotal} value={formatPrice(subtotal, locale)} />
          {discount > 0 && <Row label={t.common.discount} value={`-${formatPrice(discount, locale)}`} />}
          <Row label={t.common.shipping} value={selected ? text.price(selected) : "—"} />
          <div className="flex justify-between border-t border-line pt-2 text-lg font-bold">
            <dt>{t.common.total}</dt>
            <dd>{formatPrice(total, locale)}</dd>
          </div>
          <p className="text-xs text-muted">{fmt(t.common.vatIncludedAmount, { amount: formatPrice(vatPortion(total, props.vatPercent), locale) })}</p>
        </dl>
        {country !== "IL" && <p className="text-xs text-muted">{t.checkout.currencyNote}</p>}

        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="terms" required className="mt-0.5 size-4 accent-brand" aria-invalid={termsMissing || !!state.fieldErrors?.terms} onChange={(e) => e.target.checked && setTermsMissing(false)} />
          <span>
            {t.checkout.agreePrefix}
            <Link href={`/${locale}/legal/terms`} target="_blank" className="underline">{t.checkout.terms}</Link>
            {t.checkout.and}
            <Link href={`/${locale}/legal/privacy`} target="_blank" className="underline">{t.checkout.privacy}</Link>
          </span>
        </label>

        <FormMessage error={hasClientErrors ? t.checkout.errInvalid : termsMissing ? t.checkout.errTerms : state.error} />
        {state.redirectUrl ? (
          <p className="btn-primary w-full py-3" role="status">{t.checkout.processing}</p>
        ) : (
          <button type="submit" disabled={pending || !selected} className="btn-brand w-full rounded-full py-3 text-base">
            {pending ? t.checkout.processing : `${t.checkout.pay} · ${formatPrice(total, locale)}`}
          </button>
        )}
        <p className="text-xs leading-5 text-muted">🔒 {t.checkout.secure}</p>
      </aside>
    </form>
  );
}

function Field({ label, name, error, ...rest }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; name: string; error?: string }) {
  const errId = `${name}-error`;
  return (
    <div>
      <label htmlFor={name} className="label">{label}{rest.required && <span className="text-sale"> *</span>}</label>
      <input id={name} name={name} className="input" aria-invalid={!!error} aria-describedby={error ? errId : undefined} {...rest} />
      {error && <p id={errId} className="mt-1 text-xs text-sale">{error}</p>}
    </div>
  );
}

function Radio({ label, hint, price, ...rest }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; price?: string }) {
  return (
    <label className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 ${rest.checked ? "border-brand bg-sand" : "border-line bg-white"}`}>
      <input type="radio" className="mt-1 accent-brand" {...rest} />
      <span className="flex-1">
        <span className="block font-medium">{label}</span>
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
      {price && <span className="whitespace-nowrap font-medium">{price}</span>}
    </label>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

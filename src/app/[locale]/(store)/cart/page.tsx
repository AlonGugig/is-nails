import type { Metadata } from "next";
import { getDictionary } from "@/i18n";
import { isLocale, type Locale } from "@/i18n/config";
import { getSettings, shippingConfig } from "@/lib/settings";
import { countryOptions } from "@/lib/countries";
import { guessCountry } from "@/lib/geo";
import { CartView } from "./CartView";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: getDictionary(isLocale(locale) ? locale : "he").cart.title, robots: { index: false } };
}

export default async function CartPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "he";
  const t = getDictionary(locale);
  const { vatPercent: _vat, ...shipping } = shippingConfig(await getSettings());
  const countries = countryOptions(locale, shipping.blockedCountries);
  const defaultCountry = await guessCountry(locale, shipping.blockedCountries);
  return (
    <div className="container-page py-10">
      <h1 className="mb-8 text-3xl font-bold">{t.cart.title}</h1>
      <CartView shipping={shipping} countries={countries} defaultCountry={defaultCountry} />
    </div>
  );
}

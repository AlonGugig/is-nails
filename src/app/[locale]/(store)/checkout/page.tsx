import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/i18n";
import { isLocale, type Locale } from "@/i18n/config";
import { getSettings, shippingConfig } from "@/lib/settings";
import { getCurrentUser } from "@/lib/auth";
import { availablePaymentMethods } from "@/lib/payments";
import { countryOptions } from "@/lib/countries";
import { guessCountry } from "@/lib/geo";
import { CheckoutForm } from "./CheckoutForm";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: getDictionary(isLocale(locale) ? locale : "he").checkout.title, robots: { index: false } };
}

export default async function CheckoutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "he";
  const t = getDictionary(locale);
  const [settings, user] = await Promise.all([getSettings(), getCurrentUser()]);
  const { vatPercent, ...shipping } = shippingConfig(settings);
  const methods = availablePaymentMethods();

  if (methods.length === 0) {
    return (
      <div className="container-page py-16 text-center">
        <h1 className="mb-4 text-3xl font-bold">{t.checkout.title}</h1>
        <p className="text-muted">{t.checkout.disabled}</p>
        <Link href={`/${locale}/contact`} className="btn-primary mt-6">{t.nav.contact}</Link>
      </div>
    );
  }

  return (
    <div className="container-page py-10">
      <h1 className="mb-8 text-3xl font-bold">{t.checkout.title}</h1>
      <CheckoutForm
        shipping={shipping}
        countries={countryOptions(locale, shipping.blockedCountries)}
        defaultCountry={await guessCountry(locale, shipping.blockedCountries)}
        pickupAddress={settings.pickupAddress}
        vatPercent={vatPercent}
        methods={methods}
        loggedIn={!!user}
        prefill={{ name: user?.name ?? "", email: user?.email ?? "", phone: user?.phone ?? "" }}
      />
    </div>
  );
}

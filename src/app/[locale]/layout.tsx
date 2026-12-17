import type { Metadata, Viewport } from "next";
import { Rubik } from "next/font/google";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Analytics } from "@vercel/analytics/next";
import { I18nProvider } from "@/components/I18nProvider";
import { CartProvider } from "@/components/CartProvider";
import { getDictionary } from "@/i18n";
import { dirOf, isLocale, locales, OG_LOCALE } from "@/i18n/config";
import { getSettings } from "@/lib/settings";
import "../globals.css";

// Rubik covers Hebrew, Latin (English/Spanish) and Cyrillic (Russian)
const rubik = Rubik({ subsets: ["hebrew", "latin", "latin-ext", "cyrillic"], variable: "--font-rubik", display: "swap" });

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Omit<Props, "children">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const s = await getSettings();
  const t = getDictionary(locale);
  return {
    metadataBase: process.env.APP_URL ? new URL(process.env.APP_URL) : undefined,
    title: { default: s.storeName, template: `%s | ${s.storeName}` },
    description: t.meta.description,
    alternates: {
      languages: { ...Object.fromEntries(locales.map((l) => [l, `/${l}`])), "x-default": "/en" },
    },
    openGraph: { siteName: s.storeName, locale: OG_LOCALE[locale], type: "website" },
  };
}

export const viewport: Viewport = { themeColor: "#fae1e3" };

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  // Reading headers makes every page render per-request, which the CSP nonce requires.
  await headers();
  const dict = getDictionary(locale);

  return (
    // suppressHydrationWarning: browser extensions (Grammarly, shopping add-ons…) add attributes to
    // <html>/<body> before React loads. This only ignores attribute differences on these two tags.
    <html lang={locale} dir={dirOf(locale)} className={rubik.variable} data-scroll-behavior="smooth" suppressHydrationWarning>
      <body className="flex min-h-screen flex-col font-sans antialiased" suppressHydrationWarning>
        <a
          href="#main"
          className="sr-only z-50 rounded-lg bg-ink px-4 py-2 text-white focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
        >
          {dict.common.skipToContent}
        </a>
        <I18nProvider locale={locale} dict={dict}>
          <CartProvider>{children}</CartProvider>
        </I18nProvider>
        {/* Vercel Web Analytics: cookieless page-view counts. Same-origin script, allowed by the CSP. */}
        <Analytics />
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/i18n";
import { isLocale, loc, type Locale } from "@/i18n/config";
import { getSettings } from "@/lib/settings";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: getDictionary(isLocale(locale) ? locale : "he").about.title };
}

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "he";
  const t = getDictionary(locale);
  const s = await getSettings();
  const text = loc(s, "about", locale);

  return (
    <div className="container-page max-w-3xl py-14">
      <h1 className="mb-8 text-4xl font-bold">{t.about.title}</h1>
      <div className="prose-text text-lg">
        {text.split(/\n{2,}/).map((para, i) => (
          <p key={i} className="whitespace-pre-line">{para}</p>
        ))}
      </div>
      <div className="mt-10 flex gap-3">
        <Link href={`/${locale}/shop`} className="btn-primary">{t.home.heroCta}</Link>
        <Link href={`/${locale}/contact`} className="btn-outline">{t.nav.contact}</Link>
      </div>
    </div>
  );
}

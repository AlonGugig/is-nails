import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary } from "@/i18n";
import { fmt, formatDate, isLocale, type Locale } from "@/i18n/config";
import { getLegal, LEGAL_PAGES, LEGAL_UPDATED, type LegalPage } from "@/i18n/legal";
import { getSettings } from "@/lib/settings";

type Params = Promise<{ locale: string; page: string }>;
const isLegalPage = (p: string): p is LegalPage => (LEGAL_PAGES as string[]).includes(p);

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, page } = await params;
  if (!isLegalPage(page)) return {};
  return { title: getDictionary(isLocale(locale) ? locale : "he").legal[page] };
}

export default async function LegalPageView({ params }: { params: Params }) {
  const { locale: raw, page } = await params;
  const locale: Locale = isLocale(raw) ? raw : "he";
  if (!isLegalPage(page)) notFound();
  const t = getDictionary(locale);
  const s = await getSettings();
  const vars = {
    storeName: s.storeName,
    businessName: s.businessName || s.storeName,
    businessId: s.businessId || "—",
    email: s.contactEmail || "—",
    phone: s.contactPhone || "—",
    address: s.contactAddress || "—",
    accessibilityContact: s.accessibilityContact || "—",
  };
  const f = (text: string) => fmt(text, vars);

  return (
    <div className="container-page max-w-3xl py-14">
      <h1 className="mb-2 text-4xl font-bold">{t.legal[page]}</h1>
      <p className="mb-8 text-sm text-muted">
        {fmt(t.legal.lastUpdated, { date: formatDate(new Date(LEGAL_UPDATED), locale) })}
      </p>
      <div className="prose-text">
        {getLegal(locale, page).map((sec, i) => (
          <section key={i}>
            {sec.h && <h2>{sec.h}</h2>}
            {sec.p?.map((p, j) => <p key={j}>{f(p)}</p>)}
            {sec.ul && <ul>{sec.ul.map((li, j) => <li key={j}>{f(li)}</li>)}</ul>}
          </section>
        ))}
      </div>
    </div>
  );
}

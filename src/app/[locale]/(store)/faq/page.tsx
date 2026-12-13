import type { Metadata } from "next";
import { getDictionary } from "@/i18n";
import { isLocale, type Locale } from "@/i18n/config";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: getDictionary(isLocale(locale) ? locale : "he").faq.title };
}

export default async function FaqPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "he";
  const t = getDictionary(locale);
  return (
    <div className="container-page max-w-3xl py-14">
      <h1 className="mb-8 text-4xl font-bold">{t.faq.title}</h1>
      <div className="space-y-3">
        {t.faq.items.map((item) => (
          <details key={item.q} className="card group p-5">
            <summary className="cursor-pointer list-none font-semibold marker:hidden">
              <span className="flex items-center justify-between gap-4">
                {item.q}
                <span className="text-xl text-muted transition group-open:rotate-45" aria-hidden>+</span>
              </span>
            </summary>
            <p className="mt-3 leading-7 text-ink/80">{item.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}

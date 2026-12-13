import type { Metadata } from "next";
import { getDictionary } from "@/i18n";
import { isLocale, type Locale } from "@/i18n/config";
import { getSettings } from "@/lib/settings";
import { ContactForm } from "./ContactForm";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: getDictionary(isLocale(locale) ? locale : "he").contact.title };
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "he";
  const t = getDictionary(locale);
  const s = await getSettings();
  const wa = s.whatsapp.replace(/\D/g, "");

  return (
    <div className="container-page py-14">
      <h1 className="mb-3 text-4xl font-bold">{t.contact.title}</h1>
      <p className="mb-10 max-w-2xl text-muted">{t.contact.intro}</p>
      <div className="grid gap-10 lg:grid-cols-3">
        <div className="card p-6 lg:col-span-2">
          <ContactForm />
        </div>
        <aside className="space-y-4">
          <h2 className="font-semibold">{t.contact.details}</h2>
          <ul className="space-y-2 text-muted">
            {s.contactPhone && <li><a href={`tel:${s.contactPhone}`} dir="ltr" className="hover:text-ink">{s.contactPhone}</a></li>}
            {s.contactEmail && <li><a href={`mailto:${s.contactEmail}`} className="hover:text-ink">{s.contactEmail}</a></li>}
            {s.contactAddress && <li>{s.contactAddress}</li>}
          </ul>
          {wa && (
            <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="btn inline-flex bg-[#25D366] text-white hover:opacity-90">
              {t.contact.whatsapp}
            </a>
          )}
        </aside>
      </div>
    </div>
  );
}

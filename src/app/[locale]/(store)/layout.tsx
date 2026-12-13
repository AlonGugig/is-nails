import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { isLocale, type Locale } from "@/i18n/config";
import { getSettings } from "@/lib/settings";

export default async function StoreLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "he";
  const s = await getSettings();
  return (
    // site-bg = the logo artwork as a fixed page background (see globals.css)
    <div className="site-bg flex min-h-screen flex-col">
      <Header locale={locale} />
      <main id="main" className="flex-1 sm:px-4">
        <div className="surface mx-auto min-h-[60vh] w-full max-w-6xl sm:my-6 sm:rounded-3xl">{children}</div>
      </main>
      <Footer locale={locale} />
      {s.whatsapp && <WhatsAppButton number={s.whatsapp} locale={locale} />}
    </div>
  );
}

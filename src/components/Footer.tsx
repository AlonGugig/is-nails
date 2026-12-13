import Link from "next/link";
import { getSettings } from "@/lib/settings";
import { getDictionary } from "@/i18n";
import { fmt, type Locale } from "@/i18n/config";
import { LockIcon } from "./Icons";
import { availablePaymentMethods } from "@/lib/payments";

export async function Footer({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  const s = await getSettings();
  const year = new Date().getFullYear();
  const methods = availablePaymentMethods();
  const badges = [
    ...(methods.includes("card") ? ["VISA", "Mastercard", "AMEX", "Apple Pay", "Google Pay", "Bit"] : []),
    ...(methods.includes("paypal") ? ["PayPal"] : []),
  ];

  return (
    <footer className="border-t border-line bg-white/95">
      <div className="container-page grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-lg font-bold">{s.storeName}</p>
          <p className="mt-2 text-sm text-muted">{t.meta.description}</p>
          <p className="mt-4 flex items-center gap-2 text-sm text-muted">
            <LockIcon className="size-4" /> {t.footer.securePayment}
          </p>
          {badges.length > 0 && (
            <>
              <p className="sr-only">{t.footer.weAccept}:</p>
              <ul className="mt-3 flex flex-wrap gap-1.5" dir="ltr">
                {badges.map((m) => (
                  <li key={m} className="rounded border border-line bg-white px-1.5 py-0.5 text-[11px] font-semibold text-muted">{m}</li>
                ))}
              </ul>
            </>
          )}
        </div>
        <nav aria-label={t.footer.customerService}>
          <p className="mb-3 font-semibold">{t.footer.customerService}</p>
          <ul className="space-y-2 text-sm text-muted">
            <li><Link href={`/${locale}/contact`} className="hover:text-ink">{t.nav.contact}</Link></li>
            <li><Link href={`/${locale}/faq`} className="hover:text-ink">{t.nav.faq}</Link></li>
            <li><Link href={`/${locale}/legal/shipping`} className="hover:text-ink">{t.legal.shipping}</Link></li>
            <li><Link href={`/${locale}/account`} className="hover:text-ink">{t.nav.account}</Link></li>
          </ul>
        </nav>
        <nav aria-label={t.footer.info}>
          <p className="mb-3 font-semibold">{t.footer.info}</p>
          <ul className="space-y-2 text-sm text-muted">
            <li><Link href={`/${locale}/about`} className="hover:text-ink">{t.nav.about}</Link></li>
            <li><Link href={`/${locale}/legal/terms`} className="hover:text-ink">{t.legal.terms}</Link></li>
            <li><Link href={`/${locale}/legal/privacy`} className="hover:text-ink">{t.legal.privacy}</Link></li>
            <li><Link href={`/${locale}/legal/accessibility`} className="hover:text-ink">{t.legal.accessibility}</Link></li>
          </ul>
        </nav>
        <div>
          <p className="mb-3 font-semibold">{t.contact.details}</p>
          <ul className="space-y-2 text-sm text-muted">
            {s.contactPhone && <li><a href={`tel:${s.contactPhone}`} className="hover:text-ink" dir="ltr">{s.contactPhone}</a></li>}
            {s.contactEmail && <li><a href={`mailto:${s.contactEmail}`} className="hover:text-ink">{s.contactEmail}</a></li>}
            {s.contactAddress && <li>{s.contactAddress}</li>}
          </ul>
          {(s.instagram || s.facebook) && (
            <div className="mt-4 flex gap-3 text-sm">
              {s.instagram && <a href={s.instagram} target="_blank" rel="noopener noreferrer" className="underline">Instagram</a>}
              {s.facebook && <a href={s.facebook} target="_blank" rel="noopener noreferrer" className="underline">Facebook</a>}
            </div>
          )}
        </div>
      </div>
      <div className="border-t border-line py-4 text-center text-xs text-muted">
        © {year} {s.businessName || s.storeName}. {t.footer.rights}.
        {s.businessId && <> · {fmt(t.footer.businessId, { id: s.businessId })}</>}
      </div>
    </footer>
  );
}

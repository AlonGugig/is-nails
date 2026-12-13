import type { Metadata } from "next";
import { getDictionary } from "@/i18n";
import { isLocale, type Locale } from "@/i18n/config";
import { AuthShell } from "../_shell";
import { ResetForm } from "../AuthForms";

// Keep the reset token out of Referer headers sent to other sites
export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer" };

export default async function ResetPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ token?: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "he";
  const t = getDictionary(locale);
  const token = String((await searchParams).token ?? "").slice(0, 100);
  return (
    <AuthShell title={t.account.forgotTitle}>
      {token ? <ResetForm token={token} /> : <p className="text-sale">{t.account.invalidToken}</p>}
    </AuthShell>
  );
}

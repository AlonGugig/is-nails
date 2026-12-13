import type { Metadata } from "next";
import { getDictionary } from "@/i18n";
import { isLocale, type Locale } from "@/i18n/config";
import { AuthShell } from "../_shell";
import { ForgotForm } from "../AuthForms";

export const metadata: Metadata = { robots: { index: false } };

export default async function ForgotPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "he";
  const t = getDictionary(locale);
  return (
    <AuthShell title={t.account.forgotTitle}>
      <ForgotForm />
    </AuthShell>
  );
}

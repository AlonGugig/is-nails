import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getDictionary } from "@/i18n";
import { isLocale, type Locale } from "@/i18n/config";
import { getCurrentUser } from "@/lib/auth";
import { safeRedirectPath } from "@/lib/security";
import { AuthShell } from "../_shell";
import { LoginForm } from "../AuthForms";

export const metadata: Metadata = { robots: { index: false } };

export default async function LoginPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ next?: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "he";
  const t = getDictionary(locale);
  const next = safeRedirectPath((await searchParams).next, "");
  if (await getCurrentUser()) redirect(next || `/${locale}/account`);
  return (
    <AuthShell title={t.account.loginTitle}>
      <LoginForm next={next} />
    </AuthShell>
  );
}

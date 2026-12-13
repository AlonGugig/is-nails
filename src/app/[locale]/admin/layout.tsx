import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminPage } from "@/lib/auth";
import { getDictionary } from "@/i18n";
import { isLocale, type Locale } from "@/i18n/config";
import { logout } from "../(store)/account/actions";
import { AdminNav } from "./AdminNav";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "he";
  // Server-side permission check — every admin page goes through this.
  const user = await requireAdminPage(locale);
  const t = getDictionary(locale);
  const base = `/${locale}/admin`;
  const items = [
    { href: base, label: t.admin.dashboard, exact: true },
    { href: `${base}/products`, label: t.admin.products },
    { href: `${base}/categories`, label: t.admin.categories },
    { href: `${base}/orders`, label: t.admin.orders },
    { href: `${base}/coupons`, label: t.admin.coupons },
    { href: `${base}/messages`, label: t.admin.messages },
    { href: `${base}/shipping`, label: t.admin.shippingRates },
    { href: `${base}/settings`, label: t.admin.settings },
    { href: `${base}/security`, label: t.admin.security },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-sand/40 md:flex-row">
      <aside className="border-b border-line bg-white md:w-60 md:shrink-0 md:border-e md:border-b-0">
        <div className="flex items-center justify-between p-4 md:block">
          <Link href={base} className="text-lg font-bold">{t.admin.title}</Link>
          <p className="hidden truncate text-xs text-muted md:mt-1 md:block">{user.email}</p>
        </div>
        <AdminNav items={items} />
        <div className="flex gap-2 p-4 md:flex-col">
          <Link href={`/${locale}`} className="btn-outline text-xs">{t.admin.viewStore}</Link>
          <Link href={locale === "he" ? "/en/admin" : "/he/admin"} className="btn-outline text-xs">{locale === "he" ? "English" : "עברית"}</Link>
          <form action={logout}>
            <input type="hidden" name="locale" value={locale} />
            <button className="btn-outline w-full text-xs">{t.nav.logout}</button>
          </form>
        </div>
      </aside>
      <main id="main" className="min-w-0 flex-1 p-4 sm:p-8">{children}</main>
    </div>
  );
}

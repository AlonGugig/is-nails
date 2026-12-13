import Link from "next/link";
import Image from "next/image";
import { getCurrentUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getDictionary } from "@/i18n";
import { loc, type Locale } from "@/i18n/config";
import { CartButton, LanguageSwitcher, MobileMenu } from "./HeaderClient";
import { SearchIcon, UserIcon } from "./Icons";

export async function Header({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  const [user, settings] = await Promise.all([getCurrentUser(), getSettings()]);
  const links = [
    { href: `/${locale}/shop`, label: t.nav.shop },
    { href: `/${locale}/about`, label: t.nav.about },
    { href: `/${locale}/faq`, label: t.nav.faq },
    { href: `/${locale}/contact`, label: t.nav.contact },
  ];
  const announcement = loc(settings, "announcement", locale);

  return (
    <>
      {announcement && (
        <div className="bg-brand px-4 py-2 text-center text-sm text-white">{announcement}</div>
      )}
      <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
        <div className="container-page relative flex h-16 items-center gap-4">
          <MobileMenu links={[{ href: `/${locale}`, label: t.nav.home }, ...links]} />
          <Link href={`/${locale}`} aria-label={settings.storeName} className="flex items-center gap-2 text-xl font-bold tracking-tight text-gold">
            <Image src="/brand/logo.webp" alt="" width={44} height={44} className="size-11 rounded-full border border-line object-cover" priority />
            <span className="hidden sm:inline" dir="ltr">{settings.storeName}</span>
          </Link>
          <nav className="ms-6 hidden md:block" aria-label="main">
            <ul className="flex items-center gap-1">
              {links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-sand">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="ms-auto flex items-center gap-1">
            <form action={`/${locale}/shop`} role="search" className="hidden lg:block">
              <label className="relative block">
                <span className="sr-only">{t.common.search}</span>
                <SearchIcon className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <input name="q" type="search" placeholder={t.common.searchPlaceholder} className="input w-52 ps-8" maxLength={100} />
              </label>
            </form>
            <Link href={`/${locale}/shop`} className="rounded-lg p-2 hover:bg-sand lg:hidden" aria-label={t.common.search}>
              <SearchIcon className="size-6" />
            </Link>
            <LanguageSwitcher />
            {user?.role === "ADMIN" && (
              <Link href={`/${locale}/admin`} className="hidden rounded-lg px-2 py-1 text-sm font-medium text-brand hover:bg-sand sm:block">
                {t.nav.admin}
              </Link>
            )}
            <Link
              href={user ? `/${locale}/account` : `/${locale}/account/login`}
              className="rounded-lg p-2 hover:bg-sand"
              aria-label={user ? t.nav.account : t.nav.login}
            >
              <UserIcon className="size-6" />
            </Link>
            <CartButton />
          </div>
        </div>
      </header>
    </>
  );
}

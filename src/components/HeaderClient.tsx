"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useCart } from "./CartProvider";
import { useI18n } from "./I18nProvider";
import { CartIcon, CloseIcon, GlobeIcon, MenuIcon } from "./Icons";
import { LANGUAGE_NAMES, locales } from "@/i18n/config";

export function CartButton() {
  const { count, ready } = useCart();
  const { locale, t } = useI18n();
  return (
    <Link href={`/${locale}/cart`} className="relative rounded-lg p-2 hover:bg-sand" aria-label={`${t.nav.cart} (${count})`}>
      <CartIcon className="size-6" />
      {ready && count > 0 && (
        <span className="absolute -top-0.5 -end-0.5 flex min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[11px] font-bold text-white">
          {count}
        </span>
      )}
    </Link>
  );
}

export function LanguageSwitcher() {
  const pathname = usePathname() || "/";
  const { locale, t } = useI18n();
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => ref.current?.removeAttribute("open"), [pathname]);
  return (
    <details ref={ref} className="relative">
      <summary
        className="flex cursor-pointer list-none items-center gap-1 rounded-lg px-2 py-2 text-sm font-medium hover:bg-sand [&::-webkit-details-marker]:hidden"
        aria-label={`${t.nav.language}: ${LANGUAGE_NAMES[locale]}`}
      >
        <GlobeIcon className="size-5" />
        <span className="uppercase">{locale}</span>
      </summary>
      <ul className="absolute end-0 top-full z-50 mt-1 min-w-36 rounded-xl border border-line bg-white py-1 shadow-lg">
        {locales.map((l) => (
          <li key={l}>
            <a
              href={pathname.replace(/^\/(he|en|es|ru)(?=\/|$)/, `/${l}`)}
              hrefLang={l}
              lang={l}
              aria-current={l === locale ? "true" : undefined}
              className={`block px-4 py-2 text-sm hover:bg-sand ${l === locale ? "font-bold text-brand" : ""}`}
            >
              {LANGUAGE_NAMES[l]}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function MobileMenu({ links }: { links: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { t } = useI18n();
  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="rounded-lg p-2 hover:bg-sand"
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={t.nav.menu}
      >
        {open ? <CloseIcon /> : <MenuIcon />}
      </button>
      {open && (
        <nav id="mobile-menu" className="absolute inset-x-0 top-full z-40 border-b border-line bg-white shadow-lg">
          <ul className="container-page flex flex-col py-2">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="block rounded-lg px-2 py-3 text-base hover:bg-sand">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}

import Link from "next/link";
import { getDictionary } from "@/i18n";
import { isLocale, type Locale } from "@/i18n/config";
import { cancelPendingOrder, findOrderByToken } from "@/lib/orders";

export const metadata = { robots: { index: false } };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function FailedPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: SP }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "he";
  const t = getDictionary(locale);
  const sp = await searchParams;

  // Release the reserved stock right away (only the order's owner has the token).
  const order = await findOrderByToken(String(sp.order ?? ""), String(sp.token ?? ""));
  if (order?.status === "PENDING") await cancelPendingOrder(order.id);

  return (
    <div className="container-page max-w-xl py-16">
      <div className="card p-8 text-center">
        <p className="text-5xl" aria-hidden>😕</p>
        <h1 className="mt-4 text-2xl font-bold">{t.failed.title}</h1>
        <p className="mt-3 text-muted">{t.failed.text}</p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href={`/${locale}/cart`} className="btn-primary">{t.failed.retry}</Link>
          <Link href={`/${locale}/contact`} className="btn-outline">{t.nav.contact}</Link>
        </div>
      </div>
    </div>
  );
}

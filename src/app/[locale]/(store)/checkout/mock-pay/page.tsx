import { notFound } from "next/navigation";
import { getDictionary } from "@/i18n";
import { isLocale, type Locale } from "@/i18n/config";
import { findOrderByToken } from "@/lib/orders";
import { formatPrice } from "@/lib/money";
import { env } from "@/lib/env";
import { mockPayment } from "../actions";

export const metadata = { robots: { index: false } };

type SP = Promise<Record<string, string | string[] | undefined>>;

/** Stand-in for the real payment page during local development. Disabled in production. */
export default async function MockPayPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: SP }) {
  const e = env();
  if (e.NODE_ENV === "production" || e.PAYMENT_PROVIDER !== "mock") notFound();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "he";
  const t = getDictionary(locale);
  const sp = await searchParams;
  const order = await findOrderByToken(String(sp.order ?? ""), String(sp.token ?? ""));
  if (!order) notFound();

  return (
    <div className="container-page max-w-md py-16">
      <div className="card space-y-4 border-dashed border-amber-400 p-8 text-center">
        <h1 className="text-xl font-bold">{t.checkout.mockTitle}</h1>
        <p className="text-sm text-muted">{t.checkout.mockText}</p>
        <p className="text-3xl font-bold">{formatPrice(order.total, locale)}</p>
        <p className="text-sm">#{order.number}</p>
        <form action={mockPayment} className="flex flex-col gap-2">
          <input type="hidden" name="order" value={order.id} />
          <input type="hidden" name="token" value={order.accessToken} />
          <input type="hidden" name="locale" value={locale} />
          <button name="outcome" value="success" className="btn-brand">{t.checkout.mockPay}</button>
          <button name="outcome" value="fail" className="btn-outline">{t.checkout.mockFail}</button>
        </form>
      </div>
    </div>
  );
}

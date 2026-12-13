import "server-only";
import { formatDate, isLocale, type Locale } from "@/i18n/config";
import { requireAdminPage } from "@/lib/auth";

/**
 * Resolves the locale AND verifies the visitor is an admin.
 * Called by every admin page (layouts alone are not a security boundary in Next.js,
 * because they are not re-rendered on every navigation).
 */
export async function adminLocale(params: Promise<{ locale: string }>): Promise<Locale> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "he";
  await requireAdminPage(locale);
  return locale;
}

export const dateFmt = (d: Date, locale: Locale) => formatDate(d, locale, true);

export const STATUS_COLORS: Record<string, string> = {
  PENDING: "bg-gray-100 text-gray-700",
  PAID: "bg-green-100 text-green-800",
  PROCESSING: "bg-blue-100 text-blue-800",
  SHIPPED: "bg-indigo-100 text-indigo-800",
  DELIVERED: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-red-50 text-red-700",
  REFUNDED: "bg-amber-100 text-amber-800",
};

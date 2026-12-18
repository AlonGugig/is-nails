// Money helpers. All amounts are integer agorot (1 ₪ = 100 agorot).

const NUMBER_LOCALE: Record<string, string> = { he: "he-IL", en: "en-IL", es: "es-ES", ru: "ru-RU" };

export function formatPrice(agorot: number, locale: string): string {
  return new Intl.NumberFormat(NUMBER_LOCALE[locale] ?? "he-IL", {
    style: "currency",
    currency: "ILS",
    minimumFractionDigits: agorot % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(agorot / 100);
}

/** "12.50" → 1250. Returns NaN for invalid input. */
export function shekelsToAgorot(value: string | number): number {
  // An empty string is "no value" (Number("") would silently be 0)
  if (typeof value === "string" && !value.trim()) return NaN;
  const n = typeof value === "number" ? value : Number(String(value).replace(",", ".").trim());
  if (!Number.isFinite(n)) return NaN;
  return Math.round(n * 100);
}

export function agorotToShekels(agorot: number): string {
  return (agorot / 100).toFixed(2).replace(/\.00$/, "");
}

/** VAT portion contained in a VAT-inclusive amount. */
export function vatPortion(totalAgorot: number, vatPercent: number): number {
  return Math.round(totalAgorot - totalAgorot / (1 + vatPercent / 100));
}

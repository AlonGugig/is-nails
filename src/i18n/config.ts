export const locales = ["he", "en", "es", "ru"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "he";

/** Name of each language in its own language (for the language menu). */
export const LANGUAGE_NAMES: Record<Locale, string> = {
  he: "עברית",
  en: "English",
  es: "Español",
  ru: "Русский",
};

/** BCP-47 tags for Intl (dates, numbers, country names). */
export const INTL_LOCALE: Record<Locale, string> = {
  he: "he-IL",
  en: "en-GB",
  es: "es-ES",
  ru: "ru-RU",
};

export const OG_LOCALE: Record<Locale, string> = { he: "he_IL", en: "en_US", es: "es_ES", ru: "ru_RU" };

export function isLocale(value: string | undefined | null): value is Locale {
  return !!value && (locales as readonly string[]).includes(value);
}

export function dirOf(locale: Locale) {
  return locale === "he" ? "rtl" : "ltr";
}

const SUFFIX: Record<Locale, string> = { he: "He", en: "En", es: "Es", ru: "Ru" };

/**
 * Pick the variant of a multilingual DB field for a locale, e.g. loc(product, "name", "es") → product.nameEs.
 * Falls back to English, then Hebrew, when a translation is empty.
 */
export function loc(obj: object, field: string, locale: Locale): string {
  const o = obj as Record<string, unknown>;
  for (const suffix of [SUFFIX[locale], "En", "He"]) {
    const v = o[field + suffix];
    if (typeof v === "string" && v) return v;
  }
  return "";
}

/** Field name for a locale, e.g. fieldFor("name", "ru") → "nameRu". */
export function fieldFor(field: string, locale: Locale): string {
  return field + SUFFIX[locale];
}

/** Fill "{name}" placeholders. */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}

export function formatDate(d: Date, locale: Locale, withTime = false) {
  return d.toLocaleString(INTL_LOCALE[locale], {
    dateStyle: "short",
    ...(withTime ? { timeStyle: "short" } : {}),
    timeZone: "Asia/Jerusalem",
  });
}

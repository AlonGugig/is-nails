import he, { type Dict, type StoreDict } from "./he";
import en from "./en";
import es from "./es";
import ru from "./ru";
import type { Locale } from "./config";

export type { Dict, StoreDict };

// The admin panel is available in Hebrew and English; Spanish and Russian reuse the English admin texts.
const dictionaries: Record<Locale, Dict> = {
  he,
  en,
  es: { ...es, admin: en.admin },
  ru: { ...ru, admin: en.admin },
};

export function getDictionary(locale: Locale): Dict {
  return dictionaries[locale] ?? he;
}

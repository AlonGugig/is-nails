import "server-only";
import { cache } from "react";
import { db } from "./db";
import { DEFAULT_RATES, parseRates, type ShippingConfig } from "./shipping";

const OWNER_EMAIL = "irissorbach@gmail.com";

// Editable store settings (Admin → Settings). Stored as key/value strings.
export const SETTING_DEFAULTS = {
  storeName: "I.S Nails",
  businessName: "",
  businessId: "",
  aboutHe: "ברוכות הבאות ל-I.S Nails! 💅\n\nכל מוצר נבחר בקפידה, נארז באהבה ונשלח אליכן מישראל — לכל הארץ ולכל העולם.",
  aboutEn: "Welcome to I.S Nails! 💅\n\nEvery item is carefully chosen, lovingly packed and shipped from Israel — nationwide and worldwide.",
  aboutEs: "¡Bienvenida a I.S Nails! 💅\n\nCada producto se elige con cuidado, se empaqueta con cariño y se envía desde Israel a todo el mundo.",
  aboutRu: "Добро пожаловать в I.S Nails! 💅\n\nКаждый товар тщательно отобран, упакован с любовью и отправляется из Израиля по всему миру.",
  announcementHe: "",
  announcementEn: "",
  announcementEs: "",
  announcementRu: "",
  // Where new-order / contact-form / security notifications are sent
  notifyEmail: OWNER_EMAIL,
  contactEmail: OWNER_EMAIL,
  contactPhone: "",
  contactAddress: "",
  whatsapp: "",
  instagram: "",
  facebook: "",
  // Shipping
  shippingRates: JSON.stringify(DEFAULT_RATES),
  shippingRatesReviewed: "false", // becomes "true" once the owner saved the rates page
  packagingGrams: "60",
  freeShippingThreshold: "30000", // agorot (Israel), 0 = off
  freeShippingIntlThreshold: "0", // agorot (abroad), 0 = off
  pickupEnabled: "false",
  pickupAddress: "",
  blockedCountries: "IR KP LB SY YE",
  trackingUrl: "https://t.17track.net/en#nums={tracking}",
  accessibilityContact: "",
  vatPercent: "18",
};

export type SettingKey = keyof typeof SETTING_DEFAULTS;
export type Settings = Record<SettingKey, string>;

export const getSettings = cache(async (): Promise<Settings> => {
  const rows = await db.setting.findMany();
  const result = { ...SETTING_DEFAULTS };
  for (const r of rows) if (r.key in result) result[r.key as SettingKey] = r.value;
  return result;
});

const int = (v: string) => Math.max(0, parseInt(v, 10) || 0);

export function parseCountryList(v: string): string[] {
  return v.toUpperCase().split(/[\s,;]+/).filter((c) => /^[A-Z]{2}$/.test(c));
}

export function shippingConfig(s: Settings): ShippingConfig & { vatPercent: number } {
  return {
    rates: parseRates(s.shippingRates),
    packagingGrams: Math.min(5000, int(s.packagingGrams)),
    freeShippingIL: int(s.freeShippingThreshold),
    freeShippingIntl: int(s.freeShippingIntlThreshold),
    pickupEnabled: s.pickupEnabled === "true",
    blockedCountries: parseCountryList(s.blockedCountries),
    vatPercent: Number(s.vatPercent) || 18,
  };
}

/** Owner's notification address (Admin → Settings), falling back to the env variable. */
export async function ownerEmail(): Promise<string | null> {
  const s = await getSettings();
  return s.notifyEmail || process.env.ADMIN_NOTIFY_EMAIL || s.contactEmail || null;
}

export function trackingLink(s: Settings, tracking: string | null | undefined): string | null {
  if (!tracking || !s.trackingUrl.startsWith("https://")) return null;
  return s.trackingUrl.replace("{tracking}", encodeURIComponent(tracking));
}

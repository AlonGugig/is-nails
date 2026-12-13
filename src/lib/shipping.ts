import { z } from "zod";

/**
 * Postage calculation (Israel Post), shared by the cart, the checkout form and the server.
 * The server always recalculates — the browser's number is for display only.
 *
 * Prices are an editable table (Admin → Shipping rates): service × destination zone × weight bracket.
 * ⚠ The DEFAULT_RATES below are ESTIMATES. Check the current Israel Post price list
 *   (israelpost.co.il → postage calculator) and update the table before going live.
 */

export const ZONES = ["IL", "EU", "NA", "ROW"] as const;
export type Zone = (typeof ZONES)[number];

/** Upper weight limit (grams) of each price column. Postal small packets are limited to 2 kg. */
export const WEIGHT_BRACKETS = [100, 250, 500, 1000, 2000] as const;

export const SERVICE_IDS = ["il_registered", "il_courier", "intl_registered", "intl_eco"] as const;
export type ServiceId = (typeof SERVICE_IDS)[number];

/** Which zones each service serves. */
export const SERVICE_ZONES: Record<ServiceId, Zone[]> = {
  il_registered: ["IL"],
  il_courier: ["IL"],
  intl_registered: ["EU", "NA", "ROW"],
  intl_eco: ["EU", "NA", "ROW"],
};

const EUROPE = new Set(
  ("AD AL AT AX BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD " +
    "ME MK MT NL NO PL PT RO RS RU SE SI SK SM TR UA VA").split(" "),
);

export function zoneOf(country: string): Zone {
  if (country === "IL") return "IL";
  if (country === "US" || country === "CA") return "NA";
  if (EUROPE.has(country)) return "EU";
  return "ROW";
}

const priceList = z.array(z.number().int().min(0).max(10_000_000).nullable()).length(WEIGHT_BRACKETS.length);
const days = z.tuple([z.number().int().min(0).max(120), z.number().int().min(0).max(120)]);

const serviceRatesSchema = z.object({
  enabled: z.boolean(),
  /** Restrict to these countries (empty = every country in the zones). */
  countries: z.array(z.string().regex(/^[A-Z]{2}$/)).max(300),
  prices: z.partialRecord(z.enum(ZONES), priceList),
  days: z.partialRecord(z.enum(ZONES), days),
});
export type ServiceRates = z.infer<typeof serviceRatesSchema>;
export type RateTable = Record<ServiceId, ServiceRates>;

const P = (...shekels: (number | null)[]) => shekels.map((s) => (s == null ? null : Math.round(s * 100)));

/** ⚠ Estimated prices in ₪ (agorot internally) — replace with the current Israel Post tariffs. */
export const DEFAULT_RATES: RateTable = {
  il_registered: { enabled: true, countries: [], prices: { IL: P(18, 18, 20, 24, 24) }, days: { IL: [3, 6] } },
  il_courier: { enabled: false, countries: [], prices: { IL: P(39, 39, 39, 45, 45) }, days: { IL: [1, 3] } },
  intl_registered: {
    enabled: true,
    countries: [],
    prices: { EU: P(29, 39, 55, 85, 140), NA: P(32, 44, 64, 100, 165), ROW: P(34, 48, 70, 115, 190) },
    days: { EU: [7, 21], NA: [10, 25], ROW: [10, 30] },
  },
  intl_eco: {
    enabled: true,
    // ECO Post destinations (verify the current list with Israel Post)
    countries: "AT AU BE BR CA CH DE DK ES FI FR GB GR HK IE IT JP NL NO NZ PL PT SE TW US".split(" "),
    prices: { EU: P(39, 44, 52, 69, 99), NA: P(45, 50, 60, 80, 115), ROW: P(55, 62, 75, 99, 145) },
    days: { EU: [5, 7], NA: [5, 8], ROW: [7, 12] },
  },
};

/** Parses the stored JSON, falling back to defaults for anything missing or invalid. */
export function parseRates(json: string | null | undefined): RateTable {
  let raw: unknown = null;
  try {
    raw = json ? JSON.parse(json) : null;
  } catch {
    raw = null;
  }
  const out = structuredClone(DEFAULT_RATES);
  if (!raw || typeof raw !== "object") return out;
  for (const id of SERVICE_IDS) {
    const parsed = serviceRatesSchema.safeParse((raw as Record<string, unknown>)[id]);
    if (parsed.success) out[id] = parsed.data;
  }
  return out;
}

export type ShippingConfig = {
  rates: RateTable;
  packagingGrams: number;
  freeShippingIL: number; // agorot, 0 = off
  freeShippingIntl: number; // agorot, 0 = off
  pickupEnabled: boolean;
  blockedCountries: string[];
};

export type ShippingOption = {
  service: ServiceId | "pickup";
  price: number; // agorot, after free-shipping rule
  regularPrice: number;
  days: [number, number] | null;
};

export function packageWeight(items: { weightGrams?: number; quantity: number }[], packagingGrams: number) {
  return items.reduce((s, i) => s + Math.max(0, i.weightGrams ?? 100) * i.quantity, 0) + packagingGrams;
}

/**
 * All shipping options for a destination, cheapest first.
 * `subtotal` is the amount after discount, used for the free-shipping thresholds.
 */
export function quoteShipping(cfg: ShippingConfig, country: string, weightGrams: number, subtotal: number): ShippingOption[] {
  if (!/^[A-Z]{2}$/.test(country) || cfg.blockedCountries.includes(country)) return [];
  const zone = zoneOf(country);
  const bracket = WEIGHT_BRACKETS.findIndex((max) => weightGrams <= max);

  const options: ShippingOption[] = [];
  if (bracket !== -1) {
    for (const id of SERVICE_IDS) {
      const r = cfg.rates[id];
      if (!r.enabled || !SERVICE_ZONES[id].includes(zone)) continue;
      if (r.countries.length && !r.countries.includes(country)) continue;
      const price = r.prices[zone]?.[bracket];
      if (price == null) continue;
      options.push({ service: id, price, regularPrice: price, days: r.days[zone] ?? null });
    }
  }
  options.sort((a, b) => a.price - b.price);

  const threshold = zone === "IL" ? cfg.freeShippingIL : cfg.freeShippingIntl;
  if (options.length && threshold > 0 && subtotal >= threshold) options[0] = { ...options[0], price: 0 };

  if (zone === "IL" && cfg.pickupEnabled) options.push({ service: "pickup", price: 0, regularPrice: 0, days: null });
  return options;
}

/** Amount still missing for free shipping to this zone (null when there is no threshold). */
export function missingForFreeShipping(cfg: ShippingConfig, country: string, subtotal: number): number | null {
  const threshold = zoneOf(country) === "IL" ? cfg.freeShippingIL : cfg.freeShippingIntl;
  return threshold > 0 ? Math.max(0, threshold - subtotal) : null;
}

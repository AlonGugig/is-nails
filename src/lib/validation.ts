import { z } from "zod";
import { PASSWORD_MIN_LENGTH } from "./constants";

// Shared input validation. Every server action validates its input with these — never trust the client.

const trimmed = (max: number) => z.string().trim().max(max);
export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const passwordSchema = z.string().min(PASSWORD_MIN_LENGTH).max(200);
// International numbers: optional +, digits, spaces, dashes, dots and brackets
export const phoneSchema = z
  .string()
  .trim()
  .max(24)
  .regex(/^\+?[\d\s().-]{6,24}$/)
  .refine((v) => v.replace(/\D/g, "").length >= 6);
export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const idSchema = z.string().min(1).max(40).regex(/^[a-z0-9]+$/i);

export const cartLinesSchema = z
  .array(z.object({ productId: idSchema, quantity: z.coerce.number().int().min(1).max(99) }))
  .min(1)
  .max(50);

// ─── Checkout field rules (shared by the browser and the server) ───────────
// Letters in any language (Hebrew, Latin, Cyrillic…), plus the punctuation real names/places use.
export const NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M}' .-]{1,99}$/u;
export const PLACE_RE = /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N}' .,()/–-]{1,79}$/u; // city, state
export const STREET_RE = /^(?=.*\p{L})[\p{L}\p{M}\p{N}' .,()/"׳״–-]{2,150}$/u;
export const HOUSE_NUMBER_RE = /^\p{N}{1,5}\p{L}?(?:[/-]\p{N}{1,4}\p{L}?)?$/u; // 12, 12A, 12א, 12/3, 12-14
export const APARTMENT_RE = /^[\p{L}\p{M}\p{N} .,#/-]{1,30}$/u;
export const EMAIL_RE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/;
export const PHONE_RE = /^\+?\d{7,15}$/; // E.164: up to 15 digits

/** "+972 (50) 123-4567" → "+972501234567". Keeps one leading "+" and the digits. */
export function normalizePhone(v: string): string {
  const t = v.trim();
  return (t.startsWith("+") ? "+" : "") + t.replace(/\D/g, "");
}

const optionalText = (max: number) => trimmed(max).optional();

export const checkoutSchema = z
  .object({
    customerName: trimmed(100).regex(NAME_RE),
    email: emailSchema.refine((v) => EMAIL_RE.test(v)),
    phone: z.string().transform(normalizePhone).pipe(z.string().regex(PHONE_RE)),
    country: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/),
    shippingService: z.enum(["il_registered", "il_courier", "intl_registered", "intl_eco", "pickup"]),
    street: optionalText(150),
    houseNumber: optionalText(16),
    apartment: optionalText(30),
    city: optionalText(80),
    region: optionalText(80),
    zip: optionalText(16),
    // "1" when the street was chosen from the address search (not typed by hand)
    addressVerified: z.literal("1").optional(),
    notes: optionalText(1000),
    couponCode: optionalText(40),
    paymentMethod: z.enum(["card", "paypal"]).default("card"),
    terms: z.literal("on"),
  })
  .superRefine((d, ctx) => {
    if (d.shippingService === "pickup") return;
    const bad = (path: string) => ctx.addIssue({ code: "custom", path: [path], message: "invalid" });
    if (!d.street || !STREET_RE.test(d.street)) bad("street");
    if (!d.houseNumber || !HOUSE_NUMBER_RE.test(d.houseNumber)) bad("houseNumber");
    if (d.apartment && !APARTMENT_RE.test(d.apartment)) bad("apartment");
    if (!d.city || !PLACE_RE.test(d.city)) bad("city");
    if (d.region && !PLACE_RE.test(d.region)) bad("region");
    if (d.country !== "IL" && !d.zip) bad("zip");
    if (d.zip && !isValidPostcode(d.country, d.zip)) bad("zip");
  });

// Postal-code formats for common destinations; other countries get a generic check.
const POSTCODE_RULES: Record<string, { re: RegExp; example: string }> = {
  IL: { re: /^\d{7}$/, example: "6801234" },
  US: { re: /^\d{5}(-\d{4})?$/, example: "10001" },
  CA: { re: /^[A-Z]\d[A-Z] ?\d[A-Z]\d$/i, example: "K1A 0B1" },
  GB: { re: /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i, example: "SW1A 1AA" },
  IE: { re: /^[A-Z]\d[\dW] ?[A-Z\d]{4}$/i, example: "D02 X285" },
  DE: { re: /^\d{5}$/, example: "10117" },
  FR: { re: /^\d{5}$/, example: "75001" },
  ES: { re: /^\d{5}$/, example: "28001" },
  IT: { re: /^\d{5}$/, example: "00118" },
  NL: { re: /^\d{4} ?[A-Z]{2}$/i, example: "1012 AB" },
  BE: { re: /^\d{4}$/, example: "1000" },
  AT: { re: /^\d{4}$/, example: "1010" },
  CH: { re: /^\d{4}$/, example: "8001" },
  DK: { re: /^\d{4}$/, example: "1050" },
  NO: { re: /^\d{4}$/, example: "0150" },
  SE: { re: /^\d{3} ?\d{2}$/, example: "111 22" },
  FI: { re: /^\d{5}$/, example: "00100" },
  PL: { re: /^\d{2}-\d{3}$/, example: "00-001" },
  PT: { re: /^\d{4}-\d{3}$/, example: "1000-001" },
  GR: { re: /^\d{3} ?\d{2}$/, example: "105 57" },
  CZ: { re: /^\d{3} ?\d{2}$/, example: "110 00" },
  RU: { re: /^\d{6}$/, example: "101000" },
  UA: { re: /^\d{5}$/, example: "01001" },
  BY: { re: /^\d{6}$/, example: "220030" },
  KZ: { re: /^\d{6}$/, example: "050000" },
  AU: { re: /^\d{4}$/, example: "2000" },
  NZ: { re: /^\d{4}$/, example: "6011" },
  BR: { re: /^\d{5}-?\d{3}$/, example: "01310-100" },
  MX: { re: /^\d{5}$/, example: "06000" },
  AR: { re: /^([A-Z]\d{4}[A-Z]{3}|\d{4})$/i, example: "C1002AAA" },
  JP: { re: /^\d{3}-?\d{4}$/, example: "100-0001" },
  IN: { re: /^\d{6}$/, example: "110001" },
};

export function isValidPostcode(country: string, zip: string): boolean {
  const z2 = zip.trim();
  const rule = POSTCODE_RULES[country];
  return rule ? rule.re.test(z2) : /^[A-Za-z0-9][A-Za-z0-9 -]{1,9}$/.test(z2);
}

export function postcodeExample(country: string): string {
  return POSTCODE_RULES[country]?.example ?? "";
}

export const contactSchema = z.object({
  name: trimmed(100).min(2),
  email: emailSchema,
  phone: trimmed(24).optional(),
  message: trimmed(5000).min(5),
});

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 70);
}

/** Converts FormData into a plain object, turning empty strings into undefined. */
export function formToObject(fd: FormData): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [k, v] of fd.entries()) {
    if (k.startsWith("$ACTION")) continue;
    if (typeof v === "string") out[k] = v === "" ? undefined : v;
  }
  return out;
}

export type FormState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  message?: string;
};

export function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}

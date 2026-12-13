import "server-only";
import { headers } from "next/headers";
import { isCountryCode } from "./countries";
import type { Locale } from "@/i18n/config";

/**
 * Best guess of the visitor's country, used only to pre-select the shipping destination.
 * Vercel adds the x-vercel-ip-country header; elsewhere we fall back to the language.
 */
export async function guessCountry(locale: Locale, blocked: string[]): Promise<string> {
  const h = await headers();
  const fromIp = (h.get("x-vercel-ip-country") ?? "").toUpperCase();
  if (isCountryCode(fromIp) && !blocked.includes(fromIp)) return fromIp;
  return locale === "he" ? "IL" : "";
}

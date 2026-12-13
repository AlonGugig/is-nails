import "server-only";
import { env } from "./env";
import type { Locale } from "@/i18n/config";

/**
 * Street search for the checkout address field (real streets from OpenStreetMap data).
 *  - Default: Photon (https://photon.komoot.io), free, no key, fair-use.
 *  - Optional: Geoapify (https://www.geoapify.com) when GEOAPIFY_API_KEY is set — free tier
 *    3,000 requests/day with guaranteed availability; recommended once the shop is busy.
 * Results are cached in memory so repeated searches don't hit the provider again.
 */

export type StreetResult = { street: string; city: string; postcode: string; state: string };

const TTL = 60 * 60 * 1000;
const MAX_ENTRIES = 1000;
const cache = new Map<string, { at: number; results: StreetResult[] }>();
const UA = "IS-Nails-Shop/1.0 (checkout address autocomplete)";

export async function searchStreets(query: string, country: string, locale: Locale): Promise<StreetResult[]> {
  const key = `${country}|${locale}|${query.toLowerCase()}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.results;

  const apiKey = env().GEOAPIFY_API_KEY;
  const raw = apiKey ? await geoapify(query, country, locale, apiKey) : await photon(query, country, locale);

  // Same street is often returned once per road segment → keep one per street + city
  const seen = new Set<string>();
  const results = raw
    .filter((r) => r.street)
    .filter((r) => {
      const k = `${r.street}|${r.city}`.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 8);

  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value!);
  cache.set(key, { at: Date.now(), results });
  return results;
}

type PhotonFeature = { properties: Record<string, string | undefined> };

async function photon(q: string, country: string, locale: Locale): Promise<StreetResult[]> {
  const u = new URL("https://photon.komoot.io/api/");
  u.searchParams.set("q", q);
  u.searchParams.set("limit", "15");
  u.searchParams.set("layer", "street");
  u.searchParams.set("countrycode", country);
  // Photon translates only to en/de/fr; otherwise the local name is returned (Hebrew in Israel)
  if (locale === "en") u.searchParams.set("lang", "en");
  const res = await fetch(u, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`Photon ${res.status}`);
  const json = (await res.json()) as { features?: PhotonFeature[] };
  return (json.features ?? [])
    .map((f) => f.properties)
    .filter((p) => p.countrycode?.toUpperCase() === country)
    .map((p) => ({
      street: p.name ?? "",
      city: p.city ?? p.town ?? p.village ?? p.locality ?? p.district ?? p.county ?? "",
      postcode: p.postcode ?? "",
      state: p.state ?? "",
    }));
}

async function geoapify(q: string, country: string, locale: Locale, apiKey: string): Promise<StreetResult[]> {
  const u = new URL("https://api.geoapify.com/v1/geocode/autocomplete");
  u.searchParams.set("text", q);
  u.searchParams.set("type", "street");
  u.searchParams.set("filter", `countrycode:${country.toLowerCase()}`);
  u.searchParams.set("lang", locale);
  u.searchParams.set("limit", "10");
  u.searchParams.set("format", "json");
  u.searchParams.set("apiKey", apiKey);
  const res = await fetch(u, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`Geoapify ${res.status}`);
  const json = (await res.json()) as { results?: Record<string, string | undefined>[] };
  return (json.results ?? []).map((r) => ({
    street: r.street ?? r.name ?? "",
    city: r.city ?? r.town ?? r.village ?? r.suburb ?? r.county ?? "",
    postcode: r.postcode ?? "",
    state: r.state ?? "",
  }));
}

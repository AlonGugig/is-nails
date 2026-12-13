import { NextResponse, type NextRequest } from "next/server";
import { searchStreets } from "@/lib/address";
import { isCountryCode } from "@/lib/countries";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/security";
import { isLocale } from "@/i18n/config";

/** GET /api/address/search?q=herzl&country=IL&lang=he → { results: [{ street, city, postcode, state }] } */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  // Remove control characters; the search box needs no more than 100 characters
  const q = (sp.get("q") ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 100);
  const country = (sp.get("country") ?? "").toUpperCase();
  const lang = sp.get("lang");
  if (q.length < 2 || !isCountryCode(country) || !isLocale(lang)) {
    return NextResponse.json({ results: [] }, { status: 400 });
  }
  if (!(await rateLimit(`addr:${await clientIp()}`, 60, 60))) {
    return NextResponse.json({ results: [], error: "rate_limited" }, { status: 429 });
  }
  try {
    const results = await searchStreets(q, country, lang);
    return NextResponse.json({ results }, { headers: { "Cache-Control": "private, max-age=300" } });
  } catch (e) {
    console.error("Address search failed", e);
    return NextResponse.json({ results: [], error: "unavailable" }, { status: 503 });
  }
}

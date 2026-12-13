import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/constants";

const LOCALES = ["he", "en", "es", "ru"];

/** First supported language from the browser's Accept-Language header; Israel → Hebrew; otherwise English. */
function detectLocale(request: NextRequest): string {
  const header = request.headers.get("accept-language") ?? "";
  const langs = header
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { lang: tag.toLowerCase().split("-")[0], q: q ? Number(q) : 1 };
    })
    .filter((x) => x.lang && Number.isFinite(x.q))
    .sort((a, b) => b.q - a.q);
  for (const { lang } of langs) {
    if (lang === "iw") return "he";
    if (LOCALES.includes(lang)) return lang;
  }
  const country = request.headers.get("x-vercel-ip-country");
  return !header || country === "IL" ? "he" : "en";
}

function buildCsp(nonce: string) {
  const dev = process.env.NODE_ENV !== "production";
  return [
    "default-src 'self'",
    // Only scripts carrying this request's nonce may run → blocks injected scripts (XSS).
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://*.public.blob.vercel-storage.com",
    "font-src 'self'",
    `connect-src 'self'${dev ? " ws: wss:" : ""}`,
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    // Allow posting/redirecting to the payment providers' hosted pages
    "form-action 'self' https://*.payplus.co.il https://www.paypal.com https://www.sandbox.paypal.com",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const first = pathname.split("/")[1];

  // 1. Locale prefix: /shop → /he/shop
  if (!LOCALES.includes(first)) {
    const locale = detectLocale(request);
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
    url.search = search;
    return NextResponse.redirect(url);
  }

  // 2. Quick gate for admin pages. (The real permission check happens on the server in
  //    every admin page and action — this only avoids rendering for anonymous visitors.)
  if (pathname.startsWith(`/${first}/admin`) && !request.cookies.has(SESSION_COOKIE)) {
    const url = request.nextUrl.clone();
    url.pathname = `/${first}/account/login`;
    url.search = `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }

  // 3. Per-request CSP nonce
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("content-security-policy", csp);
  return response;
}

export const config = {
  // Skip API routes, Next internals, uploaded images and files with an extension
  matcher: ["/((?!api|_next/static|_next/image|uploads|favicon.ico|robots.txt|sitemap.xml|icon|apple-icon|\\.well-known|.*\\.\\w+$).*)"],
};

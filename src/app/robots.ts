import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/he/admin", "/en/admin", "/he/account", "/en/account", "/he/checkout", "/en/checkout"] }],
    sitemap: `${base}/sitemap.xml`,
  };
}

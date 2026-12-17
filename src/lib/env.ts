import "server-only";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  APP_URL: z.url().transform((u) => u.replace(/\/+$/, "")),
  PAYMENT_PROVIDER: z.enum(["payplus", "mock", "none"]).default("none"),
  PAYPLUS_ENV: z.enum(["sandbox", "production"]).default("sandbox"),
  PAYPLUS_API_KEY: z.string().optional(),
  PAYPLUS_SECRET_KEY: z.string().optional(),
  PAYPLUS_PAYMENT_PAGE_UID: z.string().optional(),
  PAYPAL_ENV: z.enum(["sandbox", "live"]).default("sandbox"),
  PAYPAL_CLIENT_ID: z.string().optional(),
  PAYPAL_CLIENT_SECRET: z.string().optional(),
  PAYPAL_WEBHOOK_ID: z.string().optional(),
  // Random secret (32+ chars) used to encrypt two-factor secrets. Generate: openssl rand -base64 48
  APP_SECRET: z.string().min(32, "APP_SECRET must be at least 32 characters").optional(),
  // Optional: Geoapify key for the checkout street search (default: free Photon service)
  GEOAPIFY_API_KEY: z.string().optional(),
  // Optional: Google Cloud Translation key for the admin "Translate from Hebrew" button
  GOOGLE_TRANSLATE_API_KEY: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  ADMIN_NOTIFY_EMAIL: z.string().optional(),
  BLOB_READ_WRITE_TOKEN: z.string().optional(),
  UPLOAD_DIR: z.string().optional(),
});

export type Env = z.infer<typeof schema>;
let cached: Env | null = null;

/**
 * Validated server environment. Read lazily (not at import time) so `next build`
 * works without secrets. Throws a clear error when misconfigured.
 */
export function env(): Env {
  if (cached) return cached;
  // Treat empty strings as "not set"
  const raw = Object.fromEntries(
    Object.entries(process.env).map(([k, v]) => [k, v === "" ? undefined : v]),
  );
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(
      "Invalid environment configuration:\n" +
        parsed.error.issues.map((i) => ` - ${i.path.join(".")}: ${i.message}`).join("\n"),
    );
  }
  const e = parsed.data;
  if (e.NODE_ENV === "production" && e.PAYMENT_PROVIDER === "mock") {
    throw new Error("PAYMENT_PROVIDER=mock is not allowed in production.");
  }
  if (
    e.PAYMENT_PROVIDER === "payplus" &&
    (!e.PAYPLUS_API_KEY || !e.PAYPLUS_SECRET_KEY || !e.PAYPLUS_PAYMENT_PAGE_UID)
  ) {
    throw new Error("PayPlus selected but PAYPLUS_API_KEY / PAYPLUS_SECRET_KEY / PAYPLUS_PAYMENT_PAGE_UID are missing.");
  }
  if (e.PAYPAL_CLIENT_ID && !e.PAYPAL_CLIENT_SECRET) {
    throw new Error("PAYPAL_CLIENT_ID is set but PAYPAL_CLIENT_SECRET is missing.");
  }
  if (e.NODE_ENV === "production" && !e.APP_SECRET) {
    throw new Error("APP_SECRET is required in production (openssl rand -base64 48).");
  }
  if (e.NODE_ENV === "production" && !e.APP_URL.startsWith("https://")) {
    throw new Error("APP_URL must start with https:// in production.");
  }
  cached = e;
  return e;
}

// Shared constants. Safe to import from the proxy, server and client code.

// "__Host-" prefix forces Secure, Path=/ and no Domain → cookie cannot be set by subdomains.
export const SESSION_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-iris_session" : "iris_session";

export const SESSION_DAYS = 30;
export const ADMIN_SESSION_DAYS = 7;
// Short-lived cookie between the password step and the two-factor code step
export const TWO_FACTOR_COOKIE = process.env.NODE_ENV === "production" ? "__Host-iris_2fa" : "iris_2fa";
export const PASSWORD_MIN_LENGTH = 10;
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB (Vercel request limit is 4.5 MB)
export const PENDING_ORDER_TTL_MINUTES = 60; // unpaid orders release their stock after this
export const PRODUCTS_PER_PAGE = 12;
export const LOW_STOCK_THRESHOLD = 3;

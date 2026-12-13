import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { db } from "./db";
import { ADMIN_SESSION_DAYS, SESSION_COOKIE, SESSION_DAYS } from "./constants";
import { randomToken, sha256 } from "./security";

const BCRYPT_COST = 12;
// Used to keep login timing identical whether or not the email exists.
const DUMMY_HASH = "$2b$12$C6UzMDM.H6dfI/f/IKcEeO5x9Kp0Vg1u3nqoYQm0x5q9Kq3n6Yd5W";

export type SessionUser = { id: string; email: string; name: string; role: "CUSTOMER" | "ADMIN"; phone: string | null };

export function hashPassword(password: string) {
  return bcrypt.hash(password, BCRYPT_COST);
}

export async function verifyPassword(password: string, hash: string | null | undefined) {
  const ok = await bcrypt.compare(password, hash ?? DUMMY_HASH);
  return Boolean(hash) && ok;
}

export async function createSession(userId: string, role: "CUSTOMER" | "ADMIN" = "CUSTOMER") {
  const token = randomToken();
  // Admin sessions are shorter-lived
  const days = role === "ADMIN" ? ADMIN_SESSION_DAYS : SESSION_DAYS;
  const expiresAt = new Date(Date.now() + days * 86_400_000);
  await db.session.create({ data: { tokenHash: sha256(token), userId, expiresAt } });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: sha256(token) } });
  store.delete(SESSION_COOKIE);
}

/** Log out every other device, keeping the current session. */
export async function destroyOtherSessions(userId: string) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  await db.session.deleteMany({ where: { userId, ...(token ? { NOT: { tokenHash: sha256(token) } } : {}) } });
}

/** Invalidate every session of a user (e.g. after a password reset). */
export async function destroyAllSessions(userId: string) {
  await db.session.deleteMany({ where: { userId } });
}

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: { select: { id: true, email: true, name: true, role: true, phone: true } } },
  });
  if (!session) return null;
  if (session.expiresAt < new Date()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  return session.user;
});

/** For pages/layouts: redirects non-admins to the login page. */
export async function requireAdminPage(locale: string): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/${locale}/account/login?next=/${locale}/admin`);
  if (user.role !== "ADMIN") redirect(`/${locale}`);
  return user;
}

/** For server actions / route handlers: throws if not an admin. Always call this — never rely on the UI alone. */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") throw new Error("Unauthorized");
  return user;
}

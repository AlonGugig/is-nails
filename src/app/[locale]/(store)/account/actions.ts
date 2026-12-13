"use server";

import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, destroyAllSessions, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp, randomToken, safeRedirectPath, sha256 } from "@/lib/security";
import { sendAdminLoginAlert, sendPasswordReset, sendWelcome } from "@/lib/email";
import { decryptSecret, verifyTotp } from "@/lib/totp";
import { env } from "@/lib/env";
import { emailSchema, passwordSchema, type FormState } from "@/lib/validation";
import { getDictionary } from "@/i18n";
import { fmt, isLocale, type Locale } from "@/i18n/config";
import { PASSWORD_MIN_LENGTH, TWO_FACTOR_COOKIE } from "@/lib/constants";

export type LoginState = FormState & { twoFactor?: boolean };

async function finishLogin(user: { id: string; email: string; role: "CUSTOMER" | "ADMIN" }, locale: Locale, next: string | null) {
  await createSession(user.id, user.role);
  if (user.role === "ADMIN") {
    // Security alert to the owner on every admin login
    const h = await headers();
    await sendAdminLoginAlert({ email: user.email, ip: await clientIp(), userAgent: h.get("user-agent") ?? "" });
  }
  const fallback = user.role === "ADMIN" ? `/${locale}/admin` : `/${locale}/account`;
  redirect(safeRedirectPath(next, fallback));
}

function localeOf(fd: FormData): Locale {
  const l = String(fd.get("locale"));
  return isLocale(l) ? l : "he";
}

export async function login(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const locale = localeOf(fd);
  const t = getDictionary(locale);
  const email = emailSchema.safeParse(fd.get("email"));
  const password = z.string().min(1).max(200).safeParse(fd.get("password"));
  if (!email.success || !password.success) return { error: t.account.loginFailed };

  // Brute-force protection: per IP and per account
  const ip = await clientIp();
  const okIp = await rateLimit(`login-ip:${ip}`, 20, 900);
  const okAcct = await rateLimit(`login-acct:${email.data}`, 8, 900);
  if (!okIp || !okAcct) return { error: t.common.tooManyRequests };

  const user = await db.user.findUnique({ where: { email: email.data } });
  // verifyPassword runs bcrypt even when the user doesn't exist (same timing → no user enumeration)
  const valid = await verifyPassword(password.data, user?.passwordHash);
  if (!user || !valid) return { error: t.account.loginFailed };

  const next = String(fd.get("next") ?? "");
  if (user.totpEnabled && user.totpSecret) {
    // Password OK → second step: a short-lived challenge bound to an httpOnly cookie
    const token = randomToken();
    await db.loginChallenge.deleteMany({ where: { userId: user.id } });
    await db.loginChallenge.create({
      data: { tokenHash: sha256(token), userId: user.id, next: next.slice(0, 300), expiresAt: new Date(Date.now() + 10 * 60_000) },
    });
    (await cookies()).set(TWO_FACTOR_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    });
    return { twoFactor: true };
  }
  await finishLogin(user, locale, next);
  return {};
}

export async function verifyTwoFactor(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const locale = localeOf(fd);
  const t = getDictionary(locale);
  if (!(await rateLimit(`2fa-ip:${await clientIp()}`, 20, 900))) return { error: t.common.tooManyRequests, twoFactor: true };

  const store = await cookies();
  const token = store.get(TWO_FACTOR_COOKIE)?.value;
  const challenge = token && token.length < 100
    ? await db.loginChallenge.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } })
    : null;
  if (!challenge || challenge.expiresAt < new Date() || challenge.attempts >= 5) {
    if (challenge) await db.loginChallenge.delete({ where: { id: challenge.id } }).catch(() => {});
    store.delete(TWO_FACTOR_COOKIE);
    return { error: t.account.twoFactorExpired };
  }

  const u = challenge.user;
  const secret = u.totpSecret ? decryptSecret(u.totpSecret) : null;
  const step = secret ? verifyTotp(secret, String(fd.get("code") ?? ""), u.totpLastStep) : null;
  // Store the used time-step atomically so the same code can't be replayed
  const accepted =
    step !== null &&
    (await db.user.updateMany({
      where: { id: u.id, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] },
      data: { totpLastStep: step },
    })).count === 1;
  if (!accepted) {
    await db.loginChallenge.update({ where: { id: challenge.id }, data: { attempts: { increment: 1 } } });
    return { error: t.account.twoFactorInvalid, twoFactor: true };
  }

  await db.loginChallenge.delete({ where: { id: challenge.id } });
  store.delete(TWO_FACTOR_COOKIE);
  await finishLogin(u, locale, challenge.next);
  return {};
}

export async function register(_prev: FormState, fd: FormData): Promise<FormState> {
  const locale = localeOf(fd);
  const t = getDictionary(locale);
  if (!(await rateLimit(`register:${await clientIp()}`, 5, 3600))) return { error: t.common.tooManyRequests };

  const name = z.string().trim().min(2).max(100).safeParse(fd.get("name"));
  const email = emailSchema.safeParse(fd.get("email"));
  const password = passwordSchema.safeParse(fd.get("password"));
  if (!name.success) return { error: t.checkout.errInvalid, fieldErrors: { name: "1" } };
  if (!email.success) return { error: t.account.invalidEmail, fieldErrors: { email: "1" } };
  if (!password.success) return { error: fmt(t.account.passwordRules, { n: PASSWORD_MIN_LENGTH }), fieldErrors: { password: "1" } };
  if (fd.get("password") !== fd.get("confirm")) return { error: t.account.passwordMismatch, fieldErrors: { confirm: "1" } };

  const exists = await db.user.findUnique({ where: { email: email.data }, select: { id: true } });
  if (exists) return { error: t.account.registerFailed };

  const user = await db.user.create({
    data: { name: name.data, email: email.data, passwordHash: await hashPassword(password.data) },
  });
  await createSession(user.id);
  await sendWelcome(user.email, user.name, locale);
  redirect(safeRedirectPath(String(fd.get("next") ?? ""), `/${locale}/account`));
}

export async function logout(fd: FormData) {
  await destroySession();
  redirect(`/${localeOf(fd)}`);
}

export async function requestPasswordReset(_prev: FormState, fd: FormData): Promise<FormState> {
  const locale = localeOf(fd);
  const t = getDictionary(locale);
  if (!(await rateLimit(`reset:${await clientIp()}`, 5, 3600))) return { error: t.common.tooManyRequests };
  const email = emailSchema.safeParse(fd.get("email"));
  if (!email.success) return { error: t.account.invalidEmail };

  const user = await db.user.findUnique({ where: { email: email.data } });
  if (user && (await rateLimit(`reset-acct:${user.id}`, 3, 3600))) {
    const token = randomToken();
    await db.passwordResetToken.create({
      data: { tokenHash: sha256(token), userId: user.id, expiresAt: new Date(Date.now() + 3600_000) },
    });
    await sendPasswordReset(user.email, `${env().APP_URL}/${locale}/account/reset-password?token=${token}`, locale);
  }
  // Same response whether or not the account exists (prevents email enumeration)
  return { ok: true, message: t.account.resetSent };
}

export async function resetPassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const locale = localeOf(fd);
  const t = getDictionary(locale);
  if (!(await rateLimit(`reset-do:${await clientIp()}`, 10, 3600))) return { error: t.common.tooManyRequests };
  const token = z.string().min(20).max(100).safeParse(fd.get("token"));
  const password = passwordSchema.safeParse(fd.get("password"));
  if (!token.success) return { error: t.account.invalidToken };
  if (!password.success) return { error: fmt(t.account.passwordRules, { n: PASSWORD_MIN_LENGTH }) };
  if (fd.get("password") !== fd.get("confirm")) return { error: t.account.passwordMismatch };

  const record = await db.passwordResetToken.findUnique({ where: { tokenHash: sha256(token.data) } });
  if (!record || record.usedAt || record.expiresAt < new Date()) return { error: t.account.invalidToken };

  // Mark token used atomically so it can't be reused
  const used = await db.passwordResetToken.updateMany({ where: { id: record.id, usedAt: null }, data: { usedAt: new Date() } });
  if (used.count !== 1) return { error: t.account.invalidToken };

  await db.user.update({ where: { id: record.userId }, data: { passwordHash: await hashPassword(password.data) } });
  await destroyAllSessions(record.userId); // log out everywhere
  return { ok: true, message: t.account.resetDone };
}

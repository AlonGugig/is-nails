"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useI18n } from "@/components/I18nProvider";
import { FormMessage, SubmitButton } from "@/components/SubmitButton";
import { fmt } from "@/i18n/config";
import { PASSWORD_MIN_LENGTH } from "@/lib/constants";
import type { FormState } from "@/lib/validation";
import { login, register, requestPasswordReset, resetPassword, verifyTwoFactor, type LoginState } from "./actions";

function Input({ label, name, invalid, hint, ...rest }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; name: string; invalid?: boolean; hint?: string }) {
  return (
    <div>
      <label htmlFor={name} className="label">{label}</label>
      <input id={name} name={name} className="input" aria-invalid={invalid} aria-describedby={hint ? `${name}-hint` : undefined} {...rest} />
      {hint && <p id={`${name}-hint`} className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const { t, locale } = useI18n();
  const [state, action] = useActionState<LoginState, FormData>(login, {});
  if (state.twoFactor) return <TwoFactorForm />;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="next" value={next ?? ""} />
      <Input label={t.account.email} name="email" type="email" autoComplete="email" required dir="ltr" maxLength={254} />
      <Input label={t.account.password} name="password" type="password" autoComplete="current-password" required maxLength={200} />
      <FormMessage error={state.error} />
      <SubmitButton className="btn-primary w-full" pendingText="…">{t.nav.login}</SubmitButton>
      <div className="flex justify-between text-sm">
        <Link href={`/${locale}/account/forgot-password`} className="underline">{t.account.forgot}</Link>
        <Link href={`/${locale}/account/register${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="underline">{t.nav.register}</Link>
      </div>
    </form>
  );
}

function TwoFactorForm() {
  const { t, locale } = useI18n();
  const [state, action] = useActionState<LoginState, FormData>(verifyTwoFactor, { twoFactor: true });
  return (
    <form action={action} className="space-y-4">
      <h2 className="text-lg font-semibold">{t.account.twoFactorTitle}</h2>
      <p className="text-sm text-muted">{t.account.twoFactorPrompt}</p>
      <input type="hidden" name="locale" value={locale} />
      <Input label={t.account.twoFactorCode} name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}"
        maxLength={7} required autoFocus dir="ltr" className="input text-center text-2xl tracking-[0.4em]" />
      <FormMessage error={state.error} />
      {!state.twoFactor ? (
        // The login step expired → start over
        <Link href={`/${locale}/account/login`} className="btn-outline w-full">{t.nav.login}</Link>
      ) : (
        <SubmitButton className="btn-primary w-full" pendingText="…">{t.account.twoFactorVerify}</SubmitButton>
      )}
    </form>
  );
}

export function RegisterForm({ next }: { next?: string }) {
  const { t, locale } = useI18n();
  const [state, action] = useActionState<FormState, FormData>(register, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="next" value={next ?? ""} />
      <Input label={t.account.name} name="name" autoComplete="name" required maxLength={100} invalid={!!fe.name} />
      <Input label={t.account.email} name="email" type="email" autoComplete="email" required dir="ltr" maxLength={254} invalid={!!fe.email} />
      <Input label={t.account.password} name="password" type="password" autoComplete="new-password" required minLength={PASSWORD_MIN_LENGTH} maxLength={200}
        invalid={!!fe.password} hint={fmt(t.account.passwordRules, { n: PASSWORD_MIN_LENGTH })} />
      <Input label={t.account.confirmPassword} name="confirm" type="password" autoComplete="new-password" required maxLength={200} invalid={!!fe.confirm} />
      <FormMessage error={state.error} />
      <SubmitButton className="btn-primary w-full" pendingText="…">{t.nav.register}</SubmitButton>
      <p className="text-center text-sm">
        {t.account.haveAccount} <Link href={`/${locale}/account/login`} className="underline">{t.nav.login}</Link>
      </p>
    </form>
  );
}

export function ForgotForm() {
  const { t, locale } = useI18n();
  const [state, action] = useActionState<FormState, FormData>(requestPasswordReset, {});
  if (state.ok) return <FormMessage message={state.message} />;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      <Input label={t.account.email} name="email" type="email" autoComplete="email" required dir="ltr" maxLength={254} />
      <FormMessage error={state.error} />
      <SubmitButton className="btn-primary w-full" pendingText={t.common.sending}>{t.account.sendReset}</SubmitButton>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const { t, locale } = useI18n();
  const [state, action] = useActionState<FormState, FormData>(resetPassword, {});
  if (state.ok) {
    return (
      <div className="space-y-4">
        <FormMessage message={state.message} />
        <Link href={`/${locale}/account/login`} className="btn-primary w-full">{t.nav.login}</Link>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="token" value={token} />
      <Input label={t.account.newPassword} name="password" type="password" autoComplete="new-password" required minLength={PASSWORD_MIN_LENGTH} maxLength={200}
        hint={fmt(t.account.passwordRules, { n: PASSWORD_MIN_LENGTH })} />
      <Input label={t.account.confirmPassword} name="confirm" type="password" autoComplete="new-password" required maxLength={200} />
      <FormMessage error={state.error} />
      <SubmitButton className="btn-primary w-full" pendingText={t.common.saving}>{t.account.setPassword}</SubmitButton>
    </form>
  );
}

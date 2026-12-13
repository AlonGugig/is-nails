"use client";

import { useActionState } from "react";
import { useI18n } from "@/components/I18nProvider";
import { FormMessage, SubmitButton } from "@/components/SubmitButton";
import type { FormState } from "@/lib/validation";
import { sendContact } from "./actions";

export function ContactForm() {
  const { t, locale } = useI18n();
  const [state, action] = useActionState<FormState, FormData>(sendContact, {});
  const fe = state.fieldErrors ?? {};

  if (state.ok) return <FormMessage message={state.message} />;

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      {/* Honeypot field — hidden from humans */}
      <div aria-hidden className="absolute -start-[9999px] h-0 w-0 overflow-hidden">
        <label>Website<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="label">{t.contact.name} *</label>
          <input id="name" name="name" required maxLength={100} autoComplete="name" className="input" aria-invalid={!!fe.name} />
        </div>
        <div>
          <label htmlFor="email" className="label">{t.contact.email} *</label>
          <input id="email" name="email" type="email" required maxLength={254} autoComplete="email" dir="ltr" className="input" aria-invalid={!!fe.email} />
        </div>
      </div>
      <div>
        <label htmlFor="phone" className="label">{t.contact.phone}</label>
        <input id="phone" name="phone" type="tel" maxLength={20} autoComplete="tel" dir="ltr" className="input" />
      </div>
      <div>
        <label htmlFor="message" className="label">{t.contact.message} *</label>
        <textarea id="message" name="message" required minLength={5} maxLength={5000} rows={6} className="input" aria-invalid={!!fe.message} />
      </div>
      <FormMessage error={state.error} />
      <SubmitButton pendingText={t.common.sending}>{t.contact.send}</SubmitButton>
    </form>
  );
}

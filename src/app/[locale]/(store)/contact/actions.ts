"use server";

import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/security";
import { sendContactNotification } from "@/lib/email";
import { contactSchema, fieldErrorsFrom, formToObject, type FormState } from "@/lib/validation";
import { getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";

export async function sendContact(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = String(formData.get("locale"));
  const t = getDictionary(isLocale(raw) ? raw : "he");

  // Honeypot: real users never fill this hidden field; bots usually do.
  if (formData.get("website")) return { ok: true, message: t.contact.sent };

  if (!(await rateLimit(`contact:${await clientIp()}`, 5, 3600))) return { error: t.common.tooManyRequests };

  const parsed = contactSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { error: t.checkout.errInvalid, fieldErrors: fieldErrorsFrom(parsed.error) };

  const msg = await db.contactMessage.create({ data: parsed.data });
  await sendContactNotification(msg);
  return { ok: true, message: t.contact.sent };
}

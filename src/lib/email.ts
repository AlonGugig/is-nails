import "server-only";
import { env } from "./env";
import { escapeHtml } from "./security";
import { formatPrice } from "./money";
import { getSettings, ownerEmail, trackingLink, type Settings } from "./settings";
import { countryName } from "./countries";
import { getDictionary } from "@/i18n";
import { dirOf, fmt, isLocale, loc, type Locale } from "@/i18n/config";

// ─────────────────────────────────────────────────────────────────────────────
// Automatic emails
//   Customer (in the customer's language): order confirmed, preparing, shipped (with tracking),
//     delivered, cancelled, refunded, welcome, password reset.
//   Owner (Hebrew, to Admin → Settings → "notification email"): new order, low stock,
//     contact message, admin login alert, payment problem.
// Without RESEND_API_KEY, emails are printed to the server console (development).
// ─────────────────────────────────────────────────────────────────────────────

type Mail = { to: string; subject: string; html: string; replyTo?: string };

export type SendResult = { ok: true } | { ok: false; dev: true } | { ok: false; dev?: false; error: string };

export async function sendEmail(mail: Mail): Promise<SendResult> {
  const e = env();
  if (!e.RESEND_API_KEY || !e.EMAIL_FROM) {
    console.info(`[email:dev] To: ${mail.to}\nSubject: ${mail.subject}\n${mail.html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 700)}`);
    return { ok: false, dev: true };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${e.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: e.EMAIL_FROM,
        to: [mail.to],
        subject: mail.subject.replace(/[\r\n]+/g, " ").slice(0, 200),
        html: mail.html,
        ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      const detail = (await res.text()).slice(0, 300);
      console.error("Email send failed", res.status, detail);
      return { ok: false, error: `${res.status} ${detail}` };
    }
    return { ok: true };
  } catch (err) {
    console.error("Email send error", err);
    return { ok: false, error: err instanceof Error ? err.message : "network error" };
  }
}

/** Admin → Settings → "Send a test email". */
export async function sendTestEmail(to: string): Promise<SendResult> {
  const s = await getSettings();
  const body = `${h2("✅ מייל בדיקה")}
${p("אם המייל הזה הגיע — מערכת המיילים של החנות עובדת. הזמנות, עדכוני משלוח והודעות יישלחו כרגיל.")}
${p("If you received this email, the shop's email system works.", true)}`;
  return sendEmail({ to, subject: `✅ ${s.storeName} — מייל בדיקה / test email`, html: layout("he", s, body) });
}

const C = { bg: "#fae1e3", ink: "#3d2b35", muted: "#7a6670", gold: "#a8802f", brand: "#8e5a9e", line: "#f0d9de" };

function layout(locale: Locale, s: Settings, body: string) {
  const dir = dirOf(locale);
  const align = dir === "rtl" ? "right" : "left";
  const app = env().APP_URL;
  const contact = [s.contactEmail, s.contactPhone].filter(Boolean).map(escapeHtml).join(" · ");
  return `<!doctype html><html lang="${locale}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;background:${C.bg};font-family:Arial,Helvetica,sans-serif;color:${C.ink}">
<div style="max-width:560px;margin:0 auto;padding:24px 16px">
  <div style="text-align:center;margin-bottom:16px">
    <a href="${app}/${locale}"><img src="${app}/brand/logo-email.jpg" width="96" height="96" alt="${escapeHtml(s.storeName)}" style="border-radius:50%;border:3px solid #fff"></a>
  </div>
  <div style="background:#fff;border-radius:16px;padding:28px 24px;text-align:${align};line-height:1.6;font-size:15px">${body}</div>
  <p style="text-align:center;color:${C.muted};font-size:12px;margin-top:16px">${escapeHtml(s.storeName)}${contact ? `<br>${contact}` : ""}</p>
</div></body></html>`;
}

const h2 = (text: string) => `<h2 style="margin:0 0 12px;font-size:20px;color:${C.ink}">${escapeHtml(text)}</h2>`;
const p = (text: string, muted = false) =>
  `<p style="margin:0 0 12px;${muted ? `color:${C.muted};font-size:13px` : ""}">${escapeHtml(text)}</p>`;
const button = (href: string, label: string) =>
  `<p style="margin:20px 0"><a href="${escapeHtml(href)}" style="display:inline-block;background:${C.brand};color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">${escapeHtml(label)}</a></p>`;

type OrderItemForEmail = { nameHe: string; nameEn: string; unitPrice: number; quantity: number };
export type OrderForEmail = {
  id: string;
  number: number;
  accessToken: string;
  email: string;
  customerName: string;
  phone: string;
  locale: string;
  subtotal: number;
  discount: number;
  shippingCost: number;
  total: number;
  shippingMethod: "DELIVERY" | "PICKUP";
  shippingService: string | null;
  country: string;
  region: string | null;
  address: string | null;
  city: string | null;
  zip: string | null;
  notes: string | null;
  weightGrams: number;
  trackingNumber?: string | null;
  adminNotes?: string | null;
  items: OrderItemForEmail[];
};

const localeOf = (o: { locale: string }): Locale => (isLocale(o.locale) ? o.locale : "he");

function orderLink(o: OrderForEmail, locale: Locale) {
  return `${env().APP_URL}/${locale}/checkout/success?order=${encodeURIComponent(o.id)}&token=${encodeURIComponent(o.accessToken)}&view=1`;
}

function orderTable(o: OrderForEmail, locale: Locale) {
  const t = getDictionary(locale);
  const cell = "padding:6px 0;border-bottom:1px solid " + C.line;
  const end = dirOf(locale) === "rtl" ? "left" : "right";
  const rows = o.items
    .map((i) => `<tr><td style="${cell}">${escapeHtml(loc(i, "name", locale))} × ${i.quantity}</td><td style="${cell};text-align:${end};white-space:nowrap">${formatPrice(i.unitPrice * i.quantity, locale)}</td></tr>`)
    .join("");
  const line = (label: string, value: string, bold = false) =>
    `<tr><td style="padding:4px 0;${bold ? "font-weight:bold;font-size:16px" : ""}">${escapeHtml(label)}</td><td style="padding:4px 0;text-align:${end};white-space:nowrap;${bold ? "font-weight:bold;font-size:16px" : ""}">${value}</td></tr>`;
  return `<table role="presentation" style="width:100%;border-collapse:collapse;font-size:14px;margin:16px 0">${rows}
${line(t.common.subtotal, formatPrice(o.subtotal, locale))}
${o.discount ? line(t.common.discount, "-" + formatPrice(o.discount, locale)) : ""}
${line(t.common.shipping, o.shippingCost ? formatPrice(o.shippingCost, locale) : escapeHtml(t.common.free))}
${line(t.common.total, formatPrice(o.total, locale), true)}
</table>`;
}

function serviceName(o: { shippingService: string | null; shippingMethod: string }, locale: Locale) {
  const t = getDictionary(locale);
  const id = o.shippingMethod === "PICKUP" ? "pickup" : o.shippingService;
  return id && id in t.shipping.services ? t.shipping.services[id as keyof typeof t.shipping.services] : "";
}

function addressBlock(o: OrderForEmail, locale: Locale) {
  const t = getDictionary(locale);
  if (o.shippingMethod === "PICKUP") return `<p style="margin:0 0 12px"><b>${escapeHtml(t.email.shippingMethod)}:</b> ${escapeHtml(t.shipping.services.pickup)}</p>`;
  const lines = [o.customerName, o.address, [o.city, o.region, o.zip].filter(Boolean).join(", "), countryName(o.country, locale)]
    .filter(Boolean)
    .map((l) => escapeHtml(String(l)))
    .join("<br>");
  return `<p style="margin:0 0 4px"><b>${escapeHtml(t.email.shipTo)}:</b></p><p style="margin:0 0 12px">${lines}</p>
<p style="margin:0 0 12px"><b>${escapeHtml(t.email.shippingMethod)}:</b> ${escapeHtml(serviceName(o, locale))}</p>`;
}

// ─── Customer emails ─────────────────────────────────────────────────

export async function sendOrderConfirmation(o: OrderForEmail) {
  const locale = localeOf(o);
  const t = getDictionary(locale);
  const s = await getSettings();
  const body = `${h2(fmt(t.email.greeting, { name: o.customerName }))}
${p(t.email.confirmedIntro)}
<p style="margin:0 0 12px"><b>${escapeHtml(t.account.order)} #${o.number}</b></p>
${orderTable(o, locale)}
${addressBlock(o, locale)}
${p(t.email.confirmedNext)}
${o.country !== "IL" ? p(t.email.customsNote, true) : ""}
${button(orderLink(o, locale), t.email.viewOrder)}
${p(t.email.questions, true)}`;
  await sendEmail({
    to: o.email,
    subject: fmt(t.email.confirmedSubject, { number: o.number, store: s.storeName }),
    html: layout(locale, s, body),
    replyTo: s.contactEmail || undefined,
  });
}

export type CustomerStatus = "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED" | "REFUNDED";

/** Status-change email to the customer (sent when the admin updates the order). */
export async function sendOrderStatusEmail(o: OrderForEmail, status: CustomerStatus) {
  const locale = localeOf(o);
  const t = getDictionary(locale);
  const s = await getSettings();
  const e = t.email;
  const vars = { number: o.number, store: s.storeName, amount: formatPrice(o.total, locale) };
  const content: Record<CustomerStatus, { subject: string; text: string }> = {
    PROCESSING: { subject: e.processingSubject, text: e.processingText },
    SHIPPED: { subject: e.shippedSubject, text: e.shippedText },
    DELIVERED: { subject: e.deliveredSubject, text: e.deliveredText },
    CANCELLED: { subject: e.cancelledSubject, text: e.cancelledText },
    REFUNDED: { subject: e.refundedSubject, text: e.refundedText },
  };
  const c = content[status];

  let extra = "";
  if (status === "SHIPPED") {
    extra += addressBlock(o, locale);
    if (o.trackingNumber) {
      extra += `<p style="margin:0 0 12px"><b>${escapeHtml(e.trackingNumber)}:</b> <span dir="ltr" style="font-family:monospace;font-size:16px">${escapeHtml(o.trackingNumber)}</span></p>`;
      const link = trackingLink(s, o.trackingNumber);
      if (link) extra += button(link, e.trackButton) + p(e.trackNote, true);
    }
    if (o.country !== "IL") extra += p(e.customsNote, true);
  }
  if (status === "PROCESSING" || status === "SHIPPED") extra += orderTable(o, locale);

  const body = `${h2(fmt(e.greeting, { name: o.customerName }))}
${p(fmt(c.text, vars))}
<p style="margin:0 0 12px"><b>${escapeHtml(t.account.order)} #${o.number}</b> · ${escapeHtml(t.status[status])}</p>
${extra}
${button(orderLink(o, locale), e.viewOrder)}
${p(e.questions, true)}`;
  await sendEmail({ to: o.email, subject: fmt(c.subject, vars), html: layout(locale, s, body), replyTo: s.contactEmail || undefined });
}

export async function sendWelcome(to: string, name: string, locale: Locale) {
  const t = getDictionary(locale);
  const s = await getSettings();
  const body = `${h2(fmt(t.email.greeting, { name }))}
${p(t.email.welcomeText)}
${button(`${env().APP_URL}/${locale}/shop`, t.home.heroCta)}
${p(t.email.questions, true)}`;
  await sendEmail({ to, subject: fmt(t.email.welcomeSubject, { store: s.storeName }), html: layout(locale, s, body), replyTo: s.contactEmail || undefined });
}

export async function sendPasswordReset(to: string, link: string, locale: Locale) {
  const s = await getSettings();
  const t = getDictionary(locale);
  const body = `${h2(t.account.forgotTitle)}
${p(t.email.resetText)}
${button(link, t.account.setPassword)}`;
  await sendEmail({ to, subject: `${s.storeName} — ${t.account.forgotTitle}`, html: layout(locale, s, body) });
}

// ─── Owner emails (Hebrew) ───────────────────────────────────────────

async function toOwner(subject: string, body: string, replyTo?: string) {
  const to = await ownerEmail();
  if (!to) return;
  const s = await getSettings();
  await sendEmail({ to, subject, html: layout("he", s, body), replyTo });
}

export async function sendAdminNewOrder(o: OrderForEmail) {
  const app = env().APP_URL;
  const body = `${h2(`🛍️ הזמנה חדשה #${o.number}`)}
<p style="margin:0 0 12px"><b>${escapeHtml(o.customerName)}</b><br><a href="mailto:${escapeHtml(o.email)}">${escapeHtml(o.email)}</a><br><span dir="ltr">${escapeHtml(o.phone)}</span></p>
${addressBlock(o, "he")}
<p style="margin:0 0 12px">משקל משוער לחבילה: ${o.weightGrams} גרם · שפת הלקוח/ה: ${escapeHtml(o.locale)}</p>
${o.notes ? `<p style="margin:0 0 12px;background:#fff7e6;padding:8px;border-radius:8px">הערות: ${escapeHtml(o.notes)}</p>` : ""}
${o.adminNotes ? `<p style="margin:0 0 12px;background:#fff1f1;padding:8px;border-radius:8px">${escapeHtml(o.adminNotes)}</p>` : ""}
${orderTable(o, "he")}
${o.country !== "IL" ? p("משלוח לחו״ל — יש למלא הצהרת מכס (CN22) בסניף הדואר.", true) : ""}
${button(`${app}/he/admin/orders/${o.id}`, "לטיפול בהזמנה")}`;
  await toOwner(`🛍️ הזמנה חדשה #${o.number} — ${formatPrice(o.total, "he")}`, body, o.email);
}

export async function sendAdminLowStock(products: { nameHe: string; stock: number }[]) {
  const list = products.map((x) => `<li>${escapeHtml(x.nameHe)} — נותרו ${x.stock}</li>`).join("");
  await toOwner("⚠️ מלאי נמוך", `${h2("⚠️ מלאי נמוך")}<ul>${list}</ul>${button(`${env().APP_URL}/he/admin/products`, "לניהול המוצרים")}`);
}

export async function sendContactNotification(msg: { name: string; email: string; phone?: string | null; message: string }) {
  const body = `${h2("✉️ הודעה חדשה מהאתר")}
<p style="margin:0 0 12px"><b>${escapeHtml(msg.name)}</b><br>${escapeHtml(msg.email)}<br><span dir="ltr">${escapeHtml(msg.phone ?? "")}</span></p>
<p style="white-space:pre-wrap;background:#faf5f7;padding:12px;border-radius:8px">${escapeHtml(msg.message)}</p>
${p("אפשר להשיב ישירות למייל הזה.", true)}`;
  await toOwner(`✉️ הודעה מ-${msg.name}`.slice(0, 120), body, msg.email);
}

export async function sendAdminLoginAlert(info: { email: string; ip: string; userAgent: string }) {
  const when = new Date().toLocaleString("he-IL", { timeZone: "Asia/Jerusalem" });
  const body = `${h2("🔐 כניסה לממשק הניהול")}
${p(`בוצעה כניסה לחשבון הניהול ${info.email}.`)}
<p style="margin:0 0 12px;font-size:13px">זמן: ${escapeHtml(when)}<br>כתובת IP: <span dir="ltr">${escapeHtml(info.ip)}</span><br>דפדפן: <span dir="ltr">${escapeHtml(info.userAgent.slice(0, 160))}</span></p>
${p("אם זו לא את/ה — החליפו סיסמה מיד (ניהול ← אבטחה) והתנתקו מכל המכשירים.", true)}`;
  await toOwner("🔐 כניסה לממשק הניהול", body);
}

export async function sendAdminPaymentProblem(orderNumber: number, detail: string) {
  const body = `${h2(`⚠️ בעיה בתשלום — הזמנה #${orderNumber}`)}
${p("הסכום ששולם אינו תואם לסכום ההזמנה, ולכן ההזמנה לא סומנה כשולמה. בדקו בממשק חברת הסליקה.")}
${p(detail, true)}`;
  await toOwner(`⚠️ בעיה בתשלום — הזמנה #${orderNumber}`, body);
}

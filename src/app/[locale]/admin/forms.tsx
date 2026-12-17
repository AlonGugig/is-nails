"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useI18n } from "@/components/I18nProvider";
import { agorotToShekels } from "@/lib/money";
import { SERVICE_IDS, SERVICE_ZONES, WEIGHT_BRACKETS, type RateTable } from "@/lib/shipping";
import { fmt } from "@/i18n/config";
import { ActionForm, Checkbox, Field, ImageUploader } from "./components";
import {
  changePassword,
  confirmTwoFactor,
  createCoupon,
  disableTwoFactor,
  logoutOtherDevices,
  saveCategory,
  saveProduct,
  saveSettings,
  saveShippingRates,
  sendTestEmailAction,
  translateFromHebrewAction,
  updateOrder,
} from "./actions";

type CategoryOption = { id: string; nameHe: string; nameEn: string; parentId?: string | null };

/** Optional Spanish/Russian fields, collapsed by default. */
function MoreLanguages({ values, fields }: { values?: Record<string, string>; fields: ("name" | "description")[] }) {
  const { t } = useI18n();
  const a = t.admin;
  const filled = !!values && Object.values(values).some(Boolean);
  return (
    <details className="sm:col-span-2" open={filled}>
      <summary className="cursor-pointer text-sm font-medium text-brand">{a.moreLanguages}</summary>
      <p className="mt-1 text-xs text-muted">{a.moreLanguagesHelp}</p>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        {fields.includes("name") && <Field label={a.nameEs} name="nameEs" defaultValue={values?.nameEs} maxLength={200} dir="ltr" lang="es" />}
        {fields.includes("name") && <Field label={a.nameRu} name="nameRu" defaultValue={values?.nameRu} maxLength={200} dir="ltr" lang="ru" />}
        {fields.includes("description") && <Field label={a.descriptionEs} name="descriptionEs" defaultValue={values?.descriptionEs} textarea rows={4} maxLength={10000} dir="ltr" lang="es" />}
        {fields.includes("description") && <Field label={a.descriptionRu} name="descriptionRu" defaultValue={values?.descriptionRu} textarea rows={4} maxLength={10000} dir="ltr" lang="ru" />}
      </div>
    </details>
  );
}

const TRANSLATED_FIELDS = ["nameEn", "descriptionEn", "nameEs", "descriptionEs", "nameRu", "descriptionRu"] as const;

/**
 * "Translate from Hebrew": fills the English/Spanish/Russian name and description from the
 * Hebrew ones. Only EMPTY fields are filled, so nothing typed by hand is ever overwritten.
 */
function TranslateButton() {
  const { t } = useI18n();
  const a = t.admin;
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  function run(btn: HTMLButtonElement) {
    const form = btn.closest("form");
    if (!form) return;
    const el = (n: string) => form.elements.namedItem(n) as HTMLInputElement | HTMLTextAreaElement | null;
    const empty = TRANSLATED_FIELDS.filter((n) => el(n) && !el(n)!.value.trim());
    if (!empty.length) return setMsg({ text: a.translateNothing, ok: false });
    setMsg(null);
    startTransition(async () => {
      const r = await translateFromHebrewAction({ nameHe: el("nameHe")?.value ?? "", descriptionHe: el("descriptionHe")?.value ?? "" });
      if (!r.ok) {
        const m = { NOT_CONFIGURED: a.translateNotConfigured, EMPTY: a.translateEmpty, RATE_LIMITED: a.translateRateLimited, FAILED: a.translateFailed };
        return setMsg({ text: m[r.error], ok: false });
      }
      let filled = 0;
      for (const n of empty) {
        const v = r.values[n];
        if (v) { el(n)!.value = v; filled++; }
      }
      form.querySelectorAll("details").forEach((d) => (d.open = true)); // show the Spanish/Russian fields
      setMsg({ text: fmt(a.translateDone, { n: filled }), ok: true });
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
      <button type="button" className="btn-outline" disabled={pending} onClick={(e) => run(e.currentTarget)}>
        {pending ? a.translating : a.translateBtn}
      </button>
      <p className="text-xs text-muted">{a.translateHelp}</p>
      {msg && <p role="status" className={`w-full text-sm ${msg.ok ? "text-green-700" : "text-red-700"}`}>{msg.text}</p>}
    </div>
  );
}

export type ProductFormData = {
  id?: string;
  nameHe: string;
  nameEn: string;
  nameEs: string;
  nameRu: string;
  slug: string;
  descriptionHe: string;
  descriptionEn: string;
  descriptionEs: string;
  descriptionRu: string;
  price: number;
  salePrice: number | null;
  stock: number;
  weightGrams: number;
  sku: string | null;
  categoryId: string | null;
  isActive: boolean;
  isFeatured: boolean;
  images: string[];
};

export function ProductForm({ product, categories }: { product?: ProductFormData; categories: CategoryOption[] }) {
  const { t, locale } = useI18n();
  const p = product;
  return (
    <ActionForm action={saveProduct}>
      {(s) => {
        const fe = s.fieldErrors ?? {};
        return (
          <>
            {p?.id && <input type="hidden" name="id" value={p.id} />}
            <section className="card grid gap-4 p-6 sm:grid-cols-2">
              <Field label={t.admin.nameHe} name="nameHe" defaultValue={p?.nameHe} required maxLength={200} error={fe.nameHe} dir="rtl" />
              <Field label={t.admin.nameEn} name="nameEn" defaultValue={p?.nameEn} required maxLength={200} error={fe.nameEn} dir="ltr" />
              <Field label={t.admin.descriptionHe} name="descriptionHe" defaultValue={p?.descriptionHe} textarea maxLength={10000} dir="rtl" />
              <Field label={t.admin.descriptionEn} name="descriptionEn" defaultValue={p?.descriptionEn} textarea maxLength={10000} dir="ltr" />
              <TranslateButton />
              <MoreLanguages fields={["name", "description"]}
                values={p && { nameEs: p.nameEs, nameRu: p.nameRu, descriptionEs: p.descriptionEs, descriptionRu: p.descriptionRu }} />
            </section>

            <section className="card grid gap-4 p-6 sm:grid-cols-3">
              <Field label={t.admin.price} name="price" inputMode="decimal" required defaultValue={p ? agorotToShekels(p.price) : ""} error={fe.price} dir="ltr" />
              <Field label={t.admin.salePrice} name="salePrice" inputMode="decimal" defaultValue={p?.salePrice != null ? agorotToShekels(p.salePrice) : ""} error={fe.salePrice} dir="ltr" />
              <Field label={t.admin.stock} name="stock" type="number" min={0} required defaultValue={p?.stock ?? 1} error={fe.stock} dir="ltr" />
              <Field label={t.admin.weight} name="weightGrams" type="number" min={1} max={30000} required defaultValue={p?.weightGrams ?? 100}
                error={fe.weightGrams} hint={t.admin.weightHelp} dir="ltr" />
              <div>
                <label htmlFor="categoryId" className="label">{t.admin.category}</label>
                <select id="categoryId" name="categoryId" defaultValue={p?.categoryId ?? ""} className="input">
                  <option value="">{t.admin.noCategory}</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{locale === "he" ? c.nameHe : c.nameEn}</option>
                  ))}
                </select>
              </div>
              <Field label={t.admin.sku} name="sku" defaultValue={p?.sku ?? ""} maxLength={64} error={fe.sku} dir="ltr" />
              <Field label={t.admin.slug} name="slug" defaultValue={p?.slug} maxLength={80} error={fe.slug} hint={t.admin.slugHelp} dir="ltr" />
              <div className="flex flex-col gap-3 sm:col-span-3 sm:flex-row sm:gap-8">
                <Checkbox label={t.admin.active} name="isActive" defaultChecked={p?.isActive ?? true} />
                <Checkbox label={t.admin.featured} name="isFeatured" defaultChecked={p?.isFeatured ?? false} />
              </div>
            </section>

            <section className="card p-6">
              <h2 className="mb-4 font-semibold">{t.admin.images}</h2>
              <ImageUploader name="images" initial={p?.images ?? []} />
            </section>
          </>
        );
      }}
    </ActionForm>
  );
}

export type CategoryFormData = {
  id?: string;
  nameHe: string;
  nameEn: string;
  nameEs: string;
  nameRu: string;
  slug: string;
  descriptionHe: string;
  descriptionEn: string;
  descriptionEs: string;
  descriptionRu: string;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
  image: string | null;
};

export function CategoryForm({ category, parents }: { category?: CategoryFormData; parents: CategoryOption[] }) {
  const { t, locale } = useI18n();
  const c = category;
  return (
    <ActionForm action={saveCategory}>
      {(s) => {
        const fe = s.fieldErrors ?? {};
        return (
          <div className="card grid gap-4 p-6 sm:grid-cols-2">
            {c?.id && <input type="hidden" name="id" value={c.id} />}
            <Field label={t.admin.nameHe} name="nameHe" defaultValue={c?.nameHe} required maxLength={100} error={fe.nameHe} dir="rtl" />
            <Field label={t.admin.nameEn} name="nameEn" defaultValue={c?.nameEn} required maxLength={100} error={fe.nameEn} dir="ltr" />
            <Field label={t.admin.descriptionHe} name="descriptionHe" defaultValue={c?.descriptionHe} textarea rows={3} maxLength={2000} dir="rtl" />
            <Field label={t.admin.descriptionEn} name="descriptionEn" defaultValue={c?.descriptionEn} textarea rows={3} maxLength={2000} dir="ltr" />
            <TranslateButton />
            <MoreLanguages fields={["name", "description"]}
              values={c && { nameEs: c.nameEs, nameRu: c.nameRu, descriptionEs: c.descriptionEs, descriptionRu: c.descriptionRu }} />
            <div>
              <label htmlFor="parentId" className="label">{t.admin.parent}</label>
              <select id="parentId" name="parentId" defaultValue={c?.parentId ?? ""} className="input" aria-invalid={!!fe.parentId}>
                <option value="">{t.admin.noParent}</option>
                {parents.filter((x) => x.id !== c?.id && !x.parentId).map((x) => (
                  <option key={x.id} value={x.id}>{locale === "he" ? x.nameHe : x.nameEn}</option>
                ))}
              </select>
            </div>
            <Field label={t.admin.sortOrder} name="sortOrder" type="number" defaultValue={c?.sortOrder ?? 0} dir="ltr" />
            <Field label={t.admin.slug} name="slug" defaultValue={c?.slug} maxLength={80} error={fe.slug} hint={t.admin.slugHelp} dir="ltr" />
            <div className="flex items-end pb-2">
              <Checkbox label={t.admin.active} name="isActive" defaultChecked={c?.isActive ?? true} />
            </div>
            <div className="sm:col-span-2">
              <p className="label">{t.admin.image}</p>
              <ImageUploader name="images" initial={c?.image ? [c.image] : []} max={1} />
            </div>
          </div>
        );
      }}
    </ActionForm>
  );
}

const STATUSES = ["PENDING", "PAID", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"] as const;

export function OrderForm({ order }: { order: { id: string; status: string; trackingNumber: string | null; adminNotes: string | null } }) {
  const { t } = useI18n();
  return (
    <ActionForm action={updateOrder} className="card h-fit space-y-4 p-6">
      {() => (
        <>
          <h2 className="font-semibold">{t.admin.updateOrder}</h2>
          <input type="hidden" name="id" value={order.id} />
          <div>
            <label htmlFor="status" className="label">{t.account.status}</label>
            <select id="status" name="status" defaultValue={order.status} className="input">
              {STATUSES.map((s) => <option key={s} value={s}>{t.status[s]}</option>)}
            </select>
          </div>
          <Field label={t.admin.trackingNumber} name="trackingNumber" defaultValue={order.trackingNumber ?? ""} maxLength={100} dir="ltr" placeholder="RR123456789IL" />
          <Checkbox label={t.admin.notifyCustomer} name="notifyCustomer" defaultChecked />
          <Field label={t.admin.adminNotes} name="adminNotes" defaultValue={order.adminNotes ?? ""} textarea rows={3} maxLength={5000} />
          <p className="text-xs text-muted">{t.admin.refundNote}</p>
        </>
      )}
    </ActionForm>
  );
}

export function CouponForm() {
  const { t } = useI18n();
  return (
    <ActionForm action={createCoupon} className="card grid gap-4 p-6 sm:grid-cols-3">
      {(s) => {
        const fe = s.fieldErrors ?? {};
        return (
          <>
            <Field label={t.admin.code} name="code" required maxLength={40} error={fe.code} dir="ltr" placeholder="SUMMER10" />
            <div>
              <label htmlFor="type" className="label">{t.admin.type}</label>
              <select id="type" name="type" className="input">
                <option value="PERCENT">{t.admin.percent}</option>
                <option value="FIXED">{t.admin.fixed}</option>
              </select>
            </div>
            <Field label={t.admin.value} name="value" inputMode="decimal" required error={fe.value} dir="ltr" />
            <Field label={t.admin.minSubtotal} name="minSubtotal" inputMode="decimal" error={fe.minSubtotal} dir="ltr" />
            <Field label={t.admin.maxUses} name="maxUses" type="number" min={1} error={fe.maxUses} dir="ltr" />
            <Field label={t.admin.expiresAt} name="expiresAt" type="date" error={fe.expiresAt} dir="ltr" />
          </>
        );
      }}
    </ActionForm>
  );
}

export function SettingsForm({ settings }: { settings: Record<string, string> }) {
  const { t, locale } = useI18n();
  const a = t.admin;
  return (
    <ActionForm action={saveSettings} className="space-y-6">
      {(s) => {
        const fe = s.fieldErrors ?? {};
        const f = (k: string, label: string, extra: Record<string, unknown> = {}) => (
          <Field key={k} label={label} name={k} defaultValue={settings[k]} error={fe[k]} maxLength={500} {...extra} />
        );
        return (
          <>
            <section className="card grid gap-4 p-6 sm:grid-cols-2">
              <h2 className="font-semibold sm:col-span-2">{a.sectionOwner}</h2>
              <p className="-mt-2 text-sm text-muted sm:col-span-2">{a.ownerHelp}</p>
              {f("notifyEmail", a.notifyEmail, { type: "email", dir: "ltr", required: true })}
              {f("contactEmail", a.contactEmail, { type: "email", dir: "ltr" })}
              {f("contactPhone", a.contactPhone, { type: "tel", dir: "ltr", placeholder: "+972 50 123 4567" })}
              {f("whatsapp", a.whatsapp, { dir: "ltr", inputMode: "numeric", placeholder: "972501234567" })}
              {f("contactAddress", a.contactAddress)}
              {f("accessibilityContact", a.accessibilityContact)}
              {f("instagram", a.instagram, { type: "url", dir: "ltr", placeholder: "https://instagram.com/..." })}
              {f("facebook", a.facebook, { type: "url", dir: "ltr", placeholder: "https://facebook.com/..." })}
            </section>
            <section className="card grid gap-4 p-6 sm:grid-cols-2">
              <h2 className="font-semibold sm:col-span-2">{a.sectionGeneral}</h2>
              {f("storeName", a.storeName, { required: true })}
              {f("businessName", a.businessName)}
              {f("businessId", a.businessId, { dir: "ltr" })}
              {f("vatPercent", a.vatPercent, { inputMode: "decimal", dir: "ltr" })}
            </section>
            <section className="card flex flex-wrap items-center justify-between gap-2 p-6">
              <h2 className="font-semibold">{a.sectionShipping}</h2>
              <Link href={`/${locale}/admin/shipping`} className="text-sm font-medium text-brand underline">{a.editRates}</Link>
            </section>
            <section className="card grid gap-4 p-6 sm:grid-cols-2">
              <h2 className="font-semibold sm:col-span-2">{a.sectionContent}</h2>
              {f("announcementHe", a.announcementHe, { dir: "rtl" })}
              {f("announcementEn", a.announcementEn, { dir: "ltr" })}
              {f("announcementEs", a.announcementEs, { dir: "ltr", lang: "es" })}
              {f("announcementRu", a.announcementRu, { dir: "ltr", lang: "ru" })}
              <Field label={a.aboutHe} name="aboutHe" defaultValue={settings.aboutHe} textarea rows={7} maxLength={10000} dir="rtl" />
              <Field label={a.aboutEn} name="aboutEn" defaultValue={settings.aboutEn} textarea rows={7} maxLength={10000} dir="ltr" />
              <Field label={a.aboutEs} name="aboutEs" defaultValue={settings.aboutEs} textarea rows={7} maxLength={10000} dir="ltr" />
              <Field label={a.aboutRu} name="aboutRu" defaultValue={settings.aboutRu} textarea rows={7} maxLength={10000} dir="ltr" />
            </section>
          </>
        );
      }}
    </ActionForm>
  );
}

const shekels = (v: number | null | undefined) => (v == null ? "" : agorotToShekels(v));

export function ShippingRatesForm({ rates, settings }: { rates: RateTable; settings: Record<string, string> }) {
  const { t } = useI18n();
  const a = t.admin;
  const money = (k: string) => agorotToShekels(parseInt(settings[k] || "0", 10) || 0);
  const [pickup, setPickup] = useState(settings.pickupEnabled === "true");
  return (
    <ActionForm action={saveShippingRates} className="space-y-6">
      {(s) => {
        const fe = s.fieldErrors ?? {};
        return (
          <>
            <section className="card grid gap-4 p-6 sm:grid-cols-2">
              <h2 className="font-semibold sm:col-span-2">{a.sectionShipping}</h2>
              <Field label={a.freeShippingThreshold} name="freeShippingThreshold" defaultValue={money("freeShippingThreshold")} inputMode="decimal" dir="ltr" error={fe.freeShippingThreshold} />
              <Field label={a.freeShippingIntlThreshold} name="freeShippingIntlThreshold" defaultValue={money("freeShippingIntlThreshold")} inputMode="decimal" dir="ltr" error={fe.freeShippingIntlThreshold} />
              <Field label={a.packagingGrams} name="packagingGrams" defaultValue={settings.packagingGrams} type="number" min={0} max={5000} dir="ltr" error={fe.packagingGrams} />
              <Field label={a.blockedCountries} name="blockedCountries" defaultValue={settings.blockedCountries} maxLength={500} dir="ltr" error={fe.blockedCountries} />
              <div className="sm:col-span-2">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="pickupEnabled" checked={pickup} onChange={(e) => setPickup(e.target.checked)} className="size-4 accent-brand" />
                  {a.pickupEnabled}
                </label>
              </div>
              {pickup && (
                <div className="sm:col-span-2">
                  <Field label={a.pickupAddress} name="pickupAddress" defaultValue={settings.pickupAddress} maxLength={500} required error={fe.pickupAddress} />
                </div>
              )}
              {!pickup && <input type="hidden" name="pickupAddress" value={settings.pickupAddress ?? ""} />}
            </section>
            {SERVICE_IDS.map((id) => {
              const r = rates[id];
              return (
                <section key={id} className="card space-y-4 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-semibold">{t.shipping.services[id]}</h2>
                    <Checkbox label={a.enabled} name={`e_${id}`} defaultChecked={r.enabled} />
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-sm">
                      <thead>
                        <tr className="text-muted">
                          <th className="p-1 text-start font-medium">{a.zone}</th>
                          {WEIGHT_BRACKETS.map((g) => (
                            <th key={g} className="p-1 text-start font-medium" dir="ltr">{fmt(a.upTo, { g })} (₪)</th>
                          ))}
                          <th className="p-1 text-start font-medium">{a.days}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {SERVICE_ZONES[id].map((zone) => (
                          <tr key={zone}>
                            <th scope="row" className="p-1 text-start font-medium whitespace-nowrap">{t.shipping.zones[zone]}</th>
                            {WEIGHT_BRACKETS.map((g, i) => {
                              const name = `p_${id}_${zone}_${i}`;
                              return (
                                <td key={g} className="p-1">
                                  <input name={name} defaultValue={shekels(r.prices[zone]?.[i])} inputMode="decimal" dir="ltr"
                                    aria-label={`${t.shipping.zones[zone]} ${fmt(a.upTo, { g })}`} aria-invalid={!!fe[name]} className="input px-2 py-1" />
                                </td>
                              );
                            })}
                            <td className="p-1">
                              <input name={`d_${id}_${zone}`} defaultValue={r.days[zone] ? `${r.days[zone]![0]}-${r.days[zone]![1]}` : ""} dir="ltr"
                                aria-label={`${t.shipping.zones[zone]} ${a.days}`} aria-invalid={!!fe[`d_${id}_${zone}`]} className="input px-2 py-1" placeholder="5-10" />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {id.startsWith("intl") && (
                    <Field label={a.countriesLimit} name={`c_${id}`} defaultValue={r.countries.join(" ")} dir="ltr" maxLength={1500} />
                  )}
                </section>
              );
            })}
          </>
        );
      }}
    </ActionForm>
  );
}

// ─── Security ─────────────────────────────────────────────────────────

export function ConfirmTwoFactorForm() {
  const { t } = useI18n();
  return (
    <ActionForm action={confirmTwoFactor} className="space-y-3" submitLabel={t.admin.twoFactorEnable}>
      {(s) => (
        <Field label={t.admin.twoFactorConfirm} name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7}
          required dir="ltr" error={s.fieldErrors?.code} className="input max-w-40 text-center text-xl tracking-[0.3em]" />
      )}
    </ActionForm>
  );
}

export function DisableTwoFactorForm() {
  const { t } = useI18n();
  return (
    <details>
      <summary className="cursor-pointer text-sm text-muted underline">{t.admin.twoFactorDisable}</summary>
      <ActionForm action={disableTwoFactor} className="mt-3 grid max-w-md gap-3" submitLabel={t.admin.twoFactorDisable}>
        {(s) => (
          <>
            <Field label={t.admin.currentPassword} name="password" type="password" autoComplete="current-password" required error={s.fieldErrors?.password} />
            <Field label={t.account.twoFactorCode} name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required dir="ltr" error={s.fieldErrors?.code} />
          </>
        )}
      </ActionForm>
    </details>
  );
}

export function ChangePasswordForm({ minLength }: { minLength: number }) {
  const { t } = useI18n();
  return (
    <ActionForm action={changePassword} className="grid max-w-md gap-3" submitLabel={t.account.setPassword}>
      {(s) => (
        <>
          <Field label={t.admin.currentPassword} name="current" type="password" autoComplete="current-password" required error={s.fieldErrors?.current} />
          <Field label={t.account.newPassword} name="password" type="password" autoComplete="new-password" required minLength={minLength}
            error={s.fieldErrors?.password} hint={fmt(t.account.passwordRules, { n: minLength })} />
          <Field label={t.account.confirmPassword} name="confirm" type="password" autoComplete="new-password" required error={s.fieldErrors?.confirm} />
        </>
      )}
    </ActionForm>
  );
}

export function LogoutOthersForm() {
  const { t } = useI18n();
  return (
    <ActionForm action={logoutOtherDevices} className="space-y-3" submitLabel={t.admin.logoutOthers}>
      {() => null}
    </ActionForm>
  );
}

export function TestEmailForm() {
  const { t } = useI18n();
  return (
    <ActionForm action={sendTestEmailAction} className="card space-y-3 p-6" submitLabel={t.admin.sendTestEmail}>
      {() => (
        <>
          <h2 className="font-semibold">{t.admin.sectionEmail}</h2>
          <p className="text-sm text-muted">{t.admin.testEmailHelp}</p>
        </>
      )}
    </ActionForm>
  );
}

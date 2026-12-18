"use server";

// Every action in this file starts with requireAdmin(). Server actions are public HTTP
// endpoints, so the permission check MUST happen here, not only in the UI.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { destroyOtherSessions, hashPassword, requireAdmin, verifyPassword } from "@/lib/auth";
import { deleteImage, isAllowedImageUrl } from "@/lib/storage";
import { shekelsToAgorot } from "@/lib/money";
import { restoreOrderStock } from "@/lib/orders";
import { sendOrderStatusEmail, sendTestEmail, type CustomerStatus } from "@/lib/email";
import { SETTING_DEFAULTS, ownerEmail, parseCountryList, type SettingKey } from "@/lib/settings";
import { SERVICE_IDS, SERVICE_ZONES, WEIGHT_BRACKETS, type RateTable } from "@/lib/shipping";
import { decryptSecret, encryptSecret, generateTotpSecret, verifyTotp } from "@/lib/totp";
import { env } from "@/lib/env";
import { rateLimit } from "@/lib/rate-limit";
import { TRANSLATE_TARGETS, TranslateError, translateFromHebrew, translationAvailable } from "@/lib/translate";
import { PASSWORD_MIN_LENGTH } from "@/lib/constants";
import { fieldErrorsFrom, formToObject, idSchema, passwordSchema, slugify, slugSchema, type FormState } from "@/lib/validation";
import { getDictionary } from "@/i18n";
import { fmt, isLocale, type Locale } from "@/i18n/config";
import { Prisma } from "@/generated/prisma/client";

function localeOf(fd: FormData): Locale {
  const l = String(fd.get("locale"));
  return isLocale(l) ? l : "he";
}

function parseMoney(v: string | undefined, ctx: z.RefinementCtx, optional: boolean): number | null {
  if (v === undefined || v.trim() === "") {
    if (optional) return null;
    ctx.addIssue({ code: "custom", message: "required" });
    return z.NEVER;
  }
  const a = shekelsToAgorot(v);
  if (!Number.isFinite(a) || a < 0 || a > 100_000_000) {
    ctx.addIssue({ code: "custom", message: "invalid" });
    return z.NEVER;
  }
  return a;
}
const money = () => z.string().optional().transform((v, ctx) => parseMoney(v, ctx, false) as number);
const optionalMoney = () => z.string().optional().transform((v, ctx) => parseMoney(v, ctx, true));

const imagesSchema = z
  .string()
  .optional()
  .transform((v) => {
    try {
      const arr = JSON.parse(v ?? "[]");
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  })
  .pipe(z.array(z.string().max(500).refine(isAllowedImageUrl, "invalid image")).max(12));

function isUniqueError(e: unknown) {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

/**
 * Page address for a new product/category, made from its English name ("Pink Gel" → "pink-gel").
 * If it's taken, "-2", "-3"… is added. Existing items keep their address when edited, so links never break.
 */
async function uniqueSlug(model: "product" | "category", name: string): Promise<string> {
  const base = slugify(name) || `${model === "product" ? "p" : "c"}-${Date.now().toString(36)}`;
  const exists = (slug: string) =>
    model === "product"
      ? db.product.findUnique({ where: { slug }, select: { id: true } })
      : db.category.findUnique({ where: { slug }, select: { id: true } });
  for (let n = 1; n < 50; n++) {
    const candidate = n === 1 ? base : `${base}-${n}`;
    if (slugSchema.safeParse(candidate).success && !(await exists(candidate))) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`.slice(0, 80);
}

function revalidateStore() {
  revalidatePath("/", "layout");
}

// ─── Products ─────────────────────────────────────────────────────────

const productSchema = z.object({
  id: idSchema.optional(),
  nameHe: z.string().trim().min(1).max(200),
  nameEn: z.string().trim().min(1).max(200),
  descriptionHe: z.string().max(10_000).optional().default(""),
  descriptionEn: z.string().max(10_000).optional().default(""),
  nameEs: z.string().trim().max(200).optional().default(""),
  nameRu: z.string().trim().max(200).optional().default(""),
  descriptionEs: z.string().max(10_000).optional().default(""),
  descriptionRu: z.string().max(10_000).optional().default(""),
  weightGrams: z.coerce.number().int().min(1).max(30_000).default(100),
  price: money(),
  salePrice: optionalMoney(),
  stock: z.coerce.number().int().min(0).max(1_000_000),
  sku: z.string().trim().max(64).optional(),
  categoryId: idSchema.optional(),
  isActive: z.string().optional().transform((v) => v === "on"),
  isFeatured: z.string().optional().transform((v) => v === "on"),
  images: imagesSchema,
});

export async function saveProduct(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const t = getDictionary(localeOf(fd));
  const parsed = productSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { error: t.admin.invalid, fieldErrors: fieldErrorsFrom(parsed.error) };
  const d = parsed.data;

  const slug = d.id
    ? (await db.product.findUnique({ where: { id: d.id }, select: { slug: true } }))?.slug
    : await uniqueSlug("product", d.nameEn);
  if (!slug) return { error: t.admin.invalid };
  if (d.salePrice != null && d.salePrice >= d.price) return { error: t.admin.invalid, fieldErrors: { salePrice: "invalid" } };

  const data = {
    nameHe: d.nameHe,
    nameEn: d.nameEn,
    slug,
    descriptionHe: d.descriptionHe,
    descriptionEn: d.descriptionEn,
    nameEs: d.nameEs,
    nameRu: d.nameRu,
    descriptionEs: d.descriptionEs,
    descriptionRu: d.descriptionRu,
    weightGrams: d.weightGrams,
    price: d.price,
    salePrice: d.salePrice,
    stock: d.stock,
    sku: d.sku || null,
    categoryId: d.categoryId || null,
    isActive: d.isActive,
    isFeatured: d.isFeatured,
  };

  let removed: string[] = [];
  let id = d.id;
  try {
    await db.$transaction(async (tx) => {
      if (id) {
        const before = await tx.productImage.findMany({ where: { productId: id } });
        removed = before.map((i) => i.url).filter((u) => !d.images.includes(u));
        await tx.product.update({ where: { id }, data });
        await tx.productImage.deleteMany({ where: { productId: id } });
      } else {
        id = (await tx.product.create({ data })).id;
      }
      if (d.images.length) {
        await tx.productImage.createMany({ data: d.images.map((url, i) => ({ productId: id!, url, sortOrder: i })) });
      }
    });
  } catch (e) {
    if (isUniqueError(e)) return { error: t.admin.slugTaken, fieldErrors: { sku: "taken" } };
    throw e;
  }
  await Promise.all(removed.map(deleteImage));
  revalidateStore();
  redirect(`/${localeOf(fd)}/admin/products?saved=1`);
}

export async function deleteProduct(fd: FormData) {
  await requireAdmin();
  const id = idSchema.parse(fd.get("id"));
  const images = await db.productImage.findMany({ where: { productId: id } });
  await db.product.delete({ where: { id } });
  await Promise.all(images.map((i) => deleteImage(i.url)));
  revalidateStore();
  redirect(`/${localeOf(fd)}/admin/products`);
}

// ─── Categories ───────────────────────────────────────────────────────

const categorySchema = z.object({
  id: idSchema.optional(),
  nameHe: z.string().trim().min(1).max(100),
  nameEn: z.string().trim().min(1).max(100),
  descriptionHe: z.string().max(2000).optional().default(""),
  descriptionEn: z.string().max(2000).optional().default(""),
  nameEs: z.string().trim().max(100).optional().default(""),
  nameRu: z.string().trim().max(100).optional().default(""),
  descriptionEs: z.string().max(2000).optional().default(""),
  descriptionRu: z.string().max(2000).optional().default(""),
  sortOrder: z.coerce.number().int().min(-1000).max(1000).default(0),
  isActive: z.string().optional().transform((v) => v === "on"),
  images: imagesSchema,
});

export async function saveCategory(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const t = getDictionary(localeOf(fd));
  const parsed = categorySchema.safeParse(formToObject(fd));
  if (!parsed.success) return { error: t.admin.invalid, fieldErrors: fieldErrorsFrom(parsed.error) };
  const d = parsed.data;
  const slug = d.id
    ? (await db.category.findUnique({ where: { id: d.id }, select: { slug: true } }))?.slug
    : await uniqueSlug("category", d.nameEn);
  if (!slug) return { error: t.admin.invalid };

  const image = d.images[0] ?? null;
  const data = {
    nameHe: d.nameHe,
    nameEn: d.nameEn,
    slug,
    descriptionHe: d.descriptionHe,
    descriptionEn: d.descriptionEn,
    nameEs: d.nameEs,
    nameRu: d.nameRu,
    descriptionEs: d.descriptionEs,
    descriptionRu: d.descriptionRu,
    parentId: null, // single-level categories
    sortOrder: d.sortOrder,
    isActive: d.isActive,
    image,
  };
  let oldImage: string | null = null;
  try {
    if (d.id) {
      oldImage = (await db.category.findUnique({ where: { id: d.id }, select: { image: true } }))?.image ?? null;
      await db.category.update({ where: { id: d.id }, data });
    } else {
      await db.category.create({ data });
    }
  } catch (e) {
    if (isUniqueError(e)) return { error: t.admin.invalid };
    throw e;
  }
  if (oldImage && oldImage !== image) await deleteImage(oldImage);
  revalidateStore();
  redirect(`/${localeOf(fd)}/admin/categories`);
}

export async function deleteCategory(fd: FormData) {
  await requireAdmin();
  const id = idSchema.parse(fd.get("id"));
  const c = await db.category.delete({ where: { id } }); // products keep existing with no category
  if (c.image) await deleteImage(c.image);
  revalidateStore();
  redirect(`/${localeOf(fd)}/admin/categories`);
}

// ─── Orders ───────────────────────────────────────────────────────────

const orderUpdateSchema = z.object({
  id: idSchema,
  status: z.enum(["PENDING", "PAID", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"]),
  trackingNumber: z.string().trim().max(100).optional(),
  adminNotes: z.string().max(5000).optional(),
  notifyCustomer: z.string().optional().transform((v) => v === "on"),
});

const CUSTOMER_EMAIL_STATUSES: CustomerStatus[] = ["PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"];

export async function updateOrder(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const t = getDictionary(localeOf(fd));
  const parsed = orderUpdateSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { error: t.admin.invalid };
  const d = parsed.data;
  const before = await db.order.findUnique({ where: { id: d.id }, include: { items: true } });
  if (!before) return { error: t.common.errorGeneric };

  const order = await db.order.update({
    where: { id: d.id },
    data: { status: d.status, trackingNumber: d.trackingNumber || null, adminNotes: d.adminNotes || null },
    include: { items: true },
  });
  if (d.status === "CANCELLED" || d.status === "REFUNDED") await restoreOrderStock(order.id);
  // Automatic customer email when the status changes (or when the tracking number is added later)
  const statusChanged = d.status !== before.status;
  const trackingAdded = d.status === "SHIPPED" && !before.trackingNumber && !!order.trackingNumber;
  if (d.notifyCustomer && (statusChanged || trackingAdded) && CUSTOMER_EMAIL_STATUSES.includes(d.status as CustomerStatus)) {
    await sendOrderStatusEmail(order, d.status as CustomerStatus);
  }
  revalidatePath(`/${localeOf(fd)}/admin/orders`);
  return { ok: true, message: t.admin.saved };
}

// ─── Coupons ──────────────────────────────────────────────────────────

const couponSchema = z.object({
  code: z.string().trim().toUpperCase().min(3).max(40).regex(/^[A-Z0-9_-]+$/),
  type: z.enum(["PERCENT", "FIXED"]),
  value: z.string(),
  minSubtotal: optionalMoney(),
  maxUses: z.coerce.number().int().min(1).max(1_000_000).optional(),
  expiresAt: z.string().optional(),
});

export async function createCoupon(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const t = getDictionary(localeOf(fd));
  const parsed = couponSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { error: t.admin.invalid, fieldErrors: fieldErrorsFrom(parsed.error) };
  const d = parsed.data;
  const value = d.type === "PERCENT" ? Math.round(Number(d.value)) : shekelsToAgorot(d.value);
  if (!Number.isFinite(value) || value <= 0 || (d.type === "PERCENT" && value > 100)) {
    return { error: t.admin.invalid, fieldErrors: { value: "invalid" } };
  }
  const expiresAt = d.expiresAt ? new Date(`${d.expiresAt}T23:59:59+02:00`) : null;
  if (expiresAt && Number.isNaN(expiresAt.getTime())) return { error: t.admin.invalid, fieldErrors: { expiresAt: "invalid" } };
  try {
    await db.coupon.create({
      data: { code: d.code, type: d.type, value, minSubtotal: d.minSubtotal ?? 0, maxUses: d.maxUses ?? null, expiresAt },
    });
  } catch (e) {
    if (isUniqueError(e)) return { error: t.admin.slugTaken, fieldErrors: { code: "taken" } };
    throw e;
  }
  revalidatePath(`/${localeOf(fd)}/admin/coupons`);
  return { ok: true, message: t.admin.saved };
}

export async function toggleCoupon(fd: FormData) {
  await requireAdmin();
  const id = idSchema.parse(fd.get("id"));
  const c = await db.coupon.findUniqueOrThrow({ where: { id } });
  await db.coupon.update({ where: { id }, data: { isActive: !c.isActive } });
  revalidatePath(`/${localeOf(fd)}/admin/coupons`);
}

export async function deleteCoupon(fd: FormData) {
  await requireAdmin();
  await db.coupon.delete({ where: { id: idSchema.parse(fd.get("id")) } });
  revalidatePath(`/${localeOf(fd)}/admin/coupons`);
}

// ─── Messages ─────────────────────────────────────────────────────────

export async function markMessageRead(fd: FormData) {
  await requireAdmin();
  await db.contactMessage.update({ where: { id: idSchema.parse(fd.get("id")) }, data: { isRead: true } });
  revalidatePath(`/${localeOf(fd)}/admin/messages`);
}

export async function deleteMessage(fd: FormData) {
  await requireAdmin();
  await db.contactMessage.delete({ where: { id: idSchema.parse(fd.get("id")) } });
  revalidatePath(`/${localeOf(fd)}/admin/messages`);
}

// ─── Translation ──────────────────────────────────────────────────────

export type TranslateResult =
  | { ok: true; values: Partial<Record<"nameEn" | "nameEs" | "nameRu" | "descriptionEn" | "descriptionEs" | "descriptionRu", string>> }
  | { ok: false; error: "NOT_CONFIGURED" | "EMPTY" | "RATE_LIMITED" | "FAILED" };

/** Translates the Hebrew name/description into English, Spanish and Russian (for the admin forms). */
export async function translateFromHebrewAction(input: { nameHe: string; descriptionHe: string }): Promise<TranslateResult> {
  const admin = await requireAdmin();
  const parsed = z.object({ nameHe: z.string().max(200), descriptionHe: z.string().max(10_000) }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "FAILED" };
  const { nameHe, descriptionHe } = parsed.data;
  if (!nameHe.trim() && !descriptionHe.trim()) return { ok: false, error: "EMPTY" };
  if (!translationAvailable()) return { ok: false, error: "NOT_CONFIGURED" };
  if (!(await rateLimit(`translate:${admin.id}`, 60, 3600))) return { ok: false, error: "RATE_LIMITED" };

  try {
    const [en, es, ru] = await Promise.all(TRANSLATE_TARGETS.map((l) => translateFromHebrew([nameHe, descriptionHe], l)));
    return {
      ok: true,
      values: {
        nameEn: en[0], descriptionEn: en[1],
        nameEs: es[0], descriptionEs: es[1],
        nameRu: ru[0], descriptionRu: ru[1],
      },
    };
  } catch (e) {
    console.error("[translate]", e instanceof Error ? e.message : e);
    return { ok: false, error: e instanceof TranslateError && e.code === "NOT_CONFIGURED" ? "NOT_CONFIGURED" : "FAILED" };
  }
}

// ─── Settings ─────────────────────────────────────────────────────────

const httpsUrl = z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(300)]);
const MONEY_KEYS: SettingKey[] = ["freeShippingThreshold", "freeShippingIntlThreshold"];
// Managed by the shipping page (one place for everything shipping), or not editable in the admin
// (trackingUrl keeps its default). Skipped here so saving settings never blanks them.
const SHIPPING_PAGE_KEYS: SettingKey[] = [
  "freeShippingThreshold", "freeShippingIntlThreshold", "packagingGrams", "blockedCountries", "pickupEnabled", "pickupAddress",
];
const NOT_IN_SETTINGS_FORM: SettingKey[] = ["shippingRates", "shippingRatesReviewed", "trackingUrl", ...SHIPPING_PAGE_KEYS];

export async function saveSettings(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const t = getDictionary(localeOf(fd));
  const errors: Record<string, string> = {};
  const values: Partial<Record<SettingKey, string>> = {};

  for (const key of Object.keys(SETTING_DEFAULTS) as SettingKey[]) {
    if (NOT_IN_SETTINGS_FORM.includes(key)) continue;
    let v = String(fd.get(key) ?? "").trim();
    if (key === "vatPercent") {
      const n = Number(v);
      if (!Number.isFinite(n) || n < 0 || n > 50) errors[key] = "invalid";
    } else if (key === "instagram" || key === "facebook") {
      if (!httpsUrl.safeParse(v).success) errors[key] = "invalid";
    } else if (key === "whatsapp") {
      v = v.replace(/\D/g, "").slice(0, 15);
    } else if (key === "contactPhone") {
      if (v && !/^\+?[\d\s().-]{6,24}$/.test(v)) errors[key] = "invalid";
    } else if (key === "contactEmail" || key === "notifyEmail") {
      if (v && !z.email().safeParse(v).success) errors[key] = "invalid";
      if (key === "notifyEmail" && !v) errors[key] = "required";
    } else if (key === "storeName") {
      if (!v) errors[key] = "required";
    }
    values[key] = v.slice(0, key.startsWith("about") ? 10_000 : 500);
  }
  if (Object.keys(errors).length) return { error: t.admin.invalid, fieldErrors: errors };

  await db.$transaction(
    Object.entries(values).map(([key, value]) =>
      db.setting.upsert({ where: { key }, create: { key, value: value! }, update: { value: value! } }),
    ),
  );
  revalidateStore();
  return { ok: true, message: t.admin.saved };
}

// ─── Shipping rates ───────────────────────────────────────────────────

export async function saveShippingRates(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const t = getDictionary(localeOf(fd));
  const errors: Record<string, string> = {};
  const rates = {} as RateTable;

  for (const id of SERVICE_IDS) {
    const prices: RateTable[typeof id]["prices"] = {};
    const days: RateTable[typeof id]["days"] = {};
    for (const zone of SERVICE_ZONES[id]) {
      prices[zone] = WEIGHT_BRACKETS.map((_, i) => {
        const key = `p_${id}_${zone}_${i}`;
        const raw = String(fd.get(key) ?? "").trim();
        if (!raw) return null; // empty = not available at this weight
        const a = shekelsToAgorot(raw);
        if (!Number.isFinite(a) || a < 0 || a > 10_000_000) {
          errors[key] = "invalid";
          return null;
        }
        return a;
      });
      const dkey = `d_${id}_${zone}`;
      const draw = String(fd.get(dkey) ?? "").trim();
      const m = draw.match(/^(\d{1,3})\s*[-–]\s*(\d{1,3})$/);
      if (m && Number(m[1]) <= Number(m[2])) days[zone] = [Number(m[1]), Number(m[2])];
      else if (draw) errors[dkey] = "invalid";
    }
    rates[id] = {
      enabled: fd.get(`e_${id}`) === "on",
      countries: parseCountryList(String(fd.get(`c_${id}`) ?? "")),
      prices,
      days,
    };
  }
  // General shipping options (same page, same Save button)
  const values: Partial<Record<SettingKey, string>> = {};
  for (const key of SHIPPING_PAGE_KEYS) {
    let v = String(fd.get(key) ?? "").trim();
    if (key === "pickupEnabled") v = fd.get(key) === "on" ? "true" : "false";
    else if (MONEY_KEYS.includes(key)) {
      const a = shekelsToAgorot(v || "0");
      if (!Number.isFinite(a) || a < 0 || a > 10_000_000) errors[key] = "invalid";
      v = String(a);
    } else if (key === "packagingGrams") {
      const n = Number(v || "0");
      if (!Number.isInteger(n) || n < 0 || n > 5000) errors[key] = "invalid";
    } else if (key === "blockedCountries") {
      v = parseCountryList(v).join(" ");
    }
    values[key] = v.slice(0, 500);
  }
  if (values.pickupEnabled === "true" && !values.pickupAddress) errors.pickupAddress = "required";
  if (Object.keys(errors).length) return { error: t.admin.invalid, fieldErrors: errors };

  const value = JSON.stringify(rates);
  const all: Record<string, string> = { ...values, shippingRates: value, shippingRatesReviewed: "true" };
  await db.$transaction(
    Object.entries(all).map(([key, v]) => db.setting.upsert({ where: { key }, create: { key, value: v }, update: { value: v } })),
  );
  revalidateStore();
  return { ok: true, message: t.admin.saved };
}

// ─── Security (own account) ───────────────────────────────────────────

/** Step 1 of enabling 2FA: create a secret (stored encrypted, not active yet). */
export async function startTwoFactorSetup(fd: FormData) {
  const admin = await requireAdmin();
  if (process.env.NODE_ENV === "production" && !env().APP_SECRET) throw new Error("APP_SECRET missing");
  const user = await db.user.findUniqueOrThrow({ where: { id: admin.id } });
  if (!user.totpEnabled) {
    await db.user.update({ where: { id: admin.id }, data: { totpSecret: encryptSecret(generateTotpSecret()), totpLastStep: null } });
  }
  revalidatePath(`/${localeOf(fd)}/admin/security`);
}

/** Step 2: confirm with a code from the app → 2FA becomes active. */
export async function confirmTwoFactor(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const t = getDictionary(localeOf(fd));
  if (!(await rateLimit(`2fa-setup:${admin.id}`, 10, 900))) return { error: t.common.tooManyRequests };
  const user = await db.user.findUniqueOrThrow({ where: { id: admin.id } });
  if (user.totpEnabled) return { ok: true, message: t.admin.twoFactorEnabledMsg };
  const secret = user.totpSecret ? decryptSecret(user.totpSecret) : null;
  const step = secret ? verifyTotp(secret, String(fd.get("code") ?? ""), null) : null;
  if (step === null) return { error: t.admin.invalidCode, fieldErrors: { code: "invalid" } };
  await db.user.update({ where: { id: admin.id }, data: { totpEnabled: true, totpLastStep: step } });
  revalidatePath(`/${localeOf(fd)}/admin/security`);
  return { ok: true, message: t.admin.twoFactorEnabledMsg };
}

/** Turning 2FA off requires the password AND a current code. */
export async function disableTwoFactor(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const t = getDictionary(localeOf(fd));
  if (!(await rateLimit(`2fa-off:${admin.id}`, 5, 900))) return { error: t.common.tooManyRequests };
  const user = await db.user.findUniqueOrThrow({ where: { id: admin.id } });
  if (!(await verifyPassword(String(fd.get("password") ?? ""), user.passwordHash))) {
    return { error: t.admin.wrongPassword, fieldErrors: { password: "invalid" } };
  }
  const secret = user.totpSecret ? decryptSecret(user.totpSecret) : null;
  if (!secret || verifyTotp(secret, String(fd.get("code") ?? ""), user.totpLastStep) === null) {
    return { error: t.admin.invalidCode, fieldErrors: { code: "invalid" } };
  }
  await db.user.update({ where: { id: admin.id }, data: { totpEnabled: false, totpSecret: null, totpLastStep: null } });
  revalidatePath(`/${localeOf(fd)}/admin/security`);
  return { ok: true, message: t.admin.twoFactorDisabledMsg };
}

export async function changePassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const t = getDictionary(localeOf(fd));
  if (!(await rateLimit(`pw-change:${admin.id}`, 5, 900))) return { error: t.common.tooManyRequests };
  const user = await db.user.findUniqueOrThrow({ where: { id: admin.id } });
  if (!(await verifyPassword(String(fd.get("current") ?? ""), user.passwordHash))) {
    return { error: t.admin.wrongPassword, fieldErrors: { current: "invalid" } };
  }
  const next = passwordSchema.safeParse(fd.get("password"));
  if (!next.success) return { error: fmt(t.account.passwordRules, { n: PASSWORD_MIN_LENGTH }), fieldErrors: { password: "invalid" } };
  if (fd.get("password") !== fd.get("confirm")) return { error: t.account.passwordMismatch, fieldErrors: { confirm: "invalid" } };
  await db.user.update({ where: { id: admin.id }, data: { passwordHash: await hashPassword(next.data) } });
  await destroyOtherSessions(admin.id);
  return { ok: true, message: t.admin.passwordChanged };
}

export async function logoutOtherDevices(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  await destroyOtherSessions(admin.id);
  return { ok: true, message: getDictionary(localeOf(fd)).admin.loggedOutOthers };
}

export async function sendTestEmailAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const t = getDictionary(localeOf(fd));
  if (!(await rateLimit(`test-email:${admin.id}`, 5, 600))) return { error: t.common.tooManyRequests };
  const to = (await ownerEmail()) ?? admin.email;
  const r = await sendTestEmail(to);
  if (r.ok) return { ok: true, message: fmt(t.admin.testEmailSent, { email: to }) };
  if ("dev" in r && r.dev) return { ok: true, message: t.admin.testEmailDev };
  return { error: fmt(t.admin.testEmailFailed, { error: "error" in r ? r.error : "" }) };
}

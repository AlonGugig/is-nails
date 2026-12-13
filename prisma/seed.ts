/**
 * Seeds the database with an admin user and a few demo categories/products.
 * Run: npm run db:seed   (safe to run more than once)
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL }),
});

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    if (password.length < 12 || password === "change-me-to-a-long-password") {
      throw new Error("ADMIN_PASSWORD must be at least 12 characters and not the example value.");
    }
    await db.user.upsert({
      where: { email },
      update: { role: "ADMIN" },
      create: { email, name: "Admin", role: "ADMIN", passwordHash: await bcrypt.hash(password, 12) },
    });
    console.log(`✔ Admin user: ${email}`);
  } else {
    console.log("ℹ ADMIN_EMAIL / ADMIN_PASSWORD not set — skipping admin user");
  }

  if ((await db.product.count()) > 0) {
    console.log("ℹ Products already exist — skipping demo data");
    return;
  }

  // Demo nail products — edit or delete them in the admin panel.
  const cat = async (slug: string, nameHe: string, nameEn: string, nameEs: string, nameRu: string, sortOrder: number) =>
    db.category.create({ data: { slug, nameHe, nameEn, nameEs, nameRu, sortOrder } });
  const pressOn = await cat("press-on-nails", "ציפורניים מודבקות", "Press-on nails", "Uñas postizas", "Накладные ногти", 1);
  const care = await cat("nail-care", "טיפוח ציפורניים", "Nail care", "Cuidado de uñas", "Уход за ногтями", 2);
  const tools = await cat("tools-accessories", "כלים ואביזרים", "Tools & accessories", "Herramientas y accesorios", "Инструменты и аксессуары", 3);

  const demo = [
    { slug: "iris-lilac-press-on", nameHe: "סט ציפורניים מודבקות אירוס לילך", nameEn: "Iris lilac press-on set", nameEs: "Set de uñas postizas Iris lila", nameRu: "Набор накладных ногтей «Ирис сирень»", price: 8900, stock: 15, weightGrams: 40, categoryId: pressOn.id, isFeatured: true },
    { slug: "blush-french-press-on", nameHe: "סט פרנץ' ורוד עדין", nameEn: "Blush French press-on set", nameEs: "Set francés rosa suave", nameRu: "Набор «Нежный френч»", price: 7900, salePrice: 6900, stock: 8, weightGrams: 40, categoryId: pressOn.id, isFeatured: true },
    { slug: "gold-bow-press-on", nameHe: "סט פפיון זהב", nameEn: "Gold bow press-on set", nameEs: "Set con lazos dorados", nameRu: "Набор «Золотой бант»", price: 9900, stock: 2, weightGrams: 45, categoryId: pressOn.id },
    { slug: "cuticle-oil", nameHe: "שמן לציפורניים ולעור", nameEn: "Cuticle oil", nameEs: "Aceite para cutículas", nameRu: "Масло для кутикулы", price: 4900, stock: 30, weightGrams: 60, categoryId: care.id, isFeatured: true },
    { slug: "glass-nail-file", nameHe: "פצירה מזכוכית", nameEn: "Glass nail file", nameEs: "Lima de cristal", nameRu: "Стеклянная пилка", price: 3900, stock: 25, weightGrams: 30, categoryId: tools.id },
    { slug: "nail-glue-tabs", nameHe: "מדבקות דבק לציפורניים", nameEn: "Nail adhesive tabs", nameEs: "Adhesivos para uñas", nameRu: "Клейкие стикеры для ногтей", price: 2500, stock: 50, weightGrams: 15, categoryId: tools.id },
  ];
  for (const p of demo) {
    await db.product.create({
      data: {
        ...p,
        descriptionHe: "תיאור לדוגמה — ערכו אותו בממשק הניהול.",
        descriptionEn: "Sample description — edit it in the admin panel.",
      },
    });
  }
  await db.coupon.upsert({ where: { code: "WELCOME10" }, update: {}, create: { code: "WELCOME10", type: "PERCENT", value: 10 } });
  console.log(`✔ Demo data: 3 categories, ${demo.length} products, coupon WELCOME10`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());

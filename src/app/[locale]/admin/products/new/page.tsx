import Link from "next/link";
import { db } from "@/lib/db";
import { getDictionary } from "@/i18n";
import { adminLocale } from "../../_util";
import { ProductForm } from "../../forms";

export default async function NewProduct({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await adminLocale(params);
  const t = getDictionary(locale);
  const categories = await db.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { nameHe: "asc" }],
    select: { id: true, nameHe: true, nameEn: true },
  });
  return (
    <div className="max-w-4xl space-y-6">
      <Link href={`/${locale}/admin/products`} className="text-sm underline">{t.common.back}</Link>
      <h1 className="text-2xl font-bold">{t.admin.newProduct}</h1>
      <ProductForm categories={categories} />
    </div>
  );
}

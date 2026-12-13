import Link from "next/link";
import { db } from "@/lib/db";
import { getDictionary } from "@/i18n";
import { adminLocale } from "../../_util";
import { CategoryForm } from "../../forms";

export default async function NewCategory({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await adminLocale(params);
  const t = getDictionary(locale);
  const parents = await db.category.findMany({
    where: { parentId: null },
    select: { id: true, nameHe: true, nameEn: true, parentId: true },
  });
  return (
    <div className="max-w-3xl space-y-6">
      <Link href={`/${locale}/admin/categories`} className="text-sm underline">{t.common.back}</Link>
      <h1 className="text-2xl font-bold">{t.admin.newCategory}</h1>
      <CategoryForm parents={parents} />
    </div>
  );
}

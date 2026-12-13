import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getDictionary } from "@/i18n";
import { adminLocale } from "../../_util";
import { CategoryForm } from "../../forms";
import { ConfirmButton } from "../../components";
import { deleteCategory } from "../../actions";

export default async function EditCategory({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const locale = await adminLocale(params);
  const { id } = await params;
  const t = getDictionary(locale);
  const [c, parents] = await Promise.all([
    db.category.findUnique({ where: { id: id.slice(0, 40) } }),
    db.category.findMany({ where: { parentId: null }, select: { id: true, nameHe: true, nameEn: true, parentId: true } }),
  ]);
  if (!c) notFound();
  return (
    <div className="max-w-3xl space-y-6">
      <Link href={`/${locale}/admin/categories`} className="text-sm underline">{t.common.back}</Link>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t.admin.editCategory}</h1>
        <form action={deleteCategory}>
          <input type="hidden" name="id" value={c.id} />
          <input type="hidden" name="locale" value={locale} />
          <ConfirmButton>{t.common.delete}</ConfirmButton>
        </form>
      </div>
      <CategoryForm
        parents={parents}
        category={{
          id: c.id,
          nameHe: c.nameHe,
          nameEn: c.nameEn,
          nameEs: c.nameEs,
          nameRu: c.nameRu,
          descriptionEs: c.descriptionEs,
          descriptionRu: c.descriptionRu,
          slug: c.slug,
          descriptionHe: c.descriptionHe,
          descriptionEn: c.descriptionEn,
          parentId: c.parentId,
          sortOrder: c.sortOrder,
          isActive: c.isActive,
          image: c.image,
        }}
      />
    </div>
  );
}

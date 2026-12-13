import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getDictionary } from "@/i18n";
import { adminLocale } from "../../_util";
import { ProductForm } from "../../forms";
import { ConfirmButton } from "../../components";
import { deleteProduct } from "../../actions";

export default async function EditProduct({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const locale = await adminLocale(params);
  const { id } = await params;
  const t = getDictionary(locale);
  const [p, categories] = await Promise.all([
    db.product.findUnique({ where: { id: id.slice(0, 40) }, include: { images: { orderBy: { sortOrder: "asc" } } } }),
    db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { nameHe: "asc" }], select: { id: true, nameHe: true, nameEn: true } }),
  ]);
  if (!p) notFound();

  return (
    <div className="max-w-4xl space-y-6">
      <Link href={`/${locale}/admin/products`} className="text-sm underline">{t.common.back}</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t.admin.editProduct}</h1>
        <div className="flex gap-2">
          {p.isActive && (
            <Link href={`/${locale}/product/${p.slug}`} target="_blank" className="btn-outline">{t.admin.viewStore} ↗</Link>
          )}
          <form action={deleteProduct}>
            <input type="hidden" name="id" value={p.id} />
            <input type="hidden" name="locale" value={locale} />
            <ConfirmButton>{t.common.delete}</ConfirmButton>
          </form>
        </div>
      </div>
      <ProductForm
        categories={categories}
        product={{
          id: p.id,
          nameHe: p.nameHe,
          nameEn: p.nameEn,
          nameEs: p.nameEs,
          nameRu: p.nameRu,
          descriptionEs: p.descriptionEs,
          descriptionRu: p.descriptionRu,
          weightGrams: p.weightGrams,
          slug: p.slug,
          descriptionHe: p.descriptionHe,
          descriptionEn: p.descriptionEn,
          price: p.price,
          salePrice: p.salePrice,
          stock: p.stock,
          sku: p.sku,
          categoryId: p.categoryId,
          isActive: p.isActive,
          isFeatured: p.isFeatured,
          images: p.images.map((i) => i.url),
        }}
      />
    </div>
  );
}

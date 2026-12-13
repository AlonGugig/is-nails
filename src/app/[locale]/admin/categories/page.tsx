import Link from "next/link";
import Image from "next/image";
import { db } from "@/lib/db";
import { getDictionary } from "@/i18n";
import { fmt, loc } from "@/i18n/config";
import { adminLocale } from "../_util";

export default async function AdminCategories({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await adminLocale(params);
  const t = getDictionary(locale);
  const categories = await db.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { nameHe: "asc" }],
    include: { _count: { select: { products: true } } },
  });
  // Parents followed by their sub-categories
  const ordered = categories
    .filter((c) => !c.parentId)
    .flatMap((p) => [p, ...categories.filter((c) => c.parentId === p.id)]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t.admin.categories}</h1>
        <Link href={`/${locale}/admin/categories/new`} className="btn-primary">+ {t.admin.newCategory}</Link>
      </div>
      <div className="card divide-y divide-line">
        {ordered.length === 0 && <p className="p-6 text-center text-muted">{t.admin.empty}</p>}
        {ordered.map((c) => (
          <Link
            key={c.id}
            href={`/${locale}/admin/categories/${c.id}`}
            className={`flex items-center gap-4 p-4 hover:bg-sand/50 ${c.isActive ? "" : "opacity-60"} ${c.parentId ? "ps-12" : ""}`}
          >
            <div className="relative size-12 shrink-0 overflow-hidden rounded bg-sand">
              {c.image && <Image src={c.image} alt="" fill sizes="48px" className="object-cover" />}
            </div>
            <div className="flex-1">
              <p className="font-medium">{c.parentId && "↳ "}{loc(c, "name", locale)}</p>
              <p className="text-xs text-muted">
                /{c.slug} · {fmt(t.admin.productsCount, { n: c._count.products })}
                {!c.isActive && ` · ${t.admin.hidden}`}
              </p>
            </div>
            <span className="text-sm underline">{t.common.edit}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

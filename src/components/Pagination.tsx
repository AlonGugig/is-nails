import Link from "next/link";
import { fmt } from "@/i18n/config";
import type { Dict } from "@/i18n";

export function Pagination({
  page,
  totalPages,
  makeHref,
  t,
}: {
  page: number;
  totalPages: number;
  makeHref: (page: number) => string;
  t: Dict;
}) {
  if (totalPages <= 1) return null;
  return (
    <nav className="mt-10 flex items-center justify-center gap-3" aria-label="pagination">
      {page > 1 ? (
        <Link href={makeHref(page - 1)} className="btn-outline" rel="prev">{t.common.prev}</Link>
      ) : (
        <span className="btn-outline pointer-events-none opacity-40">{t.common.prev}</span>
      )}
      <span className="text-sm text-muted">{fmt(t.common.pageOf, { page, total: totalPages })}</span>
      {page < totalPages ? (
        <Link href={makeHref(page + 1)} className="btn-outline" rel="next">{t.common.next}</Link>
      ) : (
        <span className="btn-outline pointer-events-none opacity-40">{t.common.next}</span>
      )}
    </nav>
  );
}

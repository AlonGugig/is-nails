import { db } from "@/lib/db";
import { getDictionary } from "@/i18n";
import { adminLocale, dateFmt } from "../_util";
import { ConfirmButton } from "../components";
import { deleteMessage, markMessageRead } from "../actions";

export default async function AdminMessages({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await adminLocale(params);
  const t = getDictionary(locale);
  const messages = await db.contactMessage.findMany({ orderBy: { createdAt: "desc" }, take: 200 });

  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold">{t.admin.messages}</h1>
      {messages.length === 0 && <p className="card p-6 text-center text-muted">{t.admin.noMessages}</p>}
      <ul className="space-y-4">
        {messages.map((m) => (
          <li key={m.id} className={`card p-5 ${m.isRead ? "opacity-70" : "border-brand"}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{!m.isRead && "● "}{m.name}</p>
                <p className="text-sm text-muted">
                  <a href={`mailto:${m.email}`} className="underline">{m.email}</a>
                  {m.phone && <> · <span dir="ltr">{m.phone}</span></>} · {dateFmt(m.createdAt, locale)}
                </p>
              </div>
              <div className="flex gap-2">
                {!m.isRead && (
                  <form action={markMessageRead}>
                    <input type="hidden" name="id" value={m.id} />
                    <input type="hidden" name="locale" value={locale} />
                    <button className="btn-outline px-3 py-1.5 text-xs">{t.admin.markRead}</button>
                  </form>
                )}
                <form action={deleteMessage}>
                  <input type="hidden" name="id" value={m.id} />
                  <input type="hidden" name="locale" value={locale} />
                  <ConfirmButton className="btn-danger px-3 py-1.5 text-xs">{t.common.delete}</ConfirmButton>
                </form>
              </div>
            </div>
            <p className="mt-3 whitespace-pre-line text-sm">{m.message}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

import { getDictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { ChatIcon } from "./Icons";

export function WhatsAppButton({ number, locale }: { number: string; locale: Locale }) {
  const digits = number.replace(/\D/g, "");
  if (!digits) return null;
  const t = getDictionary(locale);
  return (
    <a
      href={`https://wa.me/${digits}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t.contact.whatsapp}
      className="fixed bottom-5 end-5 z-30 flex size-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition hover:scale-105"
    >
      <ChatIcon className="size-7" />
    </a>
  );
}

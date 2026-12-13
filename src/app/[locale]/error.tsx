"use client";

import { useI18n } from "@/components/I18nProvider";

// Shown when a page throws. Error details are never shown to visitors (they're in the server logs).
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useI18n();
  return (
    <main id="main" className="container-page flex flex-1 flex-col items-center justify-center py-24 text-center">
      <h1 className="text-2xl font-semibold">{t.common.errorGeneric}</h1>
      <button type="button" onClick={reset} className="btn-primary mt-6">↻</button>
    </main>
  );
}

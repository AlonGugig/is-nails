import { getSettings, shippingConfig } from "@/lib/settings";
import { getDictionary } from "@/i18n";
import { adminLocale } from "../_util";
import { ShippingRatesForm } from "../forms";

export default async function AdminShipping({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await adminLocale(params);
  const t = getDictionary(locale);
  const settings = await getSettings();
  const { rates } = shippingConfig(settings);
  return (
    <div className="max-w-5xl space-y-6">
      <h1 className="text-2xl font-bold">{t.admin.shippingRates}</h1>
      <p className="text-sm text-muted">{t.admin.ratesIntro}</p>
      {settings.shippingRatesReviewed !== "true" && (
        <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {t.admin.ratesWarning}{" "}
          <a href="https://israelpost.co.il/" target="_blank" rel="noopener noreferrer" className="font-medium underline">israelpost.co.il</a>
        </p>
      )}
      <ShippingRatesForm rates={rates} settings={settings} />
    </div>
  );
}

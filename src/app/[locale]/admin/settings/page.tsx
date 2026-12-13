import { getSettings } from "@/lib/settings";
import { getDictionary } from "@/i18n";
import { adminLocale } from "../_util";
import { SettingsForm, TestEmailForm } from "../forms";

export default async function AdminSettings({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await adminLocale(params);
  const t = getDictionary(locale);
  const settings = await getSettings();
  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold">{t.admin.storeSettings}</h1>
      <TestEmailForm />
      <SettingsForm settings={settings} />
    </div>
  );
}

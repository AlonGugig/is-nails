import QRCode from "qrcode";
import { db } from "@/lib/db";
import { requireAdminPage } from "@/lib/auth";
import { decryptSecret, otpauthUri } from "@/lib/totp";
import { getSettings } from "@/lib/settings";
import { env } from "@/lib/env";
import { PASSWORD_MIN_LENGTH } from "@/lib/constants";
import { getDictionary } from "@/i18n";
import { adminLocale } from "../_util";
import { startTwoFactorSetup } from "../actions";
import { ChangePasswordForm, ConfirmTwoFactorForm, DisableTwoFactorForm, LogoutOthersForm } from "../forms";
import { ShieldIcon } from "@/components/Icons";

export default async function AdminSecurity({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await adminLocale(params);
  const t = getDictionary(locale);
  const a = t.admin;
  const admin = await requireAdminPage(locale);
  const user = await db.user.findUniqueOrThrow({ where: { id: admin.id } });
  const sessions = await db.session.count({ where: { userId: admin.id, expiresAt: { gt: new Date() } } });
  const canUse2fa = process.env.NODE_ENV !== "production" || !!env().APP_SECRET;

  // Pending setup: show the QR code (rendered on the server as an SVG data URI — no external service)
  let setup: { qr: string; secret: string } | null = null;
  if (!user.totpEnabled && user.totpSecret) {
    const secret = decryptSecret(user.totpSecret);
    if (secret) {
      const uri = otpauthUri(secret, user.email, (await getSettings()).storeName);
      const svg = await QRCode.toString(uri, { type: "svg", margin: 1, width: 200 });
      setup = { qr: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`, secret: secret.match(/.{1,4}/g)!.join(" ") };
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold">{a.security}</h1>

      <section className="card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-semibold"><ShieldIcon /> {a.twoFactor}</h2>
          <span className={`rounded-full px-3 py-1 text-xs font-medium ${user.totpEnabled ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
            {user.totpEnabled ? a.twoFactorOn : a.twoFactorOff}
          </span>
        </div>
        <p className="text-sm text-muted">{a.twoFactorIntro}</p>

        {!canUse2fa ? (
          <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{a.twoFactorNoSecret}</p>
        ) : user.totpEnabled ? (
          <DisableTwoFactorForm />
        ) : setup ? (
          <div className="space-y-4">
            <p className="text-sm">{a.twoFactorScan}</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={setup.qr} alt="QR" width={200} height={200} className="rounded-lg border border-line bg-white p-2" />
            <p className="text-sm">
              {a.twoFactorManual} <code dir="ltr" className="rounded bg-sand px-2 py-1 font-mono text-sm">{setup.secret}</code>
            </p>
            <ConfirmTwoFactorForm />
          </div>
        ) : (
          <form action={startTwoFactorSetup}>
            <input type="hidden" name="locale" value={locale} />
            <button className="btn-brand">{a.twoFactorStart}</button>
          </form>
        )}
      </section>

      <section className="card space-y-4 p-6">
        <h2 className="font-semibold">{a.changePassword}</h2>
        <ChangePasswordForm minLength={PASSWORD_MIN_LENGTH} />
      </section>

      <section className="card space-y-3 p-6">
        <h2 className="font-semibold">{a.sessions}: {sessions}</h2>
        <p className="text-sm text-muted">{a.securityTips}</p>
        <LogoutOthersForm />
      </section>
    </div>
  );
}

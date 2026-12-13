# I.S Nails: going live, step by step

This guide takes the project from your computer to a live site on your own domain.
Expect about **3 hours** for the technical steps. **Payment-provider approval takes several days, so start step 0 first.**

The setup:

| Piece | Service | Cost |
|---|---|---|
| Code hosting | GitHub (private repo) | Free |
| Website hosting | Vercel | Free while testing; **Pro plan ($20/mo) once you sell**, because the free plan is for non-commercial use only |
| Database | Neon (PostgreSQL) | Free tier |
| Product images | Vercel Blob | Free tier, then very cheap |
| Card payments | PayPlus (Visa, Mastercard, Amex, Diners, Isracard, Apple Pay, Google Pay, Bit) | Per-transaction fee plus any monthly fee in your contract |
| PayPal | PayPal Business | Per-transaction fee (international rates apply to foreign buyers) |
| Emails | Resend | Free up to 3,000 emails per month |
| Domain | Cloudflare Registrar or Porkbun | About $10/yr for `.com`; `.co.il` costs more |

> A cheaper alternative to Vercel Pro is **Railway** (about $5/mo). See the appendix at the end.

---

## 0. Start these now (they take days)

1. **Open a business** (עוסק פטור or עוסק מורשה) if you don't have one. Payment processors require it.
2. **Apply to PayPlus** at https://www.payplus.co.il. Ask for a **hosted payment page (דף תשלום)** with **API access**, and ask them to enable **foreign cards**, **Apple Pay / Google Pay** and **Bit** on it. They will ask for your site URL and your terms/privacy pages. You can give them the Vercel URL from step 4 before you have a domain.
   *Alternatives with similar hosted pages: Cardcom, Tranzila, Grow (Meshulam). Payments live in `src/lib/payments/`, so switching later is a contained change.*
3. **Open a PayPal Business account** at https://www.paypal.com/il/business (free). Verify the email and link the Israeli bank account so you can withdraw.
4. **Lawyer and accountant review.** The legal pages in `src/i18n/legal.ts` are **templates** (in Hebrew, English, Spanish and Russian; the Hebrew version is the binding one). Have them reviewed. Ask your accountant how invoices/receipts (חשבוניות) will be issued for Israeli and foreign customers.

---

## 1. Run it on your computer first

You need **Node.js 20+**, **Git** and **Docker Desktop** (for a local database).

```powershell
cd "C:\Users\orile\Documents\Visual Studio 2015\Projects\IrisShop"
docker compose up -d           # starts a local PostgreSQL
npm install
npx prisma migrate dev         # creates the database tables
npm run db:seed                # creates the admin user + demo products
npm run dev
```

Open http://localhost:3000. Log in at http://localhost:3000/he/account/login with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from your `.env` file.
In development `PAYMENT_PROVIDER="mock"` gives you a fake payment page, so you can test the whole purchase flow without a card. Emails are printed in the terminal instead of being sent.

---

## 2. Buy a domain

**Recommended: Cloudflare Registrar** (https://dash.cloudflare.com → Domain Registration → Register). It sells at cost with no markup on renewals and includes free DNS and DDoS protection.
**Alternative: Porkbun** (https://porkbun.com). Cheap, easy, free WHOIS privacy.

Tips:
- For an international audience a **`.com`** is best (about $10/yr), for example `isnails.com`, `isnails.shop` or `isnailsstore.com` (check which are free).
- Always compare the **renewal** price, not just the first year.
- `.co.il` is sold only by ISOC-IL accredited registrars (for example LiveDNS or Domain The Net) for about ₪60–90/yr.
- Turn on **2-factor authentication** on the registrar account.

---

## 3. Put the code on GitHub (private)

1. Create a free account at https://github.com and enable **2FA** (Settings → Password and authentication).
2. Create a **new private repository** called `is-nails`. Don't add a README.
3. In PowerShell, in the project folder:

```powershell
git init
git add .
git commit -m "Initial version of I.S Nails"
git branch -M main
git remote add origin https://github.com/<your-username>/is-nails.git
git push -u origin main
```

> `.env` is in `.gitignore` and will **not** be uploaded. That's intentional: secrets never go to GitHub.
> Check with `git status` before committing; `.env` must not appear.

---

## 4. Create the Vercel project

1. Sign up at https://vercel.com **with your GitHub account** and enable 2FA.
2. **Add New → Project →** import `is-nails`. Framework: Next.js (auto-detected). **Don't deploy yet.** Open *Environment Variables* first, or let the first deploy fail; that's fine.

### 4a. Database (Neon)
1. In the Vercel project: **Storage → Create → Neon (Postgres)**. Choose region **Frankfurt (eu-central-1)**, the closest to Israel.
2. Connect it to the project. Vercel adds `DATABASE_URL` and `DATABASE_URL_UNPOOLED` automatically.

### 4b. Image storage (Vercel Blob)
1. **Storage → Create → Blob**, then connect it to the project. This adds `BLOB_READ_WRITE_TOKEN`.

### 4c. Region
**Settings → Functions → Function Region**: pick **Frankfurt (fra1)**, the same region as the database.

### 4d. Environment variables
**Settings → Environment Variables**, for *Production*:

| Name | Value |
|---|---|
| `APP_URL` | `https://<project>.vercel.app` for now; change it to `https://your-domain.com` in step 6 |
| `APP_SECRET` | a random 48+ character string (a password manager can generate one). **Required.** Never change it later, or two-step verification must be set up again |
| `PAYMENT_PROVIDER` | `none` until PayPlus is approved, then `payplus` |
| `PAYPLUS_ENV` | `sandbox` while testing, `production` when live |
| `PAYPLUS_API_KEY` | from the PayPlus dashboard |
| `PAYPLUS_SECRET_KEY` | from the PayPlus dashboard (**keep it secret**) |
| `PAYPLUS_PAYMENT_PAGE_UID` | from the PayPlus dashboard → payment pages |
| `PAYPAL_ENV` | `sandbox` while testing, `live` when live (see step 9) |
| `PAYPAL_CLIENT_ID` / `PAYPAL_CLIENT_SECRET` / `PAYPAL_WEBHOOK_ID` | see step 9; leave empty to hide PayPal |
| `RESEND_API_KEY` | see step 7 |
| `EMAIL_FROM` | `I.S Nails <orders@your-domain.com>` |

> If **both** PayPlus and PayPal are off, the site works as a catalog ("orders open soon").

### 4e. Deploy
**Deployments → Redeploy.** When it's done you get a URL like `https://is-nails-xxxx.vercel.app`.

---

## 5. Create the database tables, the admin user and the store settings

Run this **once** from your computer. Copy the **unpooled** connection string from Vercel → Storage → your Neon database → `.env.local` tab (`DATABASE_URL_UNPOOLED`).

```powershell
# Temporarily point the CLI at the production database (this PowerShell window only)
$env:DATABASE_URL_UNPOOLED = "postgresql://...neon.tech/neondb?sslmode=require"
$env:DATABASE_URL = $env:DATABASE_URL_UNPOOLED

npx prisma migrate deploy                                                # creates the tables
npm run create-admin -- irissorbach@gmail.com "a-long-unique-password-16+"
```

> Use a **long, unique password** (a password manager helps). Don't run `db:seed` in production unless you want the demo products.

Then open `https://<project>.vercel.app/he/account/login`, log in, and go through the admin:

1. **ניהול → אבטחה:** turn on **two-step verification** (scan the QR code with Google/Microsoft Authenticator). Every admin login will need the phone code, and you get an email alert on every admin login.
2. **ניהול → הגדרות → "פרטי בעלת העסק":**
   - *Notification email* — new orders, contact messages and security alerts go here (already `irissorbach@gmail.com`; change it any time).
   - *Public contact email*, *phone* and *WhatsApp* — shown to customers on the site and in emails. **Fill in your phone number here.**
   - Business name/ID, accessibility coordinator, social links. **The legal pages use these details.**
3. **ניהול → תעריפי משלוח:** the postage table is pre-filled with **estimates**. Open Israel Post's postage calculator (israelpost.co.il → "מחשבון דמי משלוח"), check the price of each service for each weight (up to 100g / 250g / 500g / 1kg / 2kg) to Israel, Europe, USA/Canada and the rest of the world, and type the real prices in. Saving the page removes the "estimates" warning.
4. **Products:** set the **weight with packaging** of each product (a kitchen scale is fine). The cart adds the packaging weight from Settings and picks the right price column.

**Future database changes:** when you change `prisma/schema.prisma`, run `npx prisma migrate dev` locally, commit the new migration folder, push, then run `npx prisma migrate deploy` against production as above.

---

## 6. Connect your domain

1. Vercel → project → **Settings → Domains → Add** → `your-domain.com`, and also add `www.your-domain.com`, set to redirect to the main one.
2. Vercel shows the DNS records to create. In **Cloudflare → your domain → DNS → Records**:
   - `A` record, name `@`, value `76.76.21.21`, **Proxy status: DNS only (grey cloud)**
   - `CNAME` record, name `www`, value `cname.vercel-dns.com`, **DNS only (grey cloud)**
   *(Use exactly the values Vercel shows if they differ.)*
3. Wait a few minutes until Vercel shows **Valid Configuration**. HTTPS certificates are automatic.
4. Update `APP_URL` in Vercel to `https://your-domain.com` and **redeploy**.
5. Optional, after everything works: submit `https://your-domain.com/sitemap.xml` in Google Search Console (it lists all 4 languages).

---

## 7. Emails (Resend)

1. Sign up at https://resend.com → **Domains → Add Domain** → `your-domain.com`.
2. Add the DNS records it shows (TXT/MX for SPF and DKIM) in Cloudflare, also **DNS only**. Add a DMARC record as well: `TXT`, name `_dmarc`, value `v=DMARC1; p=quarantine; rua=mailto:irissorbach@gmail.com`.
3. Once verified: **API Keys → Create**, then put it in `RESEND_API_KEY` in Vercel. Set `EMAIL_FROM` and redeploy.

The automatic emails:

| To | When |
|---|---|
| Customer (in their language: עברית / English / Español / Русский) | Order confirmed (after payment) · Being prepared · Shipped (with tracking number + tracking link) · Delivered · Cancelled · Refunded · Welcome (new account) · Password reset |
| You (notification email, Hebrew) | New order (with address, shipping method and package weight) · Low stock · New contact message · Admin login alert · Payment amount problem |

Customer status emails are sent when you change the order status in **Admin → Orders** (the "email the customer" box is ticked by default). Customers can reply directly to any email; replies go to your public contact email.
Without a Resend key the site still works; emails are just written to the Vercel logs (or to the terminal when running locally).

**Check that emails work:** Admin → Settings → **Send a test email**. It tells you whether the email was sent, whether email isn't set up yet, or what error the email service returned.

**Try real emails before you have a domain (Resend test mode):** create a Resend account with the address you want to receive the tests at, create an API key, and set
`RESEND_API_KEY="re_..."` and `EMAIL_FROM="I.S Nails <onboarding@resend.dev>"` (in `.env` locally, or in Vercel). Restart the server. In test mode Resend only delivers **to the email address of the Resend account itself**, so place test orders with that email. Once your domain is verified (step 2 above), change `EMAIL_FROM` to your own address and emails go to everyone.

### Street search at checkout
Customers pick their street from real map data (OpenStreetMap). By default this uses the free Photon service, which needs no setup. For guaranteed capacity once the shop is busy, create a free key at https://myprojects.geoapify.com (3,000 searches/day) and set `GEOAPIFY_API_KEY`. If the search service is ever unavailable, customers can still type their address, and the order is marked "address typed manually — please verify" for you.

---

## 8. Turn on card payments (PayPlus)

1. In the PayPlus dashboard, create a **payment page** and copy its UID, API key and secret key into Vercel. Start with `PAYPLUS_ENV=sandbox`.
2. Set `PAYMENT_PROVIDER=payplus` and redeploy.
3. **Test in sandbox** with PayPlus's test cards:
   - Place an order, pay, and confirm you return to the "thank you" page.
   - In **Admin → Orders**, the order must show **Paid** (שולם). This status is set by the secure server callback to `/api/payments/payplus/callback`.
   - Check Vercel → **Logs** for `PayPlus callback` warnings. If you see `invalid signature` or `missing order reference`, compare the callback format with PayPlus's docs; the parsing is in `src/lib/payments/payplus.ts` (`parseTransaction`, `verifyPayPlusSignature`). **The PayPlus field names were written from their public docs and must be confirmed in the sandbox.**
   - Test a failed payment: nothing is charged and the stock is released after 60 minutes.
4. When everything works: switch to `PAYPLUS_ENV=production` with your production keys, redeploy, and make one small real purchase to confirm. You can refund it from the PayPlus dashboard.

---

## 9. Turn on PayPal

1. Go to https://developer.paypal.com and log in with the PayPal Business account → **Apps & Credentials**.
2. **Sandbox first:** with the *Sandbox* toggle on, open **Default Application** (or create an app) and copy the **Client ID** and **Secret** into Vercel as `PAYPAL_CLIENT_ID` / `PAYPAL_CLIENT_SECRET`, with `PAYPAL_ENV=sandbox`.
3. In the same app, **Webhooks → Add Webhook**:
   - URL: `https://your-domain.com/api/payments/paypal/webhook` (or the vercel.app URL for now)
   - Events: **Checkout order approved**, **Payment capture completed**, **Payment capture refunded**
   - Copy the **Webhook ID** into `PAYPAL_WEBHOOK_ID`. Redeploy.
4. **Test:** in the developer dashboard → *Testing tools → Sandbox accounts* there is a test *personal* account. Place an order on the site, choose PayPal, log in with that test account and pay. You should return to the "thank you" page and the order should be **Paid** in the admin.
5. **Go live:** switch the toggle to *Live*, create a live app, copy its Client ID / Secret, create the same webhook there, put the live values in Vercel with `PAYPAL_ENV=live`, and redeploy.

Prices are charged in **ILS (₪)**; PayPal converts for foreign buyers. Refunds: PayPal dashboard → the transaction → *Refund*, then mark the order **Refunded** (זוכה) in the admin.

---

## 10. Security checklist before launch

Already built into the code:
- ✅ Card data never touches your server (PayPlus / PayPal hosted pages, PCI scope SAQ-A)
- ✅ PayPlus callbacks verified with an HMAC signature; PayPal payments **captured and verified server-side** (status, currency and exact amount); PayPal webhooks verified with PayPal's signature API and never trusted on their own
- ✅ Prices, shipping and totals always recalculated on the server; stock reserved atomically (no overselling); payments idempotent
- ✅ **Two-step verification (TOTP)** for the admin, with the secret encrypted (AES-256-GCM) in the database and replay protection
- ✅ Email alert on every admin login; admin sessions expire after 7 days; "log out all other devices"; password change logs out other devices
- ✅ Passwords hashed with bcrypt; sessions stored only as SHA-256 hashes; `HttpOnly` + `Secure` + `SameSite` `__Host-` cookies
- ✅ Rate limiting on login, 2FA codes, register, password reset, contact, coupon, checkout and payment returns
- ✅ No account enumeration on login/reset; timing-safe comparisons
- ✅ Admin access checked on the server in **every** admin page and action
- ✅ Strict Content-Security-Policy with per-request nonces, HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, COOP
- ✅ Image uploads: admin only, same-origin check, real file type detected from bytes, 4 MB limit, random file names, no SVG
- ✅ Input validated with Zod everywhere; Prisma prevents SQL injection; React escapes output; emails HTML-escaped
- ✅ Open-redirect protection on `?next=`; honeypot on the contact form; `/.well-known/security.txt`
- ✅ Secrets only in environment variables, validated at startup (`APP_SECRET` and an `https://` `APP_URL` are required in production); mock payments refused in production
- ✅ `npm audit`: 0 known vulnerabilities at the time of writing

Things **you** must do:
- [ ] Turn on two-step verification in **Admin → Security** (the dashboard reminds you until you do)
- [ ] 2FA on GitHub, Vercel, Neon, Cloudflare, Resend, PayPlus and PayPal
- [ ] A long, unique admin password; don't share the admin account (create one per person with `create-admin`)
- [ ] Lost your phone? Run `npm run create-admin -- irissorbach@gmail.com "new-password"` against the production database (step 5). It resets the password **and** turns off two-step verification so you can set it up again
- [ ] Never commit `.env`; if a secret leaks, rotate it in the provider's dashboard immediately
- [ ] Enable **GitHub Dependabot** (repo → Settings → Code security) and run `npm audit` and `npm update` monthly; redeploy after updates
- [ ] Neon: confirm point-in-time restore / backups are enabled
- [ ] Keep the legal pages and business details current (required by Israeli consumer law)
- [ ] Optional: Vercel → Settings → **Firewall**, enable bot protection and attack-challenge mode if you see abuse

---

## 11. Day-to-day

- **Add products / categories:** Admin → Products → "מוצר חדש". Hebrew and English are required; Spanish and Russian are optional (open "ספרדית ורוסית") and fall back to English. Set the **weight**.
- **Fulfil orders:** you get an email for each new order. Admin → Orders → open the order → status **בהכנה** (preparing), then **נשלח** (shipped) with the Israel Post tracking number. The customer is emailed at each step. For orders abroad, fill in the customs form (CN22) at the post office.
- **Postage prices changed?** Admin → תעריפי משלוח.
- **Coupons:** Admin → Coupons.
- **Edit About text (4 languages), announcement bar, contact details:** Admin → Settings.
- **Code changes:** edit locally, `git commit`, `git push`. Vercel deploys automatically in about a minute.

---

## Appendix: cheaper hosting with Railway (about $5/mo, commercial use allowed)

1. https://railway.com → New Project → **Deploy from GitHub repo** → `is-nails`.
2. **+ New → Database → PostgreSQL.** In the app service's Variables set `DATABASE_URL=${{Postgres.DATABASE_URL}}` and `DATABASE_URL_UNPOOLED=${{Postgres.DATABASE_URL}}`.
3. Add a **Volume** to the app service mounted at `/data`, and set `UPLOAD_DIR=/data/uploads`. Images are stored there instead of Vercel Blob.
4. Add the other variables from step 4d (`APP_URL`, `APP_SECRET`, PayPlus, PayPal, Resend).
5. Settings → **Deploy → Pre-deploy command:** `npx prisma migrate deploy`.
6. Settings → **Networking → Custom Domain** → add your domain and create the CNAME record it shows in Cloudflare (DNS only).
7. Create the admin with `npm run create-admin` using Railway's public database URL, as in step 5.

> On Railway the visitor's country isn't detected automatically (that's a Vercel header), so the cart pre-selects Israel for Hebrew visitors and asks others to choose.

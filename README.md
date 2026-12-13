# I.S Nails

An online store in **Hebrew, English, Spanish and Russian**, shipping from Israel worldwide. Built with Next.js 16, PostgreSQL (Prisma 7), Tailwind CSS 4, PayPlus (cards, Apple Pay, Google Pay, Bit) and PayPal.

**👉 To put the site online, follow [DEPLOY.md](DEPLOY.md).**

## Features

**Storefront (4 languages, RTL for Hebrew):** home page, shop with category/price/sale filters, search, sorting and paging, product pages with an image gallery and SEO structured data, cart with a **live Israel Post postage calculator** (by country and package weight), international checkout (any country, shipping options with delivery estimates, coupons, VAT shown), payment by card / Apple Pay / Google Pay / Bit (PayPlus) or **PayPal**, an order status page with tracking, customer accounts with order history and password reset, About, Contact (with spam protection), FAQ, Terms, Privacy, Shipping & Returns, an Accessibility statement (Israeli regulation), a WhatsApp button, sitemap and robots.

**Automatic emails** in the customer's language (confirmed, preparing, shipped + tracking, delivered, cancelled, refunded, welcome, password reset) and to the owner (new order, low stock, contact message, admin login alert, payment problem).

**Admin (`/he/admin`):** dashboard (revenue, orders to handle, low stock, unread messages); products (create/edit/delete, multi-image upload, sale price, stock, featured, hidden); nested categories with images; orders (status changes email the customer, tracking number, internal notes, automatic restock on cancel/refund); coupons; contact messages; an editable **shipping-rate table** (service × zone × weight); **security** (two-step verification, password change, log out other devices); and store settings (owner notification email and phone, business details, About text and announcement bar in 4 languages, social links, free-shipping thresholds, blocked countries, VAT).

## Local development

```powershell
docker compose up -d        # local PostgreSQL
copy .env.example .env      # then edit values
npm install
npx prisma migrate dev
npm run db:seed             # admin user from ADMIN_EMAIL/ADMIN_PASSWORD + demo data
npm run dev                 # http://localhost:3000
```

With `PAYMENT_PROVIDER="mock"`, checkout uses a fake payment page (development only).

## Project map

| Path | What |
|---|---|
| `src/app/[locale]/(store)/` | Public store pages |
| `src/app/[locale]/admin/` | Admin panel (`actions.ts` = all admin server actions) |
| `src/app/api/payments/payplus/callback` | Server-to-server payment confirmation |
| `src/lib/orders.ts` | Order creation, stock reservation, payment confirmation |
| `src/lib/payments/` | Payment providers (PayPlus, PayPal, mock) |
| `src/lib/shipping.ts` | Postage calculation (zones, weight brackets, default rates) |
| `src/lib/email.ts` | All automatic emails |
| `src/lib/auth.ts` | Sessions, passwords, admin checks |
| `src/proxy.ts` | Locale routing, CSP nonce, admin gate |
| `src/i18n/` | Texts in 4 languages (`he.ts`, `en.ts`, `es.ts`, `ru.ts`) and the legal page templates |
| `prisma/schema.prisma` | Database schema |

## Useful commands

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / server |
| `npm run typecheck` | TypeScript check |
| `npx prisma migrate dev --name <change>` | Create a migration after editing the schema |
| `npm run db:deploy` | Apply migrations to production |
| `npm run create-admin -- email "password"` | Create an admin or reset an admin's password |
| `npm run db:studio` | Browse the database in the browser |

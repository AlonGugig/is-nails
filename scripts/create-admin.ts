/**
 * Creates (or promotes) an admin user, or resets an admin's password.
 *   npm run create-admin -- you@example.com "a-long-strong-password"
 * Also turns off two-step verification for that account (recovery if the phone was lost).
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const [emailArg, password] = process.argv.slice(2);
const email = emailArg?.trim().toLowerCase();

if (!email || !password || password.length < 12) {
  console.error('Usage: npm run create-admin -- <email> "<password, 12+ characters>"');
  process.exit(1);
}

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL }),
});

(async () => {
  const passwordHash = await bcrypt.hash(password, 12);
  await db.user.upsert({
    where: { email },
    update: { role: "ADMIN", passwordHash, totpEnabled: false, totpSecret: null, totpLastStep: null },
    create: { email, name: "Admin", role: "ADMIN", passwordHash },
  });
  // Log out existing sessions of this user
  const u = await db.user.findUniqueOrThrow({ where: { email } });
  await db.session.deleteMany({ where: { userId: u.id } });
  console.log(`✔ ${email} is now an admin (two-step verification reset — turn it on again in Admin → Security)`);
  await db.$disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

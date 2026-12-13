import "dotenv/config";
import { defineConfig } from "prisma/config";

// The Prisma CLI (migrations, studio, seed) should use a DIRECT (non-pooled) connection.
// Neon's Vercel integration provides DATABASE_URL_UNPOOLED for this. Falls back to DATABASE_URL.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || "",
  },
});

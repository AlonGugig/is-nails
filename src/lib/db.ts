import "server-only";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({
    adapter,
    // Default interactive-transaction limit is 5s; allow more headroom (cold database, slow network)
    // so an order is never lost to a timeout. Transactions here are short; this only matters under load.
    transactionOptions: { maxWait: 10_000, timeout: 20_000 },
  });
}

// Reuse a single client across hot reloads in development.
export const db = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

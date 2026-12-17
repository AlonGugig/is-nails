// Fallback for `prisma migrate deploy`: applies prisma/migrations/*/migration.sql using the
// plain Node "pg" driver (the same one the app uses) and records them in _prisma_migrations,
// so later `prisma migrate deploy` runs see them as already applied.
//
//   $env:DATABASE_URL_UNPOOLED = "postgresql://..."
//   node scripts/db-setup.mjs
import { createHash, randomUUID } from "node:crypto";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.error("Set DATABASE_URL_UNPOOLED first.");
  process.exit(1);
}

const client = new pg.Client({
  connectionString: url,
  ssl: { rejectUnauthorized: true },
  connectionTimeoutMillis: 60_000,
});

try {
  console.log("Connecting (a sleeping Neon database can take up to a minute)...");
  await client.connect();
  const who = await client.query("select current_database() db, current_user usr");
  console.log(`Connected to database "${who.rows[0].db}" as "${who.rows[0].usr}".`);

  await client.query(`
    CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
      "id" VARCHAR(36) PRIMARY KEY NOT NULL,
      "checksum" VARCHAR(64) NOT NULL,
      "finished_at" TIMESTAMPTZ,
      "migration_name" VARCHAR(255) NOT NULL,
      "logs" TEXT,
      "rolled_back_at" TIMESTAMPTZ,
      "started_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
      "applied_steps_count" INTEGER NOT NULL DEFAULT 0
    )`);

  const done = new Set(
    (await client.query(`select migration_name from "_prisma_migrations" where finished_at is not null and rolled_back_at is null`)).rows.map((r) => r.migration_name),
  );

  const dir = "prisma/migrations";
  const names = readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(dir, d.name, "migration.sql")))
    .map((d) => d.name)
    .sort();

  for (const name of names) {
    if (done.has(name)) {
      console.log(`skip   ${name} (already applied)`);
      continue;
    }
    const sql = readFileSync(join(dir, name, "migration.sql"), "utf8");
    const checksum = createHash("sha256").update(sql).digest("hex");
    console.log(`apply  ${name} ...`);
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query(
        `insert into "_prisma_migrations" (id, checksum, migration_name, finished_at, applied_steps_count) values ($1,$2,$3,now(),1)`,
        [randomUUID(), checksum, name],
      );
      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK").catch(() => {});
      throw e;
    }
  }
  console.log("\nDone. The database tables are ready.");
} catch (e) {
  console.error("\nFAILED:", e.code || "", e.message);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}

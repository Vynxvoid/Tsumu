import { createDb } from "@tsumu/db";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { _resetRateLimits } from "../src/lib/rate-limit";

const here = path.dirname(fileURLToPath(import.meta.url));

export function makeTestDbUrl() {
  const base =
    process.env.DATABASE_URL ?? "postgres://tsumu:tsumu_dev_password@localhost:5432/tsumu";
  // Use a dedicated test database name derived from base
  const u = new URL(base);
  const dbName = `tsumu_test_${process.pid}`;
  u.pathname = `/${dbName}`;
  return { adminUrl: base, testUrl: u.toString(), dbName };
}

export async function setupTestDb() {
  const { adminUrl, testUrl, dbName } = makeTestDbUrl();
  const admin = createDb(adminUrl);
  await admin.client.unsafe(`DROP DATABASE IF EXISTS "${dbName}"`);
  await admin.client.unsafe(`CREATE DATABASE "${dbName}"`);
  await admin.client.end({ timeout: 5 });

  const test = createDb(testUrl);
  const migrationsFolder = path.resolve(here, "../../../packages/db/migrations");
  await migrate(test.db, { migrationsFolder });
  return { testUrl, db: test.db, client: test.client, dbName, adminUrl };
}

export async function teardownTestDb(ctx: {
  testUrl: string;
  client: { end: (o?: { timeout?: number }) => Promise<void> };
  dbName: string;
  adminUrl: string;
}) {
  await ctx.client.end({ timeout: 5 });
  const admin = createDb(ctx.adminUrl);
  // terminate connections then drop
  await admin.client.unsafe(
    `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${ctx.dbName}' AND pid <> pg_backend_pid()`,
  );
  await admin.client.unsafe(`DROP DATABASE IF EXISTS "${ctx.dbName}"`);
  await admin.client.end({ timeout: 5 });
}

export function setTestEnv(testUrl: string) {
  const env = process.env as Record<string, string | undefined>;
  env.NODE_ENV = "test";
  env.API_HOST = "127.0.0.1";
  env.API_PORT = "4000";
  env.LOG_LEVEL = "silent";
  env.DATABASE_URL = testUrl;
  env.TSUMU_ADMIN_API_KEY = "test-admin-key-0123456789";
  env.CORS_ORIGINS = "http://localhost:3000";
  env.REQUEST_BODY_LIMIT_BYTES = "1048576";
  _resetRateLimits();
}

export async function resetData(db: ReturnType<typeof createDb>["db"]) {
  await db.execute(
    sql`TRUNCATE TABLE skill_tags, skill_versions, skill_sources, skills, tags, publishers CASCADE`,
  );
}

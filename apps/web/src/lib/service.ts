import "server-only";
import { createDb, type Db } from "@tsumu/db";
import { RegistryService } from "@tsumu/domain";
import { requireDatabaseUrl } from "./env";

type GlobalWithDb = typeof globalThis & {
  __tsumuDb?: {
    db: Db;
    client: { end: (opts?: { timeout?: number }) => Promise<void> };
    url: string;
  };
};

export function getDb(): Db {
  const g = globalThis as GlobalWithDb;
  const url = requireDatabaseUrl();
  if (!g.__tsumuDb || g.__tsumuDb.url !== url) {
    if (g.__tsumuDb) {
      // best-effort close old connection; ignore errors (tests may swap db)
      void g.__tsumuDb.client.end({ timeout: 1 }).catch(() => {});
    }
    const conn = createDb(url);
    g.__tsumuDb = { ...conn, url };
  }
  return g.__tsumuDb.db;
}

export function getRegistryService(): RegistryService {
  return new RegistryService(getDb());
}

export async function closeDbForTests() {
  const g = globalThis as GlobalWithDb;
  if (g.__tsumuDb) {
    await g.__tsumuDb.client.end({ timeout: 5 }).catch(() => {});
    delete g.__tsumuDb;
  }
}

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.js";

export type Db = ReturnType<typeof drizzle<typeof schema>>;

export function createDb(databaseUrl: string) {
  const client = postgres(databaseUrl, {
    max: 10,
    prepare: false,
    connect_timeout: 5,
    idle_timeout: 5,
  });
  const db = drizzle(client, { schema });
  return { db, client };
}

export type DbConnection = ReturnType<typeof createDb>;

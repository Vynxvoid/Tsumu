import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./migrations",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgres://tsumu:tsumu_dev_password@localhost:5432/tsumu",
  },
  strict: true,
  verbose: true,
});

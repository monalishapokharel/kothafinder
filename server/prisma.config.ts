import "dotenv/config";
import { defineConfig, env } from "prisma/config";

// Migrations use the direct (unpooled) Neon URL; the app uses the pooled DATABASE_URL.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: env("DIRECT_URL") },
});

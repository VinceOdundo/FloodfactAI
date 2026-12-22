import path from "node:path";
import { defineConfig } from "vitest/config";

const DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/rekodi_test";

const alias = {
  "@": import.meta.dirname,
  "server-only": path.resolve(import.meta.dirname, "tests/server-only.ts"),
};

export default defineConfig({
  resolve: { alias },
  test: {
    include: ["tests/unit/**/*.test.ts", "tests/db/**/*.test.ts"],
    fileParallelism: false, // database tests share one database
    globalSetup: "tests/setup.ts",
    // Blank keys: a test run must never reach a real service.
    env: { DATABASE_URL, ANTHROPIC_API_KEY: "", WHATSAPP_ACCESS_TOKEN: "", TRANSCRIBE_URL: "" },
  },
});

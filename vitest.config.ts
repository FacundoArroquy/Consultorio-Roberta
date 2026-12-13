import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: [
      "apps/**/src/**/*.test.{ts,tsx}",
      "packages/**/*.test.{ts,tsx}",
      "legacy/assets/**/*.test.mjs",
      "scripts/**/*.test.ts",
    ],
  },
});

import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["load/market-load.bench.ts"],
    testTimeout: 1_200_000,
    hookTimeout: 120_000,
    fileParallelism: false,
  },
});

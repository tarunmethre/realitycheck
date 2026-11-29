import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    maxWorkers: 4,
    testTimeout: 15_000,
    coverage: {
      provider: "v8",
      include: [
        "packages/{core,parser,rules}/dist/index.js",
        "packages/core/dist/benchmark.js",
      ],
      reporter: ["text", "json-summary"],
      reportsDirectory: "coverage",
      reportOnFailure: true,
      thresholds: { lines: 89, branches: 79 },
    },
  },
});

import { resolve } from "node:path";
import { defineConfig } from "vite-plus";

export default defineConfig({
  test: {
    environment: "node",
    include: ["../../tests/api-perf/**/*.test.ts"],
    setupFiles: ["../../tests/api-integration/setup.ts"],
    fileParallelism: false,
    maxWorkers: 1,
    minWorkers: 1,
    hookTimeout: 60_000,
    testTimeout: 60_000,
    coverage: {
      enabled: false,
    },
  },
  oxc: {
    target: "node18",
  },
  resolve: {
    alias: [
      {
        find: /^@kaneo\/email$/,
        replacement: resolve(
          __dirname,
          "../../tests/api-integration/mocks/email.ts",
        ),
      },
    ],
  },
});

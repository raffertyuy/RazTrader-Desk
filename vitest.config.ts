import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    passWithNoTests: true,
    projects: [
      {
        extends: true,
        test: {
          name: "node-unit",
          environment: "node",
          include: ["tests/unit/**/*.test.ts"],
          setupFiles: ["tests/setup/vitest.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "jsdom-components",
          environment: "jsdom",
          include: ["tests/unit/**/*.test.tsx"],
          setupFiles: ["tests/setup/component.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "node-integration",
          environment: "node",
          include: ["tests/integration/**/*.test.ts"],
          exclude: ["tests/integration/api/**/*.test.ts"],
          setupFiles: ["tests/setup/vitest.ts"],
          sequence: { concurrent: false },
        },
      },
      {
        extends: true,
        test: {
          name: "contract",
          environment: "node",
          include: ["tests/contract/**/*.test.ts", "tests/integration/api/**/*.test.ts"],
          setupFiles: ["tests/setup/vitest.ts"],
          sequence: { concurrent: false },
        },
      },
      {
        extends: true,
        test: {
          name: "live-provider",
          environment: "node",
          include: ["tests/live/**/*.test.ts"],
          setupFiles: ["tests/setup/vitest.ts"],
        },
      },
    ],
    coverage: {
      provider: "v8",
      reportsDirectory: "coverage",
      reporter: ["text", "json-summary", "html"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/app/**",
        "src/**/*.d.ts",
        "src/infrastructure/db/schema.ts",
        "src/infrastructure/composition-root.ts",
      ],
    },
  },
});

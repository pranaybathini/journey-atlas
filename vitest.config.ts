import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    passWithNoTests: true,
    projects: [
      {
        test: {
          name: "core",
          environment: "node",
          include: [
            "packages/*/src/core/**/*.test.ts",
            "packages/*/test/**/*.test.ts",
            "apps/*/content/**/*.test.ts",
          ],
          passWithNoTests: true,
        },
      },
      {
        test: {
          name: "react",
          environment: "jsdom",
          include: ["packages/*/src/react/**/*.test.{ts,tsx}"],
          passWithNoTests: true,
        },
      },
    ],
  },
});

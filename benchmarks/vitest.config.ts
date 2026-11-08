import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@jsonflowjs/core": fileURLToPath(new URL("../packages/core/src/index.ts", import.meta.url)),
      "@jsonflowjs/react": fileURLToPath(new URL("../packages/react/src/index.tsx", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    fileParallelism: false,
    testTimeout: 900_000,
    hookTimeout: 900_000,
    dir: fileURLToPath(new URL(".", import.meta.url)),
    include: ["measure.test.tsx"],
  },
});

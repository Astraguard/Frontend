import { defineConfig } from "vitest/config";

export default defineConfig({
  // Next's tsconfig uses `jsx: "preserve"` (Next compiles JSX itself); tests
  // need esbuild to emit the automatic runtime instead.
  esbuild: { jsx: "automatic" },
  test: {
    environment: "jsdom",
    include: ["test/**/*.test.{ts,tsx}"],
    setupFiles: ["./test/setup.ts"]
  }
});

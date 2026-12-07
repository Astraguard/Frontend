import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./src/test/setup.ts"],
    // Non-secret placeholder; the API client is mocked/stubbed in every test.
    env: { VITE_API_URL: "https://api.test" }
  }
});

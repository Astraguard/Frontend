import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { crx } from "@crxjs/vite-plugin";
import manifest from "./manifest.json";

/**
 * Env vars the built extension cannot work without. Checked here, in the
 * build process, so a missing var fails `vite build` with a non-zero exit.
 * A check inside src/ only runs once the bundle is loaded in the browser —
 * by then the build has already "succeeded" and shipped a broken extension.
 */
const REQUIRED_VARS = ["VITE_API_URL"] as const;

export default defineConfig(({ command, mode }) => {
  if (command === "build") {
    const env = { ...loadEnv(mode, __dirname, "VITE_"), ...process.env };
    const missing = REQUIRED_VARS.filter((key) => !env[key]);
    if (missing.length > 0) {
      throw new Error(
        `[astraguard/extension] Missing required environment variable(s): ${missing.join(", ")}\n` +
          `  Set them in the build environment or in apps/extension/.env.local.\n` +
          `  See apps/extension/.env.example for the expected values.`
      );
    }
  }

  return {
    plugins: [react(), crx({ manifest })],
    server: {
      port: 5173,
      strictPort: true,
      hmr: { port: 5173 }
    }
  };
});

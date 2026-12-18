import os from "node:os";
import path from "node:path";
import { defineConfig } from "@playwright/test";

// Records the README's demo video: npm run demo (test/e2e/record-demo.ts). The e2e server with its fake agent and gh
// (E2E_DEMO=1), a demo repo and a temp data folder: no API calls, no GitHub, nothing of yours.
export default defineConfig({
  testDir: "test/e2e",
  testMatch: "demo.spec.ts",
  workers: 1,
  outputDir: path.join(os.tmpdir(), "sdlcopilot-demo-results"),
  use: {
    baseURL: "http://localhost:3495",
    viewport: { width: 1280, height: 800 },
    colorScheme: "light",
    video: { mode: "on", size: { width: 1280, height: 800 } },
  },
  webServer: {
    command: "node test/e2e/serve.ts",
    url: "http://localhost:3495/",
    env: { E2E_DIR: path.join(os.tmpdir(), "sdlcopilot-demo"), E2E_PORT: "3495", E2E_DEMO: "1" },
    reuseExistingServer: false,
  },
});

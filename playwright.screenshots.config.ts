import os from "node:os";
import path from "node:path";
import { defineConfig } from "@playwright/test";

// Retakes the README's screenshots (docs/images/*.png): npm run screenshots. The e2e server with its fake agent and
// gh, a demo repo and a temp data folder: no API calls, no GitHub, nothing of yours.
const dirOf = (name: string) => path.join(os.tmpdir(), name);
// Two servers: the README's own (demo data only), and one with a ticket in each state (E2E_SEED) for the Now screens.
export default defineConfig({
  testDir: "test/e2e",
  testMatch: "screenshots.spec.ts",
  workers: 1,
  use: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, colorScheme: "light" },
  projects: [
    { name: "readme", grep: /README/, use: { baseURL: "http://localhost:3497" } },
    { name: "now", grep: /Now screens/, use: { baseURL: "http://localhost:3496" } },
  ],
  webServer: [
    { command: "node test/e2e/serve.ts", url: "http://localhost:3497/", env: { E2E_DIR: dirOf("sdlcopilot-screenshots"), E2E_PORT: "3497" }, reuseExistingServer: false },
    { command: "node test/e2e/serve.ts", url: "http://localhost:3496/", env: { E2E_DIR: dirOf("sdlcopilot-screenshots-now"), E2E_PORT: "3496", E2E_SEED: "1", E2E_LONG_TICKET: "1" }, reuseExistingServer: false },
  ],
});

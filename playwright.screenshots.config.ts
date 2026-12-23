import { defineConfig } from "@playwright/test";
import { servers } from "./test/e2e/servers.ts";

// Retakes the README's screenshots (docs/images/*.png): npm run screenshots. The e2e server with its fake agent and
// gh, a demo repo and a temp data folder: no API calls, no GitHub, nothing of yours.
const { readme, now } = await servers(["readme", "now"]); // free ports, new temp folders
// Two servers: the README's own (demo data only), and one with a ticket in each state (E2E_SEED) for the Now screens.
export default defineConfig({
  testDir: "test/e2e",
  testMatch: "screenshots.spec.ts",
  workers: 1,
  use: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, colorScheme: "light" },
  projects: [
    { name: "readme", grep: /README/, use: { baseURL: `http://localhost:${readme.port}` } },
    { name: "now", grep: /Now screens/, use: { baseURL: `http://localhost:${now.port}` } },
  ],
  webServer: [
    { command: "node test/e2e/serve.ts", url: `http://localhost:${readme.port}/`, env: { E2E_DIR: readme.dir, E2E_PORT: String(readme.port) }, reuseExistingServer: false },
    { command: "node test/e2e/serve.ts", url: `http://localhost:${now.port}/`, env: { E2E_DIR: now.dir, E2E_PORT: String(now.port), E2E_SEED: "1", E2E_LONG_TICKET: "1" }, reuseExistingServer: false },
  ],
});

import { defineConfig } from "@playwright/test";
import { servers } from "./test/e2e/servers.ts";

// End-to-end: the real server and page in Chromium. npm run e2e.
// - "lab": a fake agent (no SDK), for the page's flows;
// - "real-sdk": the real Agent SDK, tools, check sandbox and git; only the model is fake (test/e2e/fake-model.ts).
const lab = await servers(["lab", "real-sdk"]); // free ports, new temp folders

export default defineConfig({
  testDir: "test/e2e",
  workers: 1, // one server per project, one database: the tests share the board
  use: { trace: "retain-on-failure" },
  projects: Object.entries(lab).map(([name, { port }]) => ({
    name,
    testMatch: name === "lab" ? "lab.spec.ts" : "real-sdk.spec.ts",
    use: { baseURL: `http://localhost:${port}` },
  })),
  webServer: Object.entries(lab).map(([name, { port, dir }]) => ({
    command: "node test/e2e/serve.ts",
    url: `http://localhost:${port}/`,
    env: { E2E_DIR: dir, E2E_PORT: String(port), ...(name === "real-sdk" ? { E2E_MODEL: "1" } : { E2E_SEED: "1", E2E_LONG_TICKET: "1" }) },
    reuseExistingServer: false,
  })),
});

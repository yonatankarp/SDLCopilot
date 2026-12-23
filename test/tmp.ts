import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Loaded first by npm test (node --import), in the runner and in each test file's process. The runner makes one temp
// folder for the run and removes it when the run ends, so the tests' mkdtemp folders (and what git or the sandbox
// writes there) don't pile up in your temp folder. The test files inherit it. One level, with a short name: a test's
// Unix socket path must stay under macOS's 104 characters.
if (!process.env.SDLCOPILOT_TEST_TMP) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sdlt-"));
  for (const k of ["SDLCOPILOT_TEST_TMP", "TMPDIR", "TEMP", "TMP"]) process.env[k] = dir; // os.tmpdir() reads TMPDIR; Windows TEMP, TMP
  process.on("exit", () => {
    try {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
    } catch {} // a file Windows still holds open: left for the OS's own temp cleanup
  });
}

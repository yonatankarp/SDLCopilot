import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Loaded first in every test process (npm test: node --import): each gets its own temp folder, removed when it exits,
// so the tests' mkdtemp folders (and what git or the sandbox writes there) don't pile up in your temp folder.
// The runner loads it too, so a test file's folder sits inside the run's, and a killed file is still cleaned up after.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sdlcopilot-test-"));
for (const k of ["TMPDIR", "TEMP", "TMP"]) process.env[k] = dir; // os.tmpdir() reads TMPDIR, Windows TEMP and TMP
process.on("exit", () => {
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  } catch {} // a file Windows still holds open: left for the OS's own temp cleanup
});

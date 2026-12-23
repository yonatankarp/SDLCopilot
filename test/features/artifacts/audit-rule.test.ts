import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { result, setup } from "../../lab.ts";

const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "lab-perm-")));
const wt = path.join(root, "wt");
fs.mkdirSync(path.join(wt, "src"), { recursive: true });
fs.writeFileSync(path.join(wt, "src", "a.ts"), "");

test("the agent can read the audit artifacts but writing them asks (the artifacts feature's rule, then the core's)", async () => {
  // [tool, file, asks?]: through the lab's own canUseTool, so the rule is the one the artifacts feature registers.
  const calls: [string, string, boolean, string?][] = [
    ["Read", "docs/agentic/2026-12-11-t-1/plan.md", false],
    ["Write", "docs/agentic/2026-12-11-t-1/plan.md", true],
    ["Edit", path.join(wt, "docs/agentic/x.md"), true],
    ["Write", "docs/AGENTIC/x.md", true, "case-insensitive file system"],
    ["Write", "docs/agentic", true],
    ["Write", "docs/agentic-notes/x.md", false, "a similar name is not the folder"],
  ];
  const s = setup(async function* (o) {
    for (const [tool, file_path] of calls) await o.canUseTool!(tool, { file_path }, { signal: o.abortController!.signal, toolUseID: `${tool} ${file_path}` } as never);
    yield result(0);
  }, "build", { worktree: wt });
  s.events.on("item", (i) => { if (i.kind === "request" && i.meta.state === "pending") setImmediate(() => s.runner.answer(i.id, { allow: true })); });
  const done = s.statusIs("done");
  s.runner.enqueue("t-1", "p");
  await done;
  const asked = new Set(s.store.listItems("t-1").filter((i) => i.kind === "request").map((i) => `${i.meta.tool} ${(i.meta.input as { file_path: string }).file_path}`));
  for (const [tool, file, asks, why] of calls) assert.equal(asked.has(`${tool} ${file}`), asks, why ?? `${tool} ${file}`);
});

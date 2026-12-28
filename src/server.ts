import fs from "node:fs";
import { claude } from "./agents/claude/index.ts";
import { defaultDataDir, startServer } from "./app.ts";
import { overridesFile } from "./core/overrides.ts";
import { gh } from "./core/git.ts";

// The lab as you run it: the real agent, your gh login, checks in the sandbox. The settings come from the environment, and those saved in the app.
try {
  await startServer({ env: process.env, agent: claude(), gh, flags: process.argv.slice(2) });
} catch (e) {
  console.error((e as Error).message);
  const saved = overridesFile(process.env.DATA_DIR ?? defaultDataDir());
  if (fs.existsSync(saved)) console.error(`(Settings saved in the app are in ${saved}: one of them may be the cause.)`);
  process.exit(1);
}

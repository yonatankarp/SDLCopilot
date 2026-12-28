import { spawn } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import type { Agent } from "../../core/agent.ts";
import { isInside } from "../../core/permissions.ts";
import { ENV_KEEP, realpathOr, RUNTIME_DIR, toolchainDirs } from "../../core/sandbox.ts";
import type { Settings } from "../../core/settings.ts";
import { acp, type Price } from "../acp/index.ts";
import type { Jail } from "../acp/jail.ts";

// OpenAI's Codex, through its Agent Client Protocol adapter (npm: @agentclientprotocol/codex-acp), which you install.

/** OpenAI's API prices, from developers.openai.com/api/docs/models on 2026-12-28. A model that isn't here can't be chosen. */
const PRICES: Record<string, Price> = {
  "gpt-6.3-astra": { input: 8, cached: 0.4, cacheWrite: 10, output: 40 },
  "gpt-6.2-sol": { input: 2, cached: 0.1, cacheWrite: 2.5, output: 10 },
  "gpt-6.1-terra": { input: 1, cached: 0.05, cacheWrite: 1.25, output: 5 },
  "gpt-6-sol": { input: 2, cached: 0.2, cacheWrite: 2.5, output: 10 },
  "gpt-6-luna": { input: 0.1, cached: 0.01, cacheWrite: 0.125, output: 0.5 },
  "gpt-5.6-sol": { input: 5, cached: 0.5, cacheWrite: 6.25, output: 30 },
  "gpt-5.6-terra": { input: 2, cached: 0.2, cacheWrite: 2.5, output: 12 },
  "gpt-5.6-luna": { input: 0.2, cached: 0.02, cacheWrite: 0.25, output: 1.2 },
};
// shortcut: a prompt over 272k tokens costs double, which isn't counted; Codex compacts its context before that (258k on
// the models tried). Count it when a model's window is larger.

export const CODEX_SETTINGS: Settings = {
  CODEX_MODEL: {
    meaning: "The model Codex runs on, whatever the phase's tier (default gpt-6-luna)",
    default: "gpt-6-luna",
    check: (v) => { if (!Object.hasOwn(PRICES, v!)) throw new Error(`CODEX_MODEL must be a model the lab knows the price of (${Object.keys(PRICES).join(", ")}), not "${v}"`); },
  },
};

const COMMAND = "codex-acp";
const DOMAINS = ["chatgpt.com", "*.chatgpt.com", "auth.openai.com", "api.openai.com"];

/** Its own settings on top of the empty ones in its home: no shell, no web, no instructions from files. */
const CONFIG = { features: { shell_tool: false, unified_exec: false }, web_search: "disabled", project_doc_max_bytes: 0 };

/** env: the lab's, read at each run (PATH, CODEX_MODEL). home: Codex's own, apart from yours: your ~/.codex can bring tools and hooks that run without asking. */
export function codex({ env, home: at }: { env: NodeJS.ProcessEnv; home: string }): Agent {
  const home = path.resolve(at); // it starts in another folder
  const signIn = `CODEX_HOME="${home}" ${COMMAND} login`;
  const model = () => env.CODEX_MODEL ?? CODEX_SETTINGS.CODEX_MODEL.default!;
  return acp({
    name: "codex",
    label: "Codex",
    phases: ["review", "security"], // where it was tried
    model,
    price: (m) => (Object.hasOwn(PRICES, m) ? PRICES[m] : undefined),
    signIn: () => `Codex isn't signed in for the lab. In a terminal, run: ${signIn}`,
    ready: () => {
      if (process.platform === "win32") return "Codex can't run on Windows yet: the lab can't put the whole agent in its sandbox there. Choose Claude for this phase in Settings.";
      if (!which(COMMAND, env.PATH)) return `Codex isn't installed: the lab found no ${COMMAND} on its PATH. In a terminal, run: npm install -g @agentclientprotocol/codex-acp. Then sign in: ${signIn}`;
      return fs.existsSync(path.join(home, "auth.json")) ? null : `Codex isn't signed in for the lab. In a terminal, run: ${signIn}`;
    },
    launch: ({ dir, cwd, worktree }) => {
      const jail = codexJail({ command: which(COMMAND, env.PATH)!, dir, worktree, home: realpathOr(home), env });
      fs.mkdirSync(path.join(dir, "tmp"));
      const kept = Object.fromEntries(ENV_KEEP.flatMap((k) => (env[k] === undefined ? [] : [[k, env[k]]])));
      return spawn(process.execPath, [path.join(import.meta.dirname, "..", "acp", "jail.ts"), JSON.stringify(jail)], {
        cwd,
        stdio: ["pipe", "pipe", "pipe"],
        env: {
          ...kept, // no key or token of yours: Codex signs in with what is in its home
          HOME: dir, CLAUDE_CODE_TMPDIR: path.join(dir, "tmp"), CODEX_HOME: realpathOr(home), NO_BROWSER: "1", INITIAL_AGENT_MODE: "read-only", CODEX_CONFIG: JSON.stringify(CONFIG),
          // The sandbox keeps programs from macOS's certificate service; the same certificates are in this file.
          ...(process.platform === "darwin" && { SSL_CERT_FILE: "/etc/ssl/cert.pem", CODEX_CA_CERTIFICATE: "/etc/ssl/cert.pem" }),
        },
      });
    },
  });
}

/** What Codex and all it starts may touch: it writes only the run's folder and its own home, and reads nothing else of yours but the worktree. */
export function codexJail(o: { command: string; dir: string; worktree: string; home: string; env: NodeJS.ProcessEnv; userHome?: string }): Jail {
  const userHome = realpathOr(o.userHome ?? os.homedir());
  const lab = path.join(import.meta.dirname, "..", "..", "..");
  const zod = path.dirname(realpathOr(createRequire(import.meta.url).resolve("zod/package.json")));
  const worktree = realpathOr(o.worktree);
  // npm puts only a link in its bin folder: the program itself, and the packages it needs, are elsewhere.
  const program = realpathOr(o.command);
  const [around, ...inPackages] = program.split(`${path.sep}node_modules${path.sep}`);
  const npm = inPackages.length > 0;
  const repo = repoOf(worktree);
  return {
    command: [npm ? program : o.command],
    allowedDomains: DOMAINS,
    filesystem: {
      // The lab's data folder too, and the ticket's repository, wherever they are: a remote's URL can hold a token.
      denyRead: [userHome, path.dirname(o.home), ...(repo && !isInside(repo, userHome) ? [repo] : []), ...sharedTmp()],
      // The lab's own code and zod: its tools run in here.
      allowRead: [worktree, o.dir, o.home, RUNTIME_DIR, ...(npm ? [path.join(around, "node_modules")] : []), ...toolchainDirs({ ...o.env, PATH: `${o.env.PATH ?? ""}${path.delimiter}${path.dirname(process.execPath)}` }, userHome), path.join(lab, "src"), path.join(lab, "package.json"), zod],
      allowWrite: [o.dir, o.home],
      denyWrite: [worktree, ...sharedTmp()],
    },
  };
}

/** The sandbox runtime lets every program write here, and others keep their files in it. */
const sharedTmp = () => ["/tmp/claude", "/private/tmp/claude"].filter((d) => fs.existsSync(d));

/** The repository a worktree belongs to, from its .git file; null: it is a repository itself, or none. */
function repoOf(worktree: string): string | null {
  try {
    const gitDir = /^gitdir: (.+)$/m.exec(fs.readFileSync(path.join(worktree, ".git"), "utf8"))![1];
    return realpathOr(path.resolve(worktree, gitDir, "..", "..", ".."));
  } catch {
    return null;
  }
}

function which(name: string, PATH = ""): string | null {
  for (const d of PATH.split(path.delimiter)) {
    if (!path.isAbsolute(d)) continue;
    const file = path.join(d, name);
    try {
      fs.accessSync(file, fs.constants.X_OK);
      return file;
    } catch {}
  }
  return null;
}

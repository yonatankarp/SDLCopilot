import { execFileSync, spawn } from "node:child_process";
import { SandboxManager, type SandboxRuntimeConfig } from "@anthropic-ai/sandbox-runtime";

// Runs one program in a sandbox of its own (node jail.ts <policy json>), its stdin and stdout passed through. A process
// per agent run, not the lab's shared sandbox: that one has a single list of hosts, and changing it waits for every check.

export interface Jail {
  command: string[];
  allowedDomains: string[];
  filesystem: NonNullable<SandboxRuntimeConfig["filesystem"]>;
}

const KILL_GRACE_MS = 2_000;
const LOOK_MS = 1_000;

/** Every process now: its parent, and when it started (a pid is used again). */
function processes(): Map<number, { parent: number; since: string }> {
  const out = execFileSync("ps", ["-A", "-o", "pid=,ppid=,lstart="], { encoding: "utf8", env: { PATH: "/usr/bin:/bin", LC_ALL: "C" } });
  return new Map([...out.matchAll(/^\s*(\d+)\s+(\d+)\s+(.+?)\s*$/gm)].map((m) => [Number(m[1]), { parent: Number(m[2]), since: m[3] }]));
}

if (import.meta.main) {
  const jail = JSON.parse(process.argv[2]) as Jail;
  const network = { allowedDomains: jail.allowedDomains, deniedDomains: [], allowLocalBinding: false };
  await SandboxManager.initialize({ network, filesystem: jail.filesystem }, undefined, false);
  const { errors } = await SandboxManager.checkDependenciesAsync();
  if (errors.length) {
    console.error(`The sandbox can't start: ${errors.join("; ")}`);
    process.exit(1);
  }
  const quoted = jail.command.map((a) => `'${a.replaceAll("'", `'\\''`)}'`).join(" ");
  const { argv } = await SandboxManager.wrapWithSandboxArgv(quoted, undefined, { filesystem: jail.filesystem }, new AbortController().signal, process.cwd());
  // detached: a group of its own, so a kill reaches what it started.
  const child = spawn(argv[0], argv.slice(1), { stdio: "inherit", detached: true });
  // What it started, also in groups of their own, which a group's kill misses. On Linux they are in the sandbox's own
  // pid namespace and end with it.
  // shortcut: seen once a second: one that leaves its parent within that second is missed; it stays in the sandbox.
  const started = new Map<number, string>();
  const look = () => {
    if (process.platform !== "darwin") return;
    try {
      const all = processes();
      const ours = new Set([child.pid!, ...[...started.keys()].filter((p) => all.get(p)?.since === started.get(p))]);
      for (let size = 0; size !== ours.size; ) {
        size = ours.size;
        for (const [pid, p] of all) if (ours.has(p.parent)) ours.add(pid);
      }
      for (const pid of ours) if (all.has(pid)) started.set(pid, all.get(pid)!.since);
    } catch {} // ps failed: the group's kill still runs
  };
  const sweep = () => {
    look();
    group("SIGKILL");
    if (!started.size) return;
    const all = processes();
    for (const [pid, since] of started) if (all.get(pid)?.since === since) try { process.kill(pid, "SIGKILL"); } catch {}
  };
  const group = (signal: NodeJS.Signals) => { try { process.kill(-child.pid!, signal); } catch {} };
  const stop = (_?: unknown) => {
    look();
    group("SIGTERM");
    setTimeout(sweep, KILL_GRACE_MS);
  };
  // The lab died without a word: nobody counts what the agent spends any more.
  const lab = process.ppid;
  let left = false;
  setInterval(() => {
    look();
    if (process.ppid !== lab && !left) stop((left = true));
  }, LOOK_MS).unref();
  for (const s of ["SIGTERM", "SIGINT", "SIGHUP"] as const) process.on(s, stop);
  child.on("error", (e) => (console.error(e.message), process.exit(1)));
  // exit, not close: something it left behind may hold its output open.
  child.on("exit", (code) => {
    try { sweep(); } catch {} // what it left behind
    void SandboxManager.reset().finally(() => process.exit(code ?? 1));
  });
}

import { spawn } from "node:child_process";
import { SandboxManager, type SandboxRuntimeConfig } from "@anthropic-ai/sandbox-runtime";

// Runs one program in a sandbox of its own (node jail.ts <policy json>), its stdin and stdout passed through. A process
// per agent run, not the lab's shared sandbox: that one has a single list of hosts, and changing it waits for every check.

export interface Jail {
  command: string[];
  allowedDomains: string[];
  filesystem: NonNullable<SandboxRuntimeConfig["filesystem"]>;
}

const KILL_GRACE_MS = 2_000;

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
  const group = (signal: NodeJS.Signals) => { try { process.kill(-child.pid!, signal); } catch {} };
  const stop = () => {
    group("SIGTERM");
    setTimeout(() => group("SIGKILL"), KILL_GRACE_MS);
  };
  for (const s of ["SIGTERM", "SIGINT", "SIGHUP"] as const) process.on(s, stop);
  child.on("error", (e) => (console.error(e.message), process.exit(1)));
  child.on("close", (code) => {
    group("SIGKILL"); // what it left behind
    void SandboxManager.reset().finally(() => process.exit(code ?? 1));
  });
}

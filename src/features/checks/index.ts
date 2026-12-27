import { minutes, type Settings, whole } from "../../core/settings.ts";
import type { FeatureFactory, StepContext } from "../../core/feature.ts";
import { found, HttpError } from "../../core/http.ts";
import { status } from "../../core/statuses.ts";
import type { Item, Ticket } from "../../core/store.ts";
import { fenced, when } from "../../core/markdown.ts";
import { fixPrompt } from "./prompts.ts";
import { ciPlanOutput, ciStepLines, parseCiOnly } from "./ci.ts";
import { execFileSync } from "node:child_process";
import { gitAsync } from "../../core/git.ts";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { blockedHosts, buildToolEnv, cantStart, gradleShared, ticketHome, type RunCheck } from "./sandbox.ts";
import { agentSandbox, commitPaths } from "../../core/sandbox.ts";
import { changesTest, TEST_PATTERNS, testPatternsOf } from "./tests.ts";

export interface CheckSettings {
  runCheck: RunCheck;
  /** After this many rounds of "checks failed, agent fixes", the ticket stops and waits for you. */
  maxFixRounds: number;
  /** Files a fix run may change only with your approval (see tests.ts). */
  testPatterns?: RegExp[];
  /** The phase whose model runs the last fix round (the one that wrote the plan): one try from a stronger reader. */
  lastRoundModel?: string;
  /** The agent's Bash runs sandboxed, without asking (hosts it may reach: VERIFY_ALLOWED_DOMAINS). None: every command asks. */
  /** Hosts the checks may reach (VERIFY_ALLOWED_DOMAINS): the planner is told, to sort CI steps. */
  allowedDomains?: string[];
  /** The OS the checks run on (default: this one). */
  platform?: NodeJS.Platform;
  agentSandbox?: { allowedDomains: string[]; env: NodeJS.ProcessEnv; home: string; checkHome?: string };
  /**
   * Merges the base branch's newer commits into the ticket's branch: "merged", "current" (nothing new) or
   * "conflict" (undone). For a failure no fix can reach because its fix landed on the base (2096 and d57d).
   */
  mergeBase?: (t: Ticket) => Promise<"merged" | "current" | "conflict">;
}

/** The checks' settings (the composition root lists them; the core checks them and fills in the defaults). */
export const CHECK_SETTINGS: Settings = {
  VERIFY_ALLOWED_DOMAINS: { meaning: "Comma-separated hosts checks and the agent's sandboxed Bash may reach (default none)" },
  CHECK_TIMEOUT_MIN: { meaning: "Minutes per check run (default 15)", default: "15", check: minutes },
  MAX_FIX_ROUNDS: { meaning: "Fix runs after failing checks (default 3)", default: "3", check: whole(0) },
  TEST_PATTERNS: { meaning: "Comma-separated regular expressions for test files (default built in)", check: (v) => void testPatternsOf(v) },
};

/**
 * Step 03: runs the agreed checks after a successful build run. Pass: on to the next step (the review). Fail: the
 * agent gets the output and another run to fix it, until maxFixRounds; then the ticket waits for you. The command
 * is the ticket's `checkCommand` field (the plan's, as you approved it). None: nothing to run.
 */
/** The checks' counts on a job: fix rounds in this chain, and whether the base branch was merged in once. */
type CheckCounts = { fixRound: number; baseMerged: number };

export const checks = (s: CheckSettings): FeatureFactory => (core) => {
  // Options are read where used (never copied here): the caller may pass getters, so a changed setting applies next time.
  const { runCheck, lastRoundModel, agentSandbox: box, platform = process.platform } = s;
  const maxFixRounds = () => s.maxFixRounds;
  const testPatterns = () => s.testPatterns ?? TEST_PATTERNS;
  const { addItem, setStatus, enqueue } = core;

  /** retried: your "Retry checks" click, which buys one fix round past maxFixRounds (the agent hasn't seen this output). */
  async function verify({ ticket, job, signal, next }: StepContext, retried = false): Promise<void> {
    // An item-by-item build (tasks) checks one item at a time, then the full command; otherwise the plan's, as you approved it.
    const scoped = core.feature("tasks")?.checkFor(ticket);
    const agreed = scoped ? scoped.command : core.view(ticket).checkCommand; // agreed with the plan (gates); none: nothing to run
    if (typeof agreed !== "string" || !agreed) return next();
    let command: string = agreed;
    const counts = core.counters<CheckCounts>(job);
    const fixRound = counts.fixRound ?? 0;
    setStatus(ticket.id, "checking");
    let r = await runCheck(command, ticket.worktree, ticket.repo, signal);
    if (signal.aborted) return void setStatus(ticket.id, "cancelled");
    let passed = r.exitCode === 0 && !r.timedOut;
    const tree = await treeOf(ticket.worktree);
    const last = core.store.listItems(ticket.id).findLast((i) => i.kind === "check");
    const meta = { command, passed, exitCode: r.exitCode, timedOut: r.timedOut, durationMs: r.durationMs, fixRound, tree, scope: scoped?.label ?? null };
    addItem(ticket.id, { kind: "check", text: r.output.slice(-16_000), meta });
    // Tests first: when the checks pass, each test-first command runs again. A failure is a failed check (a fix round).
    if (passed && !scoped) {
      for (const extra of core.feature("testsfirst")?.commands(ticket.id) ?? []) {
        if (extra === command) continue; // it just passed
        const x = await runCheck(extra, ticket.worktree, ticket.repo, signal);
        if (signal.aborted) return void setStatus(ticket.id, "cancelled");
        const ok = x.exitCode === 0 && !x.timedOut;
        addItem(ticket.id, { kind: "check", text: x.output.slice(-16_000), meta: { command: extra, passed: ok, exitCode: x.exitCode, timedOut: x.timedOut, durationMs: x.durationMs, fixRound, tree, scope: "tests first" } });
        if (!ok) {
          r = x;
          command = extra;
          passed = false;
          break;
        }
      }
    }
    if (passed) return next();
    // The sandbox refused a host: no change to the code fixes that (#274's ticket spent 4 fix rounds on it).
    const hosts = blockedHosts(r.output);
    if (hosts) {
      addItem(ticket.id, { kind: "error", text: blockedHostsNote(hosts), meta: { hosts } });
      return void setStatus(ticket.id, "checks_failed");
    }
    // The command couldn't start (a34c: "kotlin does not contain a Gradle build"): the check command or the machine, so a fix run on the code is a guess.
    const start = cantStart(r.output, r.exitCode);
    if (start) {
      addItem(ticket.id, { kind: "error", text: cantStartNote(start), meta: { cantStart: start } });
      return void setStatus(ticket.id, "checks_failed");
    }
    if (fixRound >= maxFixRounds() && !retried) return void setStatus(ticket.id, "checks_failed");
    // The same files failed before, in this chain of fix rounds: another would run the same code (#26 ran 12). Not
    // after your message (round 0) or retry: you may have fixed the environment, and the agent should see the new output.
    if (fixRound > 0 && !retried && tree && last && !last.meta.passed && last.meta.tree === tree) {
      // The fix may be on the base branch already (a test fixed there): merge it in and check once more, once per chain.
      const merged = s.mergeBase && !counts.baseMerged ? await s.mergeBase(ticket).catch(() => "conflict" as const) : "current";
      if (signal.aborted) return void setStatus(ticket.id, "cancelled");
      if (merged === "merged") {
        addItem(ticket.id, { kind: "auto", text: "No file changed since the last failing check. The base branch has newer commits, so the lab merged them into the branch and runs the checks again.", meta: { baseMerged: true } });
        return verify({ ticket, job: { ...job, counters: core.withCounters(job, { ...counts, baseMerged: 1 }) }, signal, next }, retried);
      }
      const why = merged === "conflict" ? " Merging the base branch's newer commits conflicted, so the lab undid it." : "";
      addItem(ticket.id, { kind: "error", text: `No file changed since the last failing check, so another fix round would fail the same way.${why} The cause is likely outside the code: dependencies, the environment or the check command. Fix that, then send a message to try again.`, meta: {} });
      return void setStatus(ticket.id, "checks_failed");
    }
    const round = fixRound + 1;
    enqueue(ticket.id, fixPrompt(command, r), {
      resume: true, fix: true, fixKind: "checks", label: `fix after checks, round ${round}`, counters: core.withCounters(job, { ...counts, fixRound: round }), ...(round >= maxFixRounds() && lastRoundModel && { modelOf: lastRoundModel }),
    });
  }

  const retries = new Map<string, AbortController>();

  return {
    name: "checks",
    // A getter: the planner is told the hosts as they are now (VERIFY_ALLOWED_DOMAINS can change while the lab runs).
    get planOutput() { return ciPlanOutput(platform, s.allowedDomains ?? []); },
    on: { cancelling: (id: string) => retries.get(id)?.abort() },
    routes: [{
      method: "POST",
      path: /^\/api\/tickets\/([\w-]+)\/checks\/retry$/,
      handle: ({ params: [id] }: { params: string[] }) => {
        const ticket = found(core.store.getTicket(id), "No such ticket");
        if (ticket.status !== "checks_failed") throw new HttpError(409, "Only failed checks can be retried");
        const ac = new AbortController();
        retries.set(id, ac);
        // Past the last fix round: a failure gets one extra fix round, whose own failure then stops (fixRound > max).
        const ctx = { ticket, job: { ticketId: id, prompt: "", counters: core.withCounters({ counters: {} }, { fixRound: maxFixRounds() }) }, signal: ac.signal };
        void verify({ ...ctx, next: () => core.continueAfter("checks", ctx) }, true)
          .catch((e) => {
            if (ac.signal.aborted) return; // cancelled: the cancel already ended the ticket
            addItem(id, { kind: "error", text: `Checks could not run: ${e instanceof Error ? e.message : e}`, meta: {} });
            setStatus(id, "checks_failed");
          })
          .finally(() => retries.delete(id));
        return core.view(core.store.getTicket(id)!);
      },
    }],
    statuses: {
      checking: status("Running", "Running checks", "active", { cancellable: true, afterRestart: "interrupted", background: true, activity: "checks" }),
      checks_failed: status("Needs you", "Checks failed", "danger", { cancellable: true, resting: true, followUp: true, recorded: true, stopped: true }),
    },
    summary: (t) => {
      if (t.status === "checking") return { phase: "Running checks" };
      if (t.status !== "checks_failed") return undefined;
      // The run of failures at the end: a passed check ends it.
      const failed: string[] = [];
      for (const i of core.store.listItems(t.id).filter((i) => i.kind === "check").reverse()) {
        if (i.meta.passed !== false) break;
        failed.push(i.text);
      }
      const n = failed.length;
      const same = n >= 2 && failed[0] === failed[1];
      return { line: n > 1 ? `checks failed ${n} times${same ? " on the same error" : ""}` : "checks failed", action: "See what failed" };
    },
    afterBuild: (ctx) => verify(ctx),
    // Bash in the sandbox the checks use, for phases that have it (the build and its fixes; plan and review don't).
    session: ({ ticket, job, phase }) => box && phase.tools.includes("Bash") ? ((git, own) => ({
      ...(box.checkHome && own && { env: buildToolEnv(box.checkHome, box.env, own) }),
      sandbox: agentSandbox({
        ...box,
        allowedDomains: box.allowedDomains, // read now, for this run
        // Gradle's caches and wrapper (see buildToolEnv), and what a commit on the ticket's branch writes.
        // The ticket's own home only: another ticket's checks read theirs (ticketHome).
        writable: [...(box.checkHome && own ? [own, ...gradleShared(box.checkHome).writable] : []), ...git.writable],
        cwd: ticket.worktree,
        readable: [path.join(fs.realpathSync(ticket.repo), ".git")], // a worktree's git data lives in the repo's: git status works
        readOnly: [
          // The worktree's `.git` file says where its git data is, and the lab runs git there unsandboxed (the audit
          // commit, ship): pointed at a config of the agent's making, that would run anything (core.fsmonitor).
          path.join(ticket.worktree, ".git"),
          ...git.readOnly,
          ...(box.checkHome ? gradleShared(box.checkHome).readOnly : []),
          // A fix can't weaken a test from Bash either: the tests are read-only (leaving the sandbox asks you).
          ...(job.fix ? testFiles(ticket.worktree, testPatterns()) : []),
          // The tests the test step committed stay as they are in every run after it.
          ...(core.feature("testsfirst")?.protectedFiles(ticket.id) ?? []).map((f) => path.join(ticket.worktree, f)),
        ],
        unsandboxed: true,
      }),
    }))(commitPaths(ticket.worktree, ticket.branch), box.checkHome && madeHome(ticketHome(box.checkHome, ticket.worktree))) : undefined,
    // A fix can't make a check pass by weakening it: changing a test asks you.
    decide: ({ tool, input, ticket, job }) =>
      job.fix && changesTest(tool, input, ticket.worktree, testPatterns()) ? { ask: "A fix run wants to change a test", how: "asked you (test change)" } : undefined,
    artifacts: (t, items) => ({ "verification.md": renderVerification(t, items, core.feature("testsfirst")?.record(items) ?? null) }),
  };
};

/**
 * The worktree's files as one git tree id: everything but ignored files, staged into a throwaway index (the real
 * one is the agent's). Same id, same files. Undefined when git can't say (not a repo).
 */
/** The ticket's home with its temp folder (java.io.tmpdir): the agent may run Gradle before any check made it. */
const madeHome = (home: string) => {
  try {
    fs.mkdirSync(path.join(home, "tmp"), { recursive: true });
  } catch {} // no check-home (no sandbox here): the runner makes it when it starts
  return home;
};

export async function treeOf(worktree: string): Promise<string | undefined> {
  const index = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "lab-tree-")), "index");
  try {
    const git = async (...args: string[]) => (await gitAsync(worktree, args, { env: { ...process.env, GIT_INDEX_FILE: index } })).trim();
    const real = path.resolve(worktree, (await gitAsync(worktree, ["rev-parse", "--git-path", "index"])).trim());
    if (fs.existsSync(real)) {
      fs.copyFileSync(real, index); // a head start: git rehashes only what changed
      // Keep the real index's time (rounded down to the second, never later): git rehashes an entry whose cached time is at
      // or after the index's (same size, same second: "racily clean"). A fresh copy would look newer than every edit and hide
      // them; the copy is never newer than the real index, so at worst git rehashes more.
      // Tested by "treeOf: a same-size edit in the index's own second counts (racily clean)".
      const { atimeMs, mtimeMs } = fs.statSync(real);
      fs.utimesSync(index, Math.floor(atimeMs / 1000), Math.floor(mtimeMs / 1000));
    }
    await git("add", "-A");
    return await git("write-tree");
  } catch {
    return undefined;
  } finally {
    fs.rmSync(path.dirname(index), { recursive: true, force: true });
  }
}

/** The worktree's test files, as absolute paths: tracked, and new ones the build wrote (not yet committed). */
function testFiles(worktree: string, patterns: RegExp[]): string[] {
  const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: worktree, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).split("\0").filter(Boolean);
  return files.filter((f) => patterns.some((re) => re.test(f))).map((f) => path.join(worktree, f));
}

/** verification.md: every check run and its result. */
export function renderVerification(t: Ticket, items: Item[], testsFirst: string | null = null): string | null {
  const checks = items.filter((i) => i.kind === "check");
  const approved = items.findLast((i) => i.kind === "plan" && i.meta.state === "approved");
  const ci = parseCiOnly(approved?.meta.ciOnly);
  if (!checks.length && !ci.steps.length && !testsFirst) return null;
  const section = ["## CI only", "", "Steps CI runs that the lab's checks can't:", "", ...ciStepLines(ci.steps)];
  if (!checks.length) return [`# Verification: ${t.title}`, "", "No check ran for this ticket.", "", ...(testsFirst ? [testsFirst.trimEnd(), ""] : []), ...(ci.steps.length ? section : [])].join("\n") + "\n";
  const out = [`# Verification: ${t.title}`, "", "| # | Time | Check | Round | Result | Exit | Duration |", "|---|---|---|---|---|---|---|"];
  checks.forEach((c, i) => {
    const m = c.meta;
    const result = m.passed ? "passed" : m.timedOut ? "timed out" : "failed";
    out.push(`| ${i + 1} | ${when(c.ts)} | ${m.scope ?? "full check"} | ${m.fixRound ? `after fix ${m.fixRound}` : "build"} | ${result} | ${m.exitCode ?? "-"} | ${(Number(m.durationMs) / 1000).toFixed(1)}s |`);
  });
  if (testsFirst) out.push("", testsFirst.trimEnd());
  checks.forEach((c, i) => {
    out.push("", `## Run ${i + 1}`, "", `Command: \`${c.meta.command}\``, "", "End of the output:", "", fenced(c.text || "(no output)"));
  });
  if (ci.steps.length) out.push("", ...section);
  return out.join("\n") + "\n";
}

/** The explanation when the sandbox blocked hosts: no fix run can help. */
export function blockedHostsNote(hosts: string[]): string {
  const which = hosts.length ? `${hosts.join(", ")}, which ${hosts.length === 1 ? "isn't" : "aren't"}` : "a host that isn't";
  return `The check failed because the sandbox blocked ${which} in VERIFY_ALLOWED_DOMAINS. This is the lab's setup, not the code, so no fix run started. Add the host${hosts.length === 1 ? "" : "s"} to VERIFY_ALLOWED_DOMAINS on the Settings screen, then retry the checks.`;
}

/** The explanation when the check command couldn't start. */
export function cantStartNote(start: string): string {
  return `The check command couldn't start, so no test ran and no fix run started: "${start}". This is usually the check command or the machine, not the code. Fix that and retry the checks, or reply to send it to the agent if the change caused it.`;
}

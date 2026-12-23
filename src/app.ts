import { PRODUCT_NAME, PRODUCT_SLUG } from "./core/product.ts";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { EventEmitter } from "node:events";
import { budgetSettings } from "./core/budget.ts";
import { router, send, sendError } from "./core/http.ts";
import { createLab, type QueryFn } from "./core/runner.ts";
import { openStore, type Ticket } from "./core/store.ts";
import { eventStream } from "./core/web/events.ts";
import { requests } from "./core/web/requests.ts";
import { envSettings, settings } from "./core/web/settings.ts";
import { overridesFile, readOverrides, SETTINGS } from "./core/overrides.ts";
import { createConfig, parseFlags } from "./core/config.ts";
import { userRegExp } from "./core/pattern.ts";
import { modelSettings } from "./core/models.ts";
import { staticFiles } from "./core/web/static.ts";
import { ARTIFACTS_ROOT } from "./features/artifacts/artifacts.ts";
import { artifacts } from "./features/artifacts/index.ts";
import { checks, treeOf } from "./features/checks/index.ts";
import { createCheckRunner, ENV_KEEP, runInSandbox, startSandbox, toolchainDirs, type RunCheck } from "./features/checks/sandbox.ts";
import { TEST_PATTERNS } from "./features/checks/tests.ts";
import { debug } from "./features/debug/index.ts";
import { context } from "./features/context/index.ts";
import { gates } from "./features/gates/index.ts";
import { autoStartSettings } from "./features/issues/auto.ts";
import { issues } from "./features/issues/index.ts";
import { report } from "./features/report/index.ts";
import { claudeCode } from "./features/sessions/index.ts";
import { readInstructions } from "./features/retro/instructions.ts";
import { retro } from "./features/retro/index.ts";
import { review } from "./features/review/index.ts";
import { createCaptureRunner } from "./features/visual/capture.ts";
import { visual } from "./features/visual/index.ts";
import { security } from "./features/security/index.ts";
import { parsePatterns } from "./features/security/patterns.ts";
import { tasks } from "./features/tasks/index.ts";
import { shipping } from "./features/ship/index.ts";
import { ticketForms } from "./features/tickets/feature.ts";
import { openTicket, startTicket, tickets } from "./features/tickets/index.ts";
import { repoPicker } from "./features/tickets/repo-routes.ts";
import { baseRef, listRepos, repoRoots, resolveRepo, ticketBaseRef, type RepoSettings } from "./features/tickets/repos.ts";
import { hasApiToken, isAllowedRequest, loadOrCreateTokenHash, openInBrowser, tokenLink } from "./core/web/guard.ts";
import { type Gh, labGit } from "./core/git.ts";
import { assertGitRepo, baseCommit, changedFiles, mergeBaseInto, reviewDiff } from "./core/worktree.ts";
import { isInside } from "./core/permissions.ts";
import { parseRiskyPaths } from "./features/ship/risky.ts";
import { MERGE_METHODS, type MergeMethod } from "./features/ship/ship.ts";

/**
 * The server must not run from a ticket's worktree: it would serve that ticket's code (old, or half-built), and
 * the ticket's merge would delete the folder it runs from. Ticket #26 did both for four hours.
 */
export function assertNotInWorktree(codeDir: string, worktreeRoot: string): void {
  if (isInside(fs.realpathSync(codeDir), fs.realpathSync(worktreeRoot)))
    throw new Error(`${PRODUCT_NAME} is running from a ticket's worktree (${codeDir}). Start it from your own checkout of the project.`);
}

export const DEFAULT_PORT = 3457;

/** Where the data lives when DATA_DIR is not set. */
export function defaultDataDir(home: string = os.homedir()): string {
  return path.join(home, `.${PRODUCT_SLUG}`);
}

export interface AppDeps {
  env: NodeJS.ProcessEnv;
  /** The agent: the SDK's query, or a fake (the end-to-end tests). */
  query: QueryFn;
  gh: Gh;
  /** The checks' runner; none: the sandbox (fails closed). */
  runCheck?: RunCheck;
  /** The arguments after `npm start --` (src/server.ts passes process.argv.slice(2)): `--name=value` settings. */
  flags?: string[];
}

/** TARGET_REPO as a real git repo's path; null when not set. Throws a message naming it. */
export function targetRepoOf(env: NodeJS.ProcessEnv): string | null {
  if (!env.TARGET_REPO) return null;
  try {
    const dir = fs.realpathSync(env.TARGET_REPO);
    assertGitRepo(dir);
    return dir;
  } catch (e) {
    throw new Error(`TARGET_REPO: ${(e as NodeJS.ErrnoException).code === "ENOENT" ? `there is no folder ${env.TARGET_REPO}` : (e as Error).message}`);
  }
}

/** TEST_PATTERNS as regular expressions; unset: the built-in list. */
function testPatternsOf(env: NodeJS.ProcessEnv): RegExp[] {
  return env.TEST_PATTERNS ? env.TEST_PATTERNS.split(",").map((p) => userRegExp(p.trim(), "TEST_PATTERNS")) : TEST_PATTERNS;
}

/** Every setting's value, checked: throws the first problem, naming the setting. Used at start and before a save. */
export function checkSettings(env: NodeJS.ProcessEnv, phases: { name: string; model: { tier: string; effort: string } }[]): void {
  const whole = (name: string, fallback: number, min: number) => {
    const v = env[name];
    const n = Number(v ?? fallback);
    if (!Number.isInteger(n) || n < min) throw new Error(`${name} must be a whole number of ${min} or more, not "${v}"`);
  };
  const minutes = (name: string, fallback: number) => {
    const v = env[name];
    const n = Number(v ?? fallback);
    if (!Number.isFinite(n) || n <= 0) throw new Error(`${name} must be a positive number of minutes, not "${v}"`);
  };
  const maxParallel = Number(env.MAX_PARALLEL ?? 3);
  if (!Number.isInteger(maxParallel) || maxParallel < 1) throw new Error(`MAX_PARALLEL must be a whole number of 1 or more, not "${env.MAX_PARALLEL}"`);
  whole("PORT", DEFAULT_PORT, 0);
  whole("MAX_TURNS", 80, 1);
  whole("MAX_FIX_ROUNDS", 3, 0);
  whole("MAX_PR_RUNS", 3, 0);
  whole("MAX_REVIEW_ROUNDS", 2, 0);
  whole("MAX_SECURITY_ROUNDS", 2, 0);
  minutes("CHECK_TIMEOUT_MIN", 15);
  minutes("PR_POLL_MIN", 3);
  const ciWatchMin = Number(env.MAIN_CI_WATCH_MIN ?? 120);
  if (!Number.isFinite(ciWatchMin) || ciWatchMin <= 0) throw new Error("MAIN_CI_WATCH_MIN must be a positive number of minutes");
  if ((env.RETRO ?? "on") !== "on" && env.RETRO !== "off") throw new Error("RETRO must be on or off");
  if (!MERGE_METHODS.includes((env.MERGE_METHOD ?? "merge") as never)) throw new Error(`MERGE_METHOD must be merge, squash or rebase, not "${env.MERGE_METHOD}"`);
  const maxBudget = Number(env.MAX_BUDGET_USD ?? 1);
  if (!Number.isFinite(maxBudget) || maxBudget <= 0) throw new Error(`MAX_BUDGET_USD must be a positive number of dollars, not "${env.MAX_BUDGET_USD}"`);
  budgetSettings(env);
  parsePatterns(env.SECURITY_PATTERNS);
  parseRiskyPaths(env.RISKY_PATHS);
  testPatternsOf(env);
  autoStartSettings(env); // AUTO_START, ISSUE_POLL_MIN
  targetRepoOf(env);
  modelSettings(env, phases);
}

/**
 * The composition root: settings from the environment, the parts wired together, the features' routes, listen.
 * src/server.ts starts it with the real agent and gh; the end-to-end tests with fakes. Resolves once listening.
 */
export async function startServer({ env: given, query, gh, runCheck, flags: argv }: AppDeps) {
  const dataDir = given.DATA_DIR ?? defaultDataDir();
  // Yours alone: transcripts, tool inputs and every ticket's worktree live here, wherever DATA_DIR puts it.
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  if (process.platform !== "win32") fs.chmodSync(dataDir, 0o700); // a folder made before this, with the default umask
  const file = overridesFile(dataDir);
  // Priority: saved in the app > flags (npm start -- --name=value) > environment > default (DATA_DIR: the environment's only).
  const flags = parseFlags(argv ?? [], (n) => SETTINGS.some((x) => x.name === n) || /^TIER_[A-Z0-9_]+$/.test(n));
  const config = createConfig({ given, flags, file });
  const env = config.env; // one object, updated in place when a setting is saved: read it where used
  /** A bad value that was saved in the app says so: it may be what keeps the server from starting. */
  const checked = (phases: Parameters<typeof checkSettings>[1]) => {
    try {
      checkSettings(env, phases);
    } catch (e) {
      const msg = (e as Error).message;
      const name = Object.keys(readOverrides(file)).find((k) => new RegExp(`\\b${k}\\b`).test(msg));
      throw name ? new Error(`${msg} (${name}'s value was saved on the Settings screen, in ${file})`) : e;
    }
  };
  checked([]);
  const started = { ...env }; // what this run started with: PORT and OPEN_BROWSER only change at a restart
  const PORT = Number(started.PORT ?? DEFAULT_PORT);
  // The port first, before the database: a second start must not mark the running lab's tickets interrupted.
  let handle: http.RequestListener = (_req, res) => send(res, 503, { error: "Starting" });
  const server = http.createServer((req, res) => handle(req, res));
  await new Promise<void>((resolve, reject) => {
    server.once("error", (e: NodeJS.ErrnoException) =>
      reject(e.code === "EADDRINUSE" ? new Error(`${PRODUCT_NAME} is already running on http://localhost:${PORT} (or something else uses that port): stop it first, or set PORT`) : e));
    server.listen(PORT, "127.0.0.1", resolve);
  });

  // TARGET_REPO is optional: it's added to the repos you can pick, and the form starts on it. Read each time: a saved change applies at once.
  const targetRepo = () => targetRepoOf(env);
  const repos: RepoSettings = {
    get roots() { return repoRoots(env.REPO_ROOTS); },
    clones: path.join(dataDir, "repos"),
    get extra() { const t = targetRepo(); return t ? [t] : []; },
  };
  const worktreeRoot = path.join(dataDir, "worktrees");
  fs.mkdirSync(worktreeRoot, { recursive: true });
  assertNotInWorktree(path.dirname(import.meta.dirname), worktreeRoot);
  const tokenFile = path.join(dataDir, "token-hash");
  let { hash: tokenHash, token: newToken } = loadOrCreateTokenHash(tokenFile);
  // A token that doesn't match may be one `npm run link` just made: read the file again before saying no.
  const tokenOk = (headers: http.IncomingHttpHeaders, url: URL) =>
    hasApiToken(headers, url, tokenHash) || hasApiToken(headers, url, (tokenHash = loadOrCreateTokenHash(tokenFile).hash));

  const store = openStore(path.join(dataDir, "lab.db"));
  // A worktree's .git file points into its repo's .git: the repo is the folder above that.
  store.fillRepos((worktree) => {
    try {
      return path.dirname(path.resolve(worktree, execFileSync("git", ["rev-parse", "--git-common-dir"], { cwd: worktree, encoding: "utf8", stdio: "pipe" }).trim()));
    } catch {
      return targetRepo(); // the worktree is gone: before this step every ticket was TARGET_REPO's
    }
  });
  const events = new EventEmitter();
  // Hosts a check, and the agent's sandboxed Bash, may reach: none unless you list them.
  const allowedDomains = () => (env.VERIFY_ALLOWED_DOMAINS ?? "").split(",").map((d) => d.trim()).filter(Boolean);
  /** A ticket's change since it started, without the audit trail: what the reviewer reads, ships and the diff view shows. */
  // The branch it started from is ship's column, read through the lab (set below, before any ticket runs).
  const baseOf = (t: Ticket) => ticketBaseRef(t.repo, repos, (lab.view(t).baseBranch as string | null | undefined) ?? null);
  const changeOf = async (t: Ticket) => reviewDiff(t.repo, t.worktree, await baseOf(t), undefined, [ARTIFACTS_ROOT]);

  // The retro opens its proposal tickets through the lab it is part of: set once the lab exists.
  let open: (x: Parameters<typeof openTicket>[1]) => Promise<Ticket> = async () => { throw new Error("The lab is not ready"); };
  // The features, in order: hooks and the after-build steps run in this order (checks before review; the audit
  // commit before ship), and the first permission rule that answers wins.
  let begin: (body: Record<string, unknown>) => Promise<Ticket> = async () => { throw new Error("The lab is not ready"); };
  const lab = createLab({
    store,
    gh,
    events,
    query,
    // Getters: read for each run, so a saved change applies to the next one.
    get maxTurns() { return Number(env.MAX_TURNS ?? 80); },
    get maxBudgetUsd() { return budgetSettings(env).maxBudgetUsd; },
    get maxBuildBudgetUsd() { return budgetSettings(env).maxBuildBudgetUsd; },
    get maxTicketUsd() { return budgetSettings(env).maxTicketUsd; },
    get maxParallel() { return Number(env.MAX_PARALLEL ?? 3); },
    env, // TIER_<PHASE>, MODEL_STRONG/BALANCED/FAST; a typo stops the server here
    features: [
      // The repo's CLAUDE.md and skills, read at the commit the ticket started from.
      context({ baseOf: async (t) => baseCommit(t.repo, t.worktree, await baseOf(t)), dir: path.join(dataDir, "context") }),
      gates({ start: (b) => begin(b) }),
      checks({
        get allowedDomains() { return allowedDomains(); },
        // Fails closed: no sandbox for this OS (or its dependencies missing) and the server doesn't start.
        runCheck: runCheck ?? await createCheckRunner({
          dataDir,
          get allowedDomains() { return allowedDomains(); },
          get timeoutMs() { return Number(env.CHECK_TIMEOUT_MIN ?? 15) * 60_000; },
        }),
        get maxFixRounds() { return Number(env.MAX_FIX_ROUNDS ?? 3); },
        lastRoundModel: "plan", // the last fix round runs on the model that wrote the plan
        mergeBase: async (t) => mergeBaseInto(t.repo, t.worktree, await baseOf(t)),
        get testPatterns() { return testPatternsOf(env); },
        // checkHome: the checks' build-tool caches (createCheckRunner makes it), so Gradle runs in the agent's sandbox too.
        agentSandbox: { get allowedDomains() { return allowedDomains(); }, env, home: os.homedir(), checkHome: path.join(fs.realpathSync.native(dataDir), "check-home") },
      }),
      // The UI before and after the change, for the reviewer and the PR: after the checks, before the review.
      visual({
        runCapture: createCaptureRunner({ dataDir, get allowedDomains() { return allowedDomains(); }, get timeoutMs() { return Number(env.CHECK_TIMEOUT_MIN ?? 15) * 60_000; } }, {
          // The checks' sandbox, handed over here: a feature never imports another.
          envKeep: ENV_KEEP,
          toolchainDirs,
          run: async (p, domains, command, cenv, timeoutMs, signal) => {
            await startSandbox(domains);
            return runInSandbox(p, domains, command, cenv, timeoutMs, signal);
          },
        }),
        treeOf,
        baseOf: async (t) => baseCommit(t.repo, t.worktree, await baseOf(t)),
        changedFiles: async (t) => changedFiles(t.repo, t.worktree, await baseOf(t), [ARTIFACTS_ROOT]),
        dataDir,
      }),
      review({ get maxRounds() { return Number(env.MAX_REVIEW_ROUNDS ?? 2); }, diff: changeOf, head: (t) => labGit(t.worktree)("rev-parse", "HEAD").trim(), diffSince: (t, commit) => reviewDiff(t.repo, t.worktree, commit, undefined, [ARTIFACTS_ROOT]) }),
      security({ get maxRounds() { return Number(env.MAX_SECURITY_ROUNDS ?? 2); }, diff: changeOf, get patterns() { return parsePatterns(env.SECURITY_PATTERNS); } }),
      artifacts(),
      shipping({ gh, diff: changeOf, get pollMin() { return Number(env.PR_POLL_MIN ?? 3); }, get maxPrRuns() { return Number(env.MAX_PR_RUNS ?? 3); }, get ciWatchMin() { return Number(env.MAIN_CI_WATCH_MIN ?? 120); }, get riskyPaths() { return parseRiskyPaths(env.RISKY_PATHS); }, get mergeMethod() { return (env.MERGE_METHOD ?? "merge") as MergeMethod; }, open: (x) => open(x) }),
      // After a merge: propose changes to the repo's own instructions from the ticket's record (you approve them).
      retro({ get enabled() { return (env.RETRO ?? "on") === "on"; }, query, open: (x) => open(x), readInstructions, baseRef: (repo) => baseRef(repo, repos) }),
      // The intent forms, for other features (issues fills one in from an issue form).
      ticketForms(repos),
      // Tickets from GitHub issues you pick; only for the repos the lab offers.
      issues({ gh, query, autoStart: { get enabled() { return autoStartSettings(env).enabled; }, get pollMin() { return autoStartSettings(env).pollMin; }, get maxParallel() { return Number(env.MAX_PARALLEL ?? 3); }, offered: () => listRepos(repos).map((r) => r.path), start: (b) => begin(b) }, allowed: (repo) => { try { return !!resolveRepo(repo, repos); } catch { return false; } } }),
      debug(),
      report(),
      // The Claude Code sessions running on this machine, read-only (CLAUDE_CONFIG_DIR, as Claude Code reads it).
      claudeCode({ dir: env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), ".claude") }),
    ],
  });
  // TIER_<PHASE> needs the phases, which exist once the lab does: a flag for a phase that isn't there, and every tier, are checked now.
  const phaseDefs = lab.phases;
  for (const k of Object.keys(flags)) {
    if (k.startsWith("TIER_") && !phaseDefs.some((p) => `TIER_${p.name.toUpperCase()}` === k)) throw new Error(`Unknown flag --${k.toLowerCase().replace(/_/g, "-")}: there is no setting ${k}`);
  }
  checked(phaseDefs);
  open = async (x) => (await openTicket({ lab, repos, worktreeRoot }, x)).ticket;
  begin = (b) => startTicket({ lab, repos, worktreeRoot }, b);
  const interrupted = store.markInterrupted(lab.statuses);
  lab.restarted(interrupted);

  // The routes: the core's, the lab's front door (tickets, repos), then the features'. The first match wins.
  const groups = [staticFiles(), eventStream(events), settings(() => lab.core.models, lab.statuses, lab.core.store, lab.weekly), envSettings({ config, started, validate: (cand) => checkSettings(cand, phaseDefs), phases: phaseDefs.map((p) => p.name), onChange: () => lab.settingsChanged() }), repoPicker(repos, targetRepo), tickets({ lab, repos, worktreeRoot }), requests(lab)];
  const route = router([...groups.flatMap((g) => g.routes), ...lab.routes()]);

  handle = async (req, res) => {
    if (!isAllowedRequest(req.headers, PORT)) return send(res, 403, { error: "Forbidden" });
    const url = new URL(req.url ?? "/", "http://localhost");
    if (url.pathname.startsWith("/api/") && !tokenOk(req.headers, url)) {
      return send(res, 401, { error: "This browser has no key for the lab: run npm run link in the lab's folder" });
    }
    try {
      await route(req, res);
    } catch (err) {
      sendError(res, err);
    }
  };

  lab.start();
  if (newToken) {
    const link = tokenLink(PORT, newToken); // printed once: only its hash is on disk
    console.log(`${PRODUCT_NAME}: open this link once, your browser keeps the token:`);
    console.log(`  ${link}`);
    if (started.OPEN_BROWSER === "1") openInBrowser(link, (err) => err && console.error(`Could not open the browser: ${err.message}`));
  } else {
    console.log(`${PRODUCT_NAME} on http://localhost:${PORT} (a new browser, or one that lost its key: npm run link)`);
  }
  console.log(`Repos: ${listRepos(repos).length} to choose from (in ${repos.roots.join(", ") || "no REPO_ROOTS folder"}, and GitHub clones)`);
  console.log(`Data: ${dataDir}${interrupted.length ? ` (${interrupted.length} unfinished ticket(s) marked interrupted)` : ""}`);
  return { server, lab, config, allowedDomains, port: (server.address() as { port: number }).port, token: newToken };
}


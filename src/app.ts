import { PRODUCT_NAME, PRODUCT_SLUG } from "./core/product.ts";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { EventEmitter } from "node:events";
import { budgetSettings } from "./core/budget.ts";
import { router, send, sendError } from "./core/http.ts";
import { type Agent, agentFor } from "./core/agent.ts";
import { codex, CODEX_SETTINGS } from "./agents/codex/index.ts";
import { createLab } from "./core/runner.ts";
import { openStore, type Ticket } from "./core/store.ts";
import { eventStream } from "./core/web/events.ts";
import { requests } from "./core/web/requests.ts";
import { envSettings, settings } from "./core/web/settings.ts";
import { overridesFile, readOverrides } from "./core/overrides.ts";
import { CORE_SETTINGS, MODEL_SETTINGS, settingsFrom } from "./core/settings.ts";
import { createConfig, parseFlags } from "./core/config.ts";
import { modelSettings } from "./core/models.ts";
import type { PhaseDef } from "./core/feature.ts";
import { staticFiles } from "./core/web/static.ts";
import { ARTIFACTS_ROOT } from "./features/artifacts/artifacts.ts";
import { artifacts } from "./features/artifacts/index.ts";
import { CHECK_SETTINGS, checks, treeOf } from "./features/checks/index.ts";
import { createCheckRunner, type RunCheck } from "./features/checks/sandbox.ts";
import { ENV_KEEP, runInSandbox, toolchainDirs } from "./core/sandbox.ts";
import { testPatternsOf } from "./features/checks/tests.ts";
import { debug } from "./features/debug/index.ts";
import { context } from "./features/context/index.ts";
import { gates } from "./features/gates/index.ts";
import { LOOP_SETTINGS, loopLimit, loops } from "./features/loops/index.ts";
import { autoStartSettings, ISSUE_SETTINGS } from "./features/issues/auto.ts";
import { issues } from "./features/issues/index.ts";
import { report } from "./features/report/index.ts";
import { claudeCode } from "./features/sessions/index.ts";
import { readInstructions } from "./features/retro/instructions.ts";
import { RETRO_SETTINGS, retro } from "./features/retro/index.ts";
import { MEMORY_SETTINGS, memory } from "./features/memory/index.ts";
import { review, REVIEW_SETTINGS } from "./features/review/index.ts";
import { createCaptureRunner } from "./features/visual/capture.ts";
import { visual } from "./features/visual/index.ts";
import { security, SECURITY_SETTINGS } from "./features/security/index.ts";
import { parsePatterns } from "./features/security/patterns.ts";
import { testsFirst } from "./features/testsfirst/index.ts";
import { tasks } from "./features/tasks/index.ts";
import { shipping } from "./features/ship/index.ts";
import { ticketForms } from "./features/tickets/feature.ts";
import { openTicket, startTicket, tickets } from "./features/tickets/index.ts";
import { repoPicker } from "./features/tickets/repo-routes.ts";
import { baseRef, listRepos, REPO_SETTINGS, repoRoots, resolveRepo, targetRepoOf, ticketBaseRef, type RepoSettings } from "./features/tickets/repos.ts";
import { hasApiToken, isAllowedRequest, loadOrCreateTokenHash, openInBrowser, tokenLink } from "./core/web/guard.ts";
import { type Gh, labGit } from "./core/git.ts";
import { baseCommit, changedFiles, mergeBaseInto, reviewDiff, updateFromBase } from "./core/worktree.ts";
import { isInside } from "./core/permissions.ts";
import { parseRiskyPaths } from "./features/ship/risky.ts";
import { type MergeMethod, SHIP_SETTINGS } from "./features/ship/ship.ts";

/**
 * The server must not run from a ticket's worktree: it would serve that ticket's code (old, or half-built), and
 * the ticket's merge would delete the folder it runs from. Ticket #26 did both for four hours.
 */
export function assertNotInWorktree(codeDir: string, worktreeRoot: string): void {
  if (isInside(fs.realpathSync(codeDir), fs.realpathSync(worktreeRoot)))
    throw new Error(`${PRODUCT_NAME} is running from a ticket's worktree (${codeDir}). Start it from your own checkout of the project.`);
}

export const DEFAULT_PORT = Number(CORE_SETTINGS.PORT.default);

/** Where the data lives when DATA_DIR is not set. */
export function defaultDataDir(home: string = os.homedir()): string {
  return path.join(home, `.${PRODUCT_SLUG}`);
}

export interface AppDeps {
  env: NodeJS.ProcessEnv;
  /** What does the work unless a phase's AGENT_<PHASE> says otherwise: Claude, or a fake (the end-to-end tests). */
  agent: Agent;
  gh: Gh;
  /** The checks' runner; none: the sandbox (fails closed). */
  runCheck?: RunCheck;
  /** The arguments after `npm start --` (src/server.ts passes process.argv.slice(2)): `--name=value` settings. */
  flags?: string[];
}

/**
 * Every setting the server has, declared by the core and the features that read them (the Settings screen lists
 * them in this order; the page groups them). DATA_DIR is not here: it says where saved settings are.
 */
export const SETTINGS = settingsFrom(REPO_SETTINGS, CORE_SETTINGS, LOOP_SETTINGS, CHECK_SETTINGS, REVIEW_SETTINGS, SECURITY_SETTINGS, SHIP_SETTINGS, ISSUE_SETTINGS, RETRO_SETTINGS, MEMORY_SETTINGS, MODEL_SETTINGS, CODEX_SETTINGS);

/** Every setting's value, checked: throws the first problem, naming the setting. Used at start and before a save. */
export function checkSettings(env: NodeJS.ProcessEnv, phases: PhaseDef[], agents: Agent[]): void {
  SETTINGS.check(env);
  modelSettings(env, phases); // MODEL_*, and each phase's TIER_<PHASE>
  for (const p of phases) agentFor(agents, env, p); // AGENT_<PHASE>: one that can't be held to the phase is refused here
}

/**
 * The composition root: settings from the environment, the parts wired together, the features' routes, listen.
 * src/server.ts starts it with the real agent and gh; the end-to-end tests with fakes. Resolves once listening.
 */
export async function startServer({ env: given, agent, gh, runCheck, flags: argv }: AppDeps) {
  const dataDir = given.DATA_DIR ?? defaultDataDir();
  // Yours alone: transcripts, tool inputs and every ticket's worktree live here, wherever DATA_DIR puts it.
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  if (process.platform !== "win32") fs.chmodSync(dataDir, 0o700); // a folder made before this, with the default umask
  const file = overridesFile(dataDir);
  // Priority: saved in the app > flags (npm start -- --name=value) > environment > default (DATA_DIR: the environment's only).
  const flags = parseFlags(argv ?? [], (n) => SETTINGS.has(n) || /^(TIER|AGENT)_[A-Z0-9_]+$/.test(n));
  const config = createConfig({ given, flags, file });
  const env = config.env; // one object, updated in place when a setting is saved: read it where used
  const agents = [agent, codex({ env, home: path.join(dataDir, "codex") })];
  /** A setting's value now, else its declared default. */
  const setting = (name: string) => SETTINGS.value(env, name);
  /** A bad value that was saved in the app says so: it may be what keeps the server from starting. */
  const checked = (phases: PhaseDef[]) => {
    try {
      checkSettings(env, phases, agents);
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
  const targetRepo = () => targetRepoOf(env.TARGET_REPO);
  const repos: RepoSettings = {
    get roots() { return repoRoots(env.REPO_ROOTS); },
    clones: path.join(dataDir, "repos"),
    get extra() { const t = targetRepo(); return t ? [t] : []; },
  };
  const worktreeRoot = path.join(dataDir, "worktrees");
  fs.mkdirSync(worktreeRoot, { recursive: true });
  assertNotInWorktree(path.dirname(import.meta.dirname), worktreeRoot);
  const tokenFile = path.join(dataDir, "token-hash");
  let { hashes: tokenHashes, token: newToken } = loadOrCreateTokenHash(tokenFile);
  // A token that doesn't match may be one `npm run link` just made: read the file again before saying no.
  const tokenOk = (headers: http.IncomingHttpHeaders, url: URL) =>
    hasApiToken(headers, url, tokenHashes) || hasApiToken(headers, url, (tokenHashes = loadOrCreateTokenHash(tokenFile).hashes));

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

  // The checks' sandbox, shared with tests first. Fails closed: no sandbox for this OS (or its dependencies missing) and the server doesn't start.
  const checkRunner = runCheck ?? await createCheckRunner({
    dataDir,
    get allowedDomains() { return allowedDomains(); },
    get timeoutMs() { return Number(setting("CHECK_TIMEOUT_MIN")) * 60_000; },
  });

  // The retro opens its proposal tickets through the lab it is part of: set once the lab exists.
  let open: (x: Parameters<typeof openTicket>[1]) => Promise<Ticket> = async () => { throw new Error("The lab is not ready"); };
  // The features, in order: hooks and the after-build steps run in this order (checks before review; the audit
  // commit before ship), and the first permission rule that answers wins.
  let begin: (body: Record<string, unknown>) => Promise<Ticket> = async () => { throw new Error("The lab is not ready"); };
  const lab = createLab({
    store,
    gh,
    events,
    agent,
    others: agents.slice(1),
    // Getters: read for each run, so a saved change applies to the next one.
    get maxTurns() { return Number(setting("MAX_TURNS")); },
    get maxBudgetUsd() { return budgetSettings(env).maxBudgetUsd; },
    get maxBuildBudgetUsd() { return budgetSettings(env).maxBuildBudgetUsd; },
    get maxTicketUsd() { return budgetSettings(env).maxTicketUsd; },
    get maxParallel() { return Number(setting("MAX_PARALLEL")); },
    env, // TIER_<PHASE>, AGENT_<PHASE>, MODEL_STRONG/BALANCED/FAST; a typo stops the server here
    features: [
      // The repo's CLAUDE.md and skills, read at the commit the ticket started from.
      context({ baseOf: async (t) => baseCommit(t.repo, t.worktree, await baseOf(t)), dir: path.join(dataDir, "context") }),
      gates({ start: (b) => begin(b), updateBranch: async (t) => updateFromBase(t.repo, t.worktree, await baseOf(t)) }),
      checks({
        get allowedDomains() { return allowedDomains(); },
        runCheck: checkRunner,
        get maxFixRounds() { return Number(setting("MAX_FIX_ROUNDS")); },
        lastRoundModel: "plan", // the last fix round runs on the model that wrote the plan
        mergeBase: async (t) => mergeBaseInto(t.repo, t.worktree, await baseOf(t)),
        get testPatterns() { return testPatternsOf(env.TEST_PATTERNS); },
        // checkHome: the checks' build-tool caches (createCheckRunner makes it), so Gradle runs in the agent's sandbox too.
        agentSandbox: { get allowedDomains() { return allowedDomains(); }, env, home: os.homedir(), checkHome: path.join(fs.realpathSync.native(dataDir), "check-home") },
      }),
      // After the plan is approved: a test step writes the tests the plan names, and the checks' sandbox proves they fail first.
      testsFirst({ runCheck: checkRunner, get testPatterns() { return testPatternsOf(env.TEST_PATTERNS); } }),
      // A plan of three or more items is built one item at a time: each item's check, then its commit; after the checks, before visual and the review.
      tasks(),
      // The UI before and after the change, for the reviewer and the PR: after the checks, before the review.
      visual({
        runCapture: createCaptureRunner({ dataDir, get allowedDomains() { return allowedDomains(); }, get timeoutMs() { return Number(setting("CHECK_TIMEOUT_MIN")) * 60_000; } }, {
          // The core sandbox runtime the checks and the agent's Bash share (runInSandbox starts it).
          envKeep: ENV_KEEP,
          toolchainDirs,
          run: runInSandbox,
        }),
        treeOf,
        baseOf: async (t) => baseCommit(t.repo, t.worktree, await baseOf(t)),
        changedFiles: async (t) => changedFiles(t.repo, t.worktree, await baseOf(t), [ARTIFACTS_ROOT]),
        dataDir,
      }),
      review({ get maxRounds() { return Number(setting("MAX_REVIEW_ROUNDS")); }, diff: changeOf, head: (t) => labGit(t.worktree)("rev-parse", "HEAD").trim(), diffSince: (t, commit) => reviewDiff(t.repo, t.worktree, commit, undefined, [ARTIFACTS_ROOT]) }),
      security({ get maxRounds() { return Number(setting("MAX_SECURITY_ROUNDS")); }, diff: changeOf, get patterns() { return parsePatterns(env.SECURITY_PATTERNS); } }),
      artifacts(),
      shipping({ gh, diff: changeOf, get pollMin() { return Number(setting("PR_POLL_MIN")); }, get maxPrRuns() { return Number(setting("MAX_PR_RUNS")); }, get ciWatchMin() { return Number(setting("MAIN_CI_WATCH_MIN")); }, get riskyPaths() { return parseRiskyPaths(env.RISKY_PATHS); }, get mergeMethod() { return setting("MERGE_METHOD") as MergeMethod; }, open: (x) => open(x) }),
      // After a merge: propose changes to the repo's own instructions from the ticket's record (you approve them).
      retro({ get enabled() { return setting("RETRO") === "on"; }, open: (x) => open(x), readInstructions, baseRef: (repo) => baseRef(repo, repos) }),
      // What merged tickets learned (findings, friction), shown to later spec, plan and build sessions on the same files.
      memory({ get enabled() { return setting("MEMORY") === "on"; }, changedFiles: async (t) => changedFiles(t.repo, t.worktree, await baseOf(t), [ARTIFACTS_ROOT]) }),
      // The intent forms, for other features (issues fills one in from an issue form).
      ticketForms(repos),
      // Tickets from GitHub issues you pick; only for the repos the lab offers.
      issues({ gh, autoStart: { get enabled() { return autoStartSettings(env).enabled; }, get pollMin() { return autoStartSettings(env).pollMin; }, get maxParallel() { return Number(setting("MAX_PARALLEL")); }, offered: () => listRepos(repos).map((r) => r.path), start: (b) => begin(b) }, allowed: (repo) => { try { return !!resolveRepo(repo, repos); } catch { return false; } } }),
      // Stops a run that goes in circles (LOOP_LIMIT, read at each run's start).
      loops({ get limit() { return loopLimit(setting("LOOP_LIMIT")); } }),
      debug(),
      report(),
      // The Claude Code sessions running on this machine, read-only (CLAUDE_CONFIG_DIR, as Claude Code reads it).
      claudeCode({ dir: env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), ".claude") }),
    ],
  });
  // TIER_<PHASE> needs the phases, which exist once the lab does: a flag for a phase that isn't there, and every tier, are checked now.
  const phaseDefs = lab.phases;
  for (const k of Object.keys(flags)) {
    if (/^(TIER|AGENT)_/.test(k) && !phaseDefs.some((p) => k.endsWith(`_${p.name.toUpperCase()}`) && /^[A-Z]+_[A-Z0-9]+$/.test(k))) throw new Error(`Unknown flag --${k.toLowerCase().replace(/_/g, "-")}: there is no setting ${k}`);
  }
  checked(phaseDefs);
  open = async (x) => (await openTicket({ lab, repos, worktreeRoot }, x)).ticket;
  begin = (b) => startTicket({ lab, repos, worktreeRoot }, b);
  const interrupted = store.markInterrupted(lab.statuses);
  lab.restarted(interrupted);

  // The routes: the core's, the lab's front door (tickets, repos), then the features'. The first match wins.
  const groups = [staticFiles(), eventStream(events), settings(() => lab.core.models, lab.statuses, lab.core.store, lab.weekly, phaseDefs), envSettings({ config, settings: SETTINGS, started, validate: (cand) => checkSettings(cand, phaseDefs, agents), phases: phaseDefs, agents, onChange: () => lab.settingsChanged() }), repoPicker(repos, targetRepo), tickets({ lab, repos, worktreeRoot }), requests(lab)];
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


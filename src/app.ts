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
import { overridesFile, readOverrides } from "./core/overrides.ts";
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
import type { Gh } from "./core/git.ts";
import { assertGitRepo, baseCommit, changedFiles, reviewDiff } from "./core/worktree.ts";
import { isInside } from "./core/permissions.ts";
import { parseRiskyPaths } from "./features/ship/risky.ts";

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
}

/**
 * The composition root: settings from the environment, the parts wired together, the features' routes, listen.
 * src/server.ts starts it with the real agent and gh; the end-to-end tests with fakes. Resolves once listening.
 */
export async function startServer({ env: given, query, gh, runCheck }: AppDeps) {
  const dataDir = given.DATA_DIR ?? defaultDataDir();
  // Settings saved in the app override the environment's (DATA_DIR excepted: it says where they are).
  const saved = readOverrides(overridesFile(dataDir));
  const env: NodeJS.ProcessEnv = { ...given, ...saved, DATA_DIR: given.DATA_DIR };
  const PORT = Number(env.PORT ?? DEFAULT_PORT);
  // The port first, before the database: a second start must not mark the running lab's tickets interrupted.
  let handle: http.RequestListener = (_req, res) => send(res, 503, { error: "Starting" });
  const server = http.createServer((req, res) => handle(req, res));
  await new Promise<void>((resolve, reject) => {
    server.once("error", (e: NodeJS.ErrnoException) =>
      reject(e.code === "EADDRINUSE" ? new Error(`${PRODUCT_NAME} is already running on http://localhost:${PORT} (or something else uses that port): stop it first, or set PORT`) : e));
    server.listen(PORT, "127.0.0.1", resolve);
  });

  // TARGET_REPO is optional: it's added to the repos you can pick, and the form starts on it.
  let targetRepo: string | null = null;
  if (env.TARGET_REPO) {
    try {
      targetRepo = fs.realpathSync(env.TARGET_REPO);
      assertGitRepo(targetRepo);
    } catch (e) {
      throw new Error(`TARGET_REPO: ${(e as NodeJS.ErrnoException).code === "ENOENT" ? `there is no folder ${env.TARGET_REPO}` : (e as Error).message}`);
    }
  }
  const repos: RepoSettings = { roots: repoRoots(env.REPO_ROOTS), clones: path.join(dataDir, "repos"), extra: targetRepo ? [targetRepo] : [] };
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
      return targetRepo; // the worktree is gone: before this step every ticket was TARGET_REPO's
    }
  });
  const events = new EventEmitter();
  // Hosts a check, and the agent's sandboxed Bash, may reach: none unless you list them.
  const allowedDomains = (env.VERIFY_ALLOWED_DOMAINS ?? "").split(",").map((d) => d.trim()).filter(Boolean);
  const maxParallel = Number(env.MAX_PARALLEL ?? 3);
  if (!Number.isInteger(maxParallel) || maxParallel < 1) throw new Error(`MAX_PARALLEL must be a whole number of 1 or more, not "${env.MAX_PARALLEL}"`);
  /** A ticket's change since it started, without the audit trail: what the reviewer reads, ships and the diff view shows. */
  // The branch it started from is ship's column, read through the lab (set below, before any ticket runs).
  const baseOf = (t: Ticket) => ticketBaseRef(t.repo, repos, (lab.view(t).baseBranch as string | null | undefined) ?? null);
  const changeOf = (t: Ticket) => reviewDiff(t.repo, t.worktree, baseOf(t), undefined, [ARTIFACTS_ROOT]);

  const ciWatchMin = Number(env.MAIN_CI_WATCH_MIN ?? 120);
  if (!Number.isFinite(ciWatchMin) || ciWatchMin <= 0) throw new Error("MAIN_CI_WATCH_MIN must be a positive number of minutes");

  const retroSetting = env.RETRO ?? "on";
  if (retroSetting !== "on" && retroSetting !== "off") throw new Error("RETRO must be on or off");
  // The retro opens its proposal tickets through the lab it is part of: set once the lab exists.
  let open: (x: Parameters<typeof openTicket>[1]) => Ticket = () => { throw new Error("The lab is not ready"); };
  // The features, in order: hooks and the after-build steps run in this order (checks before review; the audit
  // commit before ship), and the first permission rule that answers wins.
  const autoStart = autoStartSettings(env); // a bad AUTO_START or ISSUE_POLL_MIN stops the server here
  let begin: (body: Record<string, unknown>) => Promise<Ticket> = async () => { throw new Error("The lab is not ready"); };
  const budgets = budgetSettings(env); // a bad MAX_TICKET_USD or MAX_BUILD_BUDGET_USD stops the server here
  const lab = createLab({
    store,
    gh,
    events,
    query,
    maxTurns: Number(env.MAX_TURNS ?? 80),
    ...budgets,
    maxParallel,
    env, // TIER_<PHASE>, MODEL_STRONG/BALANCED/FAST; a typo stops the server here
    features: [
      // The repo's CLAUDE.md and skills, read at the commit the ticket started from.
      context({ baseOf: (t) => baseCommit(t.repo, t.worktree, baseOf(t)), dir: path.join(dataDir, "context") }),
      gates(),
      checks({
        allowedDomains,
        // Fails closed: no sandbox for this OS (or its dependencies missing) and the server doesn't start.
        runCheck: runCheck ?? await createCheckRunner({
          dataDir,
          allowedDomains,
          timeoutMs: Number(env.CHECK_TIMEOUT_MIN ?? 15) * 60_000,
        }),
        maxFixRounds: Number(env.MAX_FIX_ROUNDS ?? 3),
        lastRoundModel: "plan", // the last fix round runs on the model that wrote the plan
        testPatterns: env.TEST_PATTERNS ? env.TEST_PATTERNS.split(",").map((p) => new RegExp(p.trim())) : TEST_PATTERNS,
        // checkHome: the checks' build-tool caches (createCheckRunner makes it), so Gradle runs in the agent's sandbox too.
        agentSandbox: { allowedDomains, env, home: os.homedir(), checkHome: path.join(fs.realpathSync.native(dataDir), "check-home") },
      }),
      // The UI before and after the change, for the reviewer and the PR: after the checks, before the review.
      visual({
        runCapture: createCaptureRunner({ dataDir, allowedDomains, timeoutMs: Number(env.CHECK_TIMEOUT_MIN ?? 15) * 60_000 }, {
          // The checks' sandbox, handed over here: a feature never imports another.
          envKeep: ENV_KEEP,
          toolchainDirs,
          run: async (p, domains, command, cenv, timeoutMs, signal) => {
            await startSandbox(domains);
            return runInSandbox(p, domains, command, cenv, timeoutMs, signal);
          },
        }),
        treeOf,
        baseOf: (t) => baseCommit(t.repo, t.worktree, baseOf(t)),
        changedFiles: (t) => changedFiles(t.repo, t.worktree, baseOf(t), [ARTIFACTS_ROOT]),
        dataDir,
      }),
      review({ maxRounds: Number(env.MAX_REVIEW_ROUNDS ?? 2), diff: changeOf }),
      security({ maxRounds: Number(env.MAX_SECURITY_ROUNDS ?? 2), diff: changeOf, patterns: parsePatterns(env.SECURITY_PATTERNS) }),
      artifacts(),
      shipping({ gh, diff: changeOf, pollMin: Number(env.PR_POLL_MIN ?? 3), maxPrRuns: Number(env.MAX_PR_RUNS ?? 3), ciWatchMin, riskyPaths: parseRiskyPaths(env.RISKY_PATHS), open: (x) => open(x) }),
      // After a merge: propose changes to the repo's own instructions from the ticket's record (you approve them).
      retro({ enabled: retroSetting === "on", query, open: (x) => open(x), readInstructions, baseRef: (repo) => baseRef(repo, repos) }),
      // The intent forms, for other features (issues fills one in from an issue form).
      ticketForms(repos),
      // Tickets from GitHub issues you pick; only for the repos the lab offers.
      issues({ gh, query, autoStart: { ...autoStart, maxParallel, offered: () => listRepos(repos).map((r) => r.path), start: (b) => begin(b) }, allowed: (repo) => { try { return !!resolveRepo(repo, repos); } catch { return false; } } }),
      debug(),
      report(),
    ],
  });
  open = (x) => openTicket({ lab, repos, worktreeRoot }, x).ticket;
  begin = (b) => startTicket({ lab, repos, worktreeRoot }, b);
  const interrupted = store.markInterrupted(lab.statuses);
  lab.restarted(interrupted);

  // The routes: the core's, the lab's front door (tickets, repos), then the features'. The first match wins.
  const groups = [staticFiles(), eventStream(events), settings(lab.core.models, lab.statuses, lab.core.store, lab.weekly), envSettings(given, env, overridesFile(dataDir), Object.keys(lab.core.models.defaults)), repoPicker(repos, targetRepo), tickets({ lab, repos, worktreeRoot }), requests(lab)];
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
    if (env.OPEN_BROWSER === "1") openInBrowser(link, (err) => err && console.error(`Could not open the browser: ${err.message}`));
  } else {
    console.log(`${PRODUCT_NAME} on http://localhost:${PORT} (a new browser, or one that lost its key: npm run link)`);
  }
  console.log(`Repos: ${listRepos(repos).length} to choose from (in ${repos.roots.join(", ") || "no REPO_ROOTS folder"}, and GitHub clones)`);
  console.log(`Data: ${dataDir}${interrupted.length ? ` (${interrupted.length} unfinished ticket(s) marked interrupted)` : ""}`);
  return { server, lab, port: (server.address() as { port: number }).port, token: newToken };
}


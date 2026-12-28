import { PRODUCT_NAME } from "../../core/product.ts";
import type { FeatureFactory } from "../../core/feature.ts";
import { type Gh, githubOrigin } from "../../core/git.ts";
import { HttpError, readJson, type Route } from "../../core/http.ts";
import type { QueryFn } from "../../core/runner.ts";
import { status, type StatusInfo } from "../../core/statuses.ts";
import type { Ticket } from "../../core/store.ts";
import { READY_LABEL, autoInFlight } from "./auto.ts";
import { type BacklogIssue, bodyBlockers, formSections, getIssue, issueBlockers, issueNow, listIssues, renderIssue, TRUSTED } from "./github.ts";
import { prefillFrom } from "./prefill.ts";
import { fingerprint, type Link as Suggestion, SUGGEST_SCHEMA, type SuggestIssue, suggestPrompt, validLinks } from "./suggest.ts";

/** The step a status shows on the issue, as a label; null: none (merged, the issue is closed). */
export function labelFor(status: string, info: StatusInfo | undefined, phase: string): string | null {
  if (info?.step === "finished") return null;
  if (status === "done") return "agent: shipping";
  if (status === "failed" || status === "interrupted") return "agent: stopped"; // your turn here, but the agent stopped
  if (info?.column === "Needs you") return "agent: needs you";
  if (info?.column === "Stopped") return "agent: stopped";
  if (info?.activity) return `agent: ${info.activity}`; // pr open, checks
  const step = info?.step ?? phase;
  return `agent: ${{ spec: "spec", plan: "plan", review: "review", ship: "shipping" }[step] ?? "building"}`;
}

const LABEL_COLORS: Record<string, string> = {
  "agent: needs you": "d93f0b", "agent: stopped": "bfbfbf", "agent: pr open": "0e8a16",
};

export interface IssueSettings {
  gh: Gh;
  /** Is this a repo the lab offers (the tickets feature's rule)? Issues are only read for those. */
  allowed: (repo: string) => boolean;
  /** For the backlog's suggested dependencies; without it there are none. */
  query?: QueryFn;
  /** Start issues labelled "agent: ready" on a timer; absent or not enabled: the lab never reads issues on its own. */
  autoStart?: {
    enabled: boolean;
    pollMin: number;
    maxParallel: number;
    /** The repo folders the lab offers. */
    offered: () => string[];
    /** Starts a ticket from a new-ticket request body, as the dialog does. */
    start: (body: Record<string, unknown>) => Promise<Ticket>;
  };
}

interface Link {
  repo: string; // owner/name
  number: number;
  url: string;
}

/** An open blocker: label is `#67` in the ticket issue's own repo, `owner/name#67` in another. */
export type BlockerRef = { key: string; label: string; url: string; title: string };
export type Unreadable = { key: string; label: string; why: string };
/** What blocks a ticket's issue now; error: the read failed as a whole. */
export type Blockers = { open: BlockerRef[]; unreadable: Unreadable[]; error: string };

/**
 * Step 07b: a ticket can start from a GitHub issue you pick in the new-ticket dialog. The server reads the issue with
 * gh (the agent gets text, not tracker tools), comments when the ticket starts and when its PR opens, and the PR
 * says "Closes" so GitHub closes the issue on merge.
 */
export const issues = ({ gh, allowed, query, autoStart }: IssueSettings): FeatureFactory => (core) => {
  const { store } = core;
  const linkOf = (ticketId: string): Link | undefined => {
    const r = store.db.prepare("SELECT repo, number, url FROM ticket_issues WHERE ticket_id = ?").get(ticketId) as Link | undefined;
    return r && { repo: r.repo, number: r.number, url: r.url };
  };
  const origin = (repo: string): string => {
    if (!allowed(repo)) throw new HttpError(403, "That isn't one of the repos you can pick");
    const o = githubOrigin(repo);
    if (!o) throw new HttpError(404, "This repo isn't on GitHub");
    return `${o.owner}/${o.name}`;
  };
  // A comment is a courtesy: one that fails is logged on the ticket, and the ticket goes on.
  const comment = (t: Ticket, link: Link, text: string) =>
    gh(["issue", "comment", String(link.number), "-R", link.repo, "--body", text], t.repo).catch((e) =>
      core.addItem(t.id, { kind: "error", text: `Could not comment on ${link.repo}#${link.number}: ${String(e?.stderr || e?.message || e).trim()}`, meta: {} }));

  // The issue's label follows the ticket: one "agent: …" label at a time. Changes for a ticket go one after another
  // (statuses change faster than gh answers); a label the repo lacks is created the first time. A server restart's status changes (restarted) relabel the same way.
  const queues = new Map<string, Promise<void>>();
  const created = new Set<string>(); // repo + label
  const serial = (id: string, fn: () => Promise<void>) => {
    const p = (queues.get(id) ?? Promise.resolve()).then(fn);
    queues.set(id, p);
  };
  const relabel = (t: Ticket, status: string) => {
    const link = linkOf(t.id);
    if (!link) return;
    const next = labelFor(status, core.statuses[status], t.phase);
    const run = async () => {
      const current = (store.db.prepare("SELECT label FROM ticket_issues WHERE ticket_id = ?").get(t.id) as { label: string | null }).label;
      if (current === next) return;
      try {
        if (next && !created.has(`${link.repo} ${next}`)) {
          await gh(["label", "create", next, "-R", link.repo, "--color", LABEL_COLORS[next] ?? "ededed", "--description", `Set by ${PRODUCT_NAME}`, "--force"], t.repo);
          created.add(`${link.repo} ${next}`);
        }
        await gh(["issue", "edit", String(link.number), "-R", link.repo, ...(next ? ["--add-label", next] : []), ...(current ? ["--remove-label", current] : [])], t.repo);
        store.db.prepare("UPDATE ticket_issues SET label = ? WHERE ticket_id = ?").run(next, t.id);
      } catch (e) {
        core.addItem(t.id, { kind: "error", text: `Could not label ${link.repo}#${link.number}: ${String((e as any)?.stderr || (e as Error)?.message || e).trim()}`, meta: {} });
      }
    };
    serial(t.id, run);
  };

  // Suggested dependencies (#126): one model call over the backlog proposes links the issues don't state. Each waits
  // for you: accepted, it orders the backlog like a GitHub link (in this lab only); dismissed, it isn't proposed again.
  const accepted = () => store.db.prepare("SELECT issue_key, blocker_key FROM issue_links WHERE state = 'accepted'").all() as { issue_key: string; blocker_key: string }[];
  const pending = (): Suggestion[] => store.db.prepare("SELECT issue_key AS issue, blocker_key AS blockedBy, reason FROM issue_links WHERE state = 'pending' ORDER BY rowid").all().map((r) => ({ ...r })) as unknown as Suggestion[];
  const githubRepos = (repos: unknown): { name: string; cwd: string }[] => {
    const out = new Map<string, string>();
    for (const repo of Array.isArray(repos) ? repos : []) {
      const o = typeof repo === "string" && allowed(repo) ? githubOrigin(repo) : null;
      if (o && !out.has(`${o.owner}/${o.name}`)) out.set(`${o.owner}/${o.name}`, repo);
    }
    return [...out].map(([name, cwd]) => ({ name, cwd }));
  };
  let running: Promise<{ links: Suggestion[]; costUsd: number }> | null = null;
  async function suggest(repos: unknown): Promise<{ links: Suggestion[]; costUsd: number }> {
    if (!query) throw new HttpError(501, "Suggestions need the agent, which this server doesn't have");
    const lists = await Promise.all(githubRepos(repos).map(({ name, cwd }) => listIssues(gh, name, cwd).then((l) => l.map((i): SuggestIssue => ({ ...i, key: `${name}#${i.number}`.toLowerCase() })))));
    const backlog = lists.flat();
    const fp = fingerprint(backlog);
    // One fingerprint per backlog asked about (a tab's repo, or all of them), so moving between tabs makes no new call.
    // shortcut: rows are never pruned (one per changed backlog run); prune old ones if the table ever matters.
    const seen = store.db.prepare("SELECT 1 FROM issue_suggest_runs WHERE fingerprint = ?").get(fp);
    if (backlog.length < 2 || seen) return { links: pending(), costUsd: 0 }; // nothing changed since: no new call
    for (const a of accepted()) backlog.find((i) => i.key === a.issue_key)?.blockedBy.push(a.blocker_key);
    // shortcut: the balanced tier with no phase of its own (a phase would add a picker to every ticket); add one if it needs its own setting.
    const options = { model: core.models.tiers.balanced, effort: "medium", tools: [], maxTurns: 2, outputFormat: { type: "json_schema", schema: SUGGEST_SCHEMA }, ...core.callOptions() } as never;
    let got: { out: any; cost: number } | undefined;
    for await (const msg of query({ prompt: suggestPrompt(backlog), options })) {
      if (msg.type !== "result") continue;
      if (msg.subtype !== "success") throw new Error(`the model ended with ${msg.subtype}`);
      got = { out: msg.structured_output, cost: msg.total_cost_usd ?? 0 };
    }
    if (!got) throw new Error("the model returned no result");
    // Its cost counts in today's spend, under an id no ticket has.
    if (got.cost > 0) store.db.prepare("INSERT INTO cost_log VALUES (?, ?, ?)").run("issues:suggest", got.cost, Date.now());
    const decided = new Set((store.db.prepare("SELECT issue_key, blocker_key FROM issue_links WHERE state != 'pending'").all() as { issue_key: string; blocker_key: string }[]).map((r) => `${r.issue_key} ${r.blocker_key}`));
    const links = validLinks(got.out?.links, backlog, decided);
    store.db.exec("BEGIN");
    try {
      // The last run's for these issues, made from an older backlog; another tab's repo keeps its own.
      for (const i of backlog) store.db.prepare("DELETE FROM issue_links WHERE state = 'pending' AND issue_key = ?").run(i.key);
      for (const l of links) store.db.prepare("INSERT INTO issue_links (issue_key, blocker_key, reason, state) VALUES (?, ?, ?, 'pending')").run(l.issue, l.blockedBy, l.reason);
      store.db.prepare("INSERT INTO issue_suggest_runs VALUES (?)").run(fp);
      store.db.exec("COMMIT");
    } catch (e) {
      store.db.exec("ROLLBACK");
      throw e;
    }
    return { links: pending(), costUsd: got.cost }; // every tab's: the page keeps one list
  }

  // Auto-start: every poll looks at the offered GitHub repos for open, unblocked "agent: ready" issues by trusted authors,
  // and starts the oldest ones into the free slots. No model call: a poll costs nothing. What has started is in ticket_issues.
  const linked = (name: string, number: number): boolean =>
    (store.db.prepare("SELECT ticket_id FROM ticket_issues WHERE lower(repo) = lower(?) AND number = ?").all(name, number) as { ticket_id: string }[])
      .some((r) => { const t = store.getTicket(r.ticket_id); return !!t && t.status !== "cancelled"; });
  const inFlightCount = (): number =>
    (store.db.prepare("SELECT ticket_id, pr FROM ticket_issues WHERE auto = 1").all() as { ticket_id: string; pr: number }[])
      .filter((r) => { const t = store.getTicket(r.ticket_id); return !!t && autoInFlight(t.status, core.statuses[t.status], r.pr === 1); }).length;
  // keys and open: lowercase owner/name#n. One we didn't fetch is looked up; a lookup that fails counts as blocked.
  const blocked = async (keys: string[], open: Set<string>, cwd: string): Promise<boolean> => {
    for (const key of keys) {
      if (open.has(key)) return true;
      const [repo, n] = key.split("#");
      try {
        const out = JSON.parse(await gh(["issue", "view", n, "-R", repo, "--json", "state"], cwd));
        if (out.state !== "CLOSED") return true;
      } catch {
        return true;
      }
    }
    return false;
  };
  const errText = (e: unknown) => String((e as any)?.stderr || (e as Error)?.message || e).trim();
  // A lab ticket linked to the issue has had its PR merged: the blocker is done even if GitHub hasn't closed it yet.
  const mergedInLab = (key: string): boolean => {
    const [repo, n] = key.split("#");
    return (store.db.prepare("SELECT ticket_id FROM ticket_issues WHERE lower(repo) = lower(?) AND number = ?").all(repo, Number(n)) as { ticket_id: string }[])
      .some((r) => store.getTicket(r.ticket_id)?.status === "merged");
  };
  // The open blockers of the ticket's issue, read now from the three sources (GitHub links, body phrases, accepted lab
  // suggestions). null: the ticket has no issue. The graph is never stored.
  async function blockersOf(t: Ticket): Promise<Blockers | null> {
    const l = linkOf(t.id);
    if (!l) return null;
    let read: Awaited<ReturnType<typeof issueBlockers>>;
    try {
      read = await issueBlockers(gh, l.repo, l.number, t.repo);
    } catch (e) {
      return { open: [], unreadable: [], error: errText(e) };
    }
    const ownKey = `${l.repo}#${l.number}`.toLowerCase();
    const seen = new Set([ownKey]);
    const labelOf = (key: string) => (key.toLowerCase().startsWith(`${l.repo.toLowerCase()}#`) ? `#${key.split("#")[1]}` : key);
    const open: BlockerRef[] = [];
    const unreadable: Unreadable[] = [];
    for (const b of read.linked) {
      const k = b.key.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      if (b.open && !mergedInLab(k)) open.push({ key: k, label: labelOf(b.key), url: b.url, title: b.title });
    }
    const others = [...bodyBlockers(l.repo, read.body), ...accepted().filter((a) => a.issue_key === ownKey).map((a) => a.blocker_key)];
    for (const raw of others) {
      const k = raw.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      const [repo, n] = k.split("#");
      try {
        const v = JSON.parse(await gh(["issue", "view", n, "-R", repo, "--json", "state,title,url"], t.repo));
        if (v.state !== "CLOSED" && !mergedInLab(k)) open.push({ key: k, label: labelOf(k), url: v.url ?? `https://github.com/${repo}/issues/${n}`, title: v.title ?? "" });
      } catch (e) {
        unreadable.push({ key: k, label: labelOf(k), why: errText(e) });
      }
    }
    return { open, unreadable, error: "" };
  }
  // A ticket waiting for you whose issue was closed as completed (fixed by hand, or by another PR): its work is done.
  // One with a pull request is ship's to read (merged on GitHub). Its own issue only, so this runs with auto-start off too.
  // shortcut: one gh call per waiting ticket each look; batch them if many tickets wait at once.
  async function closeFinished(): Promise<string[]> {
    const done: string[] = [];
    for (const r of store.db.prepare("SELECT ticket_id, repo, number FROM ticket_issues").all() as { ticket_id: string; repo: string; number: number }[]) {
      const t = store.getTicket(r.ticket_id);
      if (!t || !core.statuses[t.status]?.resting || core.view(t).prUrl) continue;
      try {
        const i = JSON.parse(await gh(["issue", "view", String(r.number), "-R", r.repo, "--json", "state,stateReason"], t.repo));
        if (i.state !== "CLOSED" || i.stateReason !== "COMPLETED") continue;
      } catch (e) {
        console.error(`Reading ${r.repo}#${r.number}: ${errText(e)}`);
        continue;
      }
      if (!core.closeResting(t.id, "issue_closed")) continue; // you started it again while gh answered
      core.addItem(t.id, { kind: "setup", text: `${r.repo}#${r.number} was closed as completed on GitHub, so the ticket is done. Nothing else changed.`, meta: {} });
      done.push(t.id);
    }
    return done;
  }
  async function pollOnce(): Promise<{ started: string[] }> {
    const started: string[] = [];
    if (!autoStart?.enabled) return { started };
    const free = autoStart.maxParallel - inFlightCount();
    if (free <= 0) return { started };
    const fetched: { name: string; cwd: string; issue: BacklogIssue }[] = [];
    for (const { name, cwd } of githubRepos(autoStart.offered())) {
      try {
        for (const issue of await listIssues(gh, name, cwd)) fetched.push({ name, cwd, issue });
      } catch (e) {
        console.error(`Auto-start: could not read the issues of ${name}: ${errText(e)}`);
      }
    }
    const open = new Set(fetched.map((f) => `${f.name}#${f.issue.number}`.toLowerCase()));
    const extra = accepted();
    const candidates = fetched
      .filter(({ name, issue: i }) => i.labels.some((l) => l.toLowerCase() === READY_LABEL) && TRUSTED.includes(i.association) && !linked(name, i.number))
      .map((f) => ({ ...f, key: `${f.name}#${f.issue.number}`.toLowerCase() }))
      .sort((a, b) => (a.issue.createdAt < b.issue.createdAt ? -1 : a.issue.createdAt > b.issue.createdAt ? 1 : a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
    for (const { name, cwd, issue: i, key } of candidates) {
      if (started.length >= free) break;
      const keys = [...new Set([...i.blockedBy, ...extra.filter((a) => a.issue_key === key).map((a) => a.blocker_key)].map((k) => k.toLowerCase()))];
      if (await blocked(keys, open, cwd)) continue;
      try {
        const r = await requestOf(name, cwd, i.number);
        const t = await autoStart.start({ repo: cwd, title: r.title, issue: i.number, ...(r.prefill ? { form: r.prefill.form, answers: r.prefill.answers, appendix: r.appendix } : { prompt: r.request }) });
        store.db.prepare("UPDATE ticket_issues SET auto = 1 WHERE ticket_id = ?").run(t.id);
        core.addItem(t.id, { kind: "setup", text: `Started automatically: ${name}#${i.number} has the "agent: ready" label.`, meta: {} });
        serial(t.id, async () => {
          try {
            await gh(["issue", "edit", String(i.number), "-R", name, "--remove-label", READY_LABEL], t.repo);
          } catch (e) {
            core.addItem(t.id, { kind: "error", text: `Could not remove the "agent: ready" label from ${name}#${i.number}: ${errText(e)}`, meta: {} });
          }
        });
        started.push(t.id);
      } catch (e) {
        console.error(`Auto-start: could not start ${name}#${i.number}: ${errText(e)}`);
      }
    }
    return { started };
  }
  let polling: Promise<{ started: string[] }> | null = null;
  const pollReady = () => (polling ??= pollOnce().finally(() => (polling = null)));

  // The request an issue makes: the issue-form prefill when it matches one of the repo's intent forms, else the issue text.
  async function requestOf(name: string, cwd: string, number: number) {
    const issue = await getIssue(gh, name, number, cwd);
    // An issue filed through a form comes back as the matching intent form's answers (the tickets feature's forms),
    // with the comments after them (appendix). Otherwise the whole issue is the request, in Blank.
    const sections = formSections(issue.body);
    const forms = sections ? core.feature("tickets")?.forms(cwd) ?? [] : [];
    const prefill = prefillFrom(forms, sections);
    return {
      number: issue.number, title: issue.title, url: issue.url, request: renderIssue(name, issue),
      ...(prefill && { prefill, appendix: renderIssue(name, issue, { body: false }) }),
    };
  }

  const routes: Route[] = [
    {
      method: "GET",
      path: "/api/issues",
      handle: async ({ url }) => {
        const repo = url.searchParams.get("repo") ?? "";
        const o = allowed(repo) ? githubOrigin(repo) : null;
        if (!o) return { github: null, issues: [] }; // not on GitHub: the dialog shows no picker
        const name = `${o.owner}/${o.name}`;
        const extra = new Map<string, string[]>();
        for (const a of accepted()) extra.set(a.issue_key, [...(extra.get(a.issue_key) ?? []), a.blocker_key]);
        const list = (await listIssues(gh, name, repo)).map(({ body, ...i }) => ({ ...i, blockedBy: [...i.blockedBy, ...(extra.get(`${name}#${i.number}`.toLowerCase()) ?? [])] }));
        // Only open blockers show (R17): the same repo's are open when they're in the open list; another repo's is looked up once.
        const openHere = new Set(list.map((i) => `${name}#${i.number}`.toLowerCase()));
        const lookups = new Map<string, Promise<boolean>>();
        const stillOpen = (key: string): Promise<boolean> => {
          const k = key.toLowerCase();
          if (k.startsWith(`${name.toLowerCase()}#`)) return Promise.resolve(openHere.has(k));
          if (!lookups.has(k)) {
            const [r, n] = k.split("#");
            lookups.set(k, gh(["issue", "view", n, "-R", r, "--json", "state"], repo).then((o) => JSON.parse(o).state !== "CLOSED", () => true));
          }
          return lookups.get(k)!;
        };
        for (const i of list) {
          const keep = await Promise.all(i.blockedBy.map(stillOpen));
          i.blockedBy = i.blockedBy.filter((_, x) => keep[x]);
        }
        return { github: name, issues: list };
      },
    },
    { method: "GET", path: "/api/issues/suggestions", handle: () => ({ links: pending(), available: !!query }) },
    {
      method: "POST",
      path: "/api/issues/suggestions",
      handle: async ({ req }) => {
        const { repos } = await readJson(req);
        // One run at a time: a second click while it runs gets the same answer.
        running ??= suggest(repos).finally(() => (running = null));
        return running;
      },
    },
    {
      method: "POST",
      path: "/api/issues/suggestions/decide",
      handle: async ({ req }) => {
        const { issue, blockedBy, accept } = await readJson(req);
        const r = store.db.prepare("UPDATE issue_links SET state = ? WHERE issue_key = ? AND blocker_key = ? AND state = 'pending'").run(accept === true ? "accepted" : "dismissed", String(issue), String(blockedBy));
        if (!r.changes) throw new HttpError(404, "No such suggestion waiting for a decision");
        return { links: pending() };
      },
    },
    {
      method: "GET",
      path: /^\/api\/issues\/(\d+)$/,
      handle: async ({ url, params }) => {
        const repo = url.searchParams.get("repo") ?? "";
        const name = origin(repo);
        return requestOf(name, repo, Number(params[0]));
      },
    },
  ];

  return {
    name: "issues",
    // label: the agent label the issue has now
    migrations: [
      "CREATE TABLE ticket_issues (ticket_id TEXT PRIMARY KEY, repo TEXT NOT NULL, number INTEGER NOT NULL, url TEXT NOT NULL, label TEXT)",
      // Suggested dependencies: "owner/name#n" keys in lower case; state pending, accepted or dismissed. The runs table
      // holds what the last run was made from.
      `CREATE TABLE issue_links (issue_key TEXT NOT NULL, blocker_key TEXT NOT NULL, reason TEXT NOT NULL, state TEXT NOT NULL, PRIMARY KEY (issue_key, blocker_key));
       CREATE TABLE issue_suggest_runs (fingerprint TEXT NOT NULL);`,
      // auto: the lab started the ticket from an "agent: ready" label; pr: its pull request has opened (it no longer holds a slot).
      "ALTER TABLE ticket_issues ADD COLUMN auto INTEGER NOT NULL DEFAULT 0; ALTER TABLE ticket_issues ADD COLUMN pr INTEGER NOT NULL DEFAULT 0;",
    ],
    routes,
    statuses: {
      // Closed as completed on GitHub while it waited for you: done, with no PR from the lab. A message starts a new run.
      issue_closed: status("Done", "Done on GitHub", "success", { followUp: true, recorded: true, step: "finished" }),
    },
    start: () => {
      if (!autoStart) return;
      // AUTO_START and ISSUE_POLL_MIN are read at each look (the Settings screen changes them while the lab runs):
      // the loop always runs, and a look does nothing while it is off. The next look waits the current ISSUE_POLL_MIN.
      const poll = () => closeFinished().catch((e) => console.error(`Closed issues: ${e.message}`))
        .then(() => (autoStart.enabled ? pollReady() : undefined)).catch((e) => console.error(`Auto-start: ${e.message}`));
      const again = () => setTimeout(() => { void poll().finally(again); }, autoStart.pollMin * 60_000).unref();
      void poll().finally(again);
    },
    fields: (t) => ({ issue: linkOf(t.id) ?? null }),
    on: {
      // The request says which issue (the dialog's picker); it's checked against the repo's own origin on GitHub.
      created(t, { body }) {
        const number = Number(body.issue);
        if (!Number.isInteger(number) || number < 1) return;
        const o = githubOrigin(t.repo);
        if (!o) return;
        const repo = `${o.owner}/${o.name}`;
        const link: Link = { repo, number, url: `https://github.com/${repo}/issues/${number}` };
        store.db.prepare("INSERT OR REPLACE INTO ticket_issues (ticket_id, repo, number, url) VALUES (?, ?, ?, ?)").run(t.id, repo, number, link.url);
        relabel(t, t.status);
        void comment(t, link, `An agent started on this issue in ${PRODUCT_NAME} (ticket \`${t.id}\`, branch \`${t.branch}\`). It will link its pull request here.`);
      },
      status: (t, s) => relabel(t, s),
      restarted: (t, s) => relabel(t, s),
    },
    // The PR's opening: GitHub closes the issue when the PR merges into the default branch.
    prBody: (t) => {
      const l = linkOf(t.id);
      return l ? { opening: `Closes ${l.repo}#${l.number}` } : undefined;
    },
    // For the code and security reviews: the linked issue's state, labels and latest comments, read when asked; "" when there is none.
    reviewContext: (t) => ({
      issue: async () => {
        const l = linkOf(t.id);
        return l ? issueNow(gh, l.repo, l.number, store.getTicket(t.id)!.repo) : "";
      },
    }),
    api: {
      prOpened: (t: Ticket, url: string) => {
        const l = linkOf(t.id);
        if (l) void comment(t, l, `Pull request: ${url}`);
        store.db.prepare("UPDATE ticket_issues SET pr = 1 WHERE ticket_id = ?").run(t.id);
      },
      pollReady,
      closeFinished,
      blockersOf,
      issueOf: (ticketId: string) => linkOf(ticketId),
      /** A part split off the ticket (the gates feature's split): a new issue that links back, and waits for the ticket's issue when it needs the kept part (see bodyBlockers); null when the ticket has no issue. */
      splitOff: async (t: Ticket, part: { title: string; body: string; needsKept?: boolean }): Promise<{ ref: string; url: string } | null> => {
        const l = linkOf(t.id);
        if (!l) return null;
        const body = `${part.body}\n\n---\nSplit from ${l.repo}#${l.number} (${l.url}) by ${PRODUCT_NAME}: that issue was too big for one ticket.${part.needsKept ? `\nDepends on #${l.number}` : ""}`;
        const url = (await gh(["issue", "create", "-R", l.repo, "--title", part.title, "--body", body], t.repo)).trim().split("\n").at(-1)!;
        return { ref: `${l.repo}#${url.split("/").at(-1)}`, url };
      },
      /** The ticket's issue hears what it was split into. */
      splitDone: async (t: Ticket, kept: string, made: { title: string; ref: string }[]): Promise<void> => {
        const l = linkOf(t.id);
        if (l) await comment(t, l, `This issue was too big for one ticket, so it was split. Ticket \`${t.id}\` keeps: ${kept}.\n\nThe other parts are new issues:\n${made.map((m) => `- ${m.ref}: ${m.title}`).join("\n")}`);
      },
    } satisfies IssuesApi,
  };
};

export interface IssuesApi {
  prOpened: (t: Ticket, url: string) => void;
  pollReady: () => Promise<{ started: string[] }>;
  /** Closes the waiting tickets whose issue was closed as completed (Done on GitHub); their ids. */
  closeFinished: () => Promise<string[]>;
  /** The open blockers of the ticket's issue, read now; null when the ticket has no issue. */
  blockersOf: (t: Ticket) => Promise<Blockers | null>;
  /** The issue the ticket is linked to, if any. */
  issueOf: (ticketId: string) => { repo: string; number: number; url: string } | undefined;
  splitOff: (t: Ticket, part: { title: string; body: string; needsKept?: boolean }) => Promise<{ ref: string; url: string } | null>;
  splitDone: (t: Ticket, kept: string, made: { title: string; ref: string }[]) => Promise<void>;
}

declare module "../../core/feature.ts" {
  interface FeatureApis { issues: IssuesApi }
}

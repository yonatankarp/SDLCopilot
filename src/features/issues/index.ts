import { PRODUCT_NAME } from "../../core/product.ts";
import type { FeatureFactory } from "../../core/feature.ts";
import { type Gh, githubOrigin } from "../../core/git.ts";
import { HttpError, readJson, type Route } from "../../core/http.ts";
import type { QueryFn } from "../../core/runner.ts";
import type { StatusInfo } from "../../core/statuses.ts";
import type { Ticket } from "../../core/store.ts";
import { formSections, getIssue, listIssues, renderIssue } from "./github.ts";
import { prefillFrom, type PrefillForm } from "./prefill.ts";
import { fingerprint, type Link as Suggestion, SUGGEST_SCHEMA, type SuggestIssue, suggestPrompt, validLinks } from "./suggest.ts";

/** The step a status shows on the issue, as a label; null: none (merged, the issue is closed). */
export function labelFor(status: string, info: StatusInfo | undefined, phase: string): string | null {
  if (status === "merged" || info?.step === "finished") return null;
  if (status === "done") return "agent: shipping";
  if (info?.column === "Needs you") return "agent: needs you";
  if (info?.column === "Stopped") return "agent: stopped";
  if (status === "pr_open") return "agent: pr open";
  if (status === "checking") return "agent: checks";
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
}

interface Link {
  repo: string; // owner/name
  number: number;
  url: string;
}

/**
 * Step 07b: a ticket can start from a GitHub issue you pick in the new-ticket dialog. The server reads the issue with
 * gh (the agent gets text, not tracker tools), comments when the ticket starts and when its PR opens, and the PR
 * says "Closes" so GitHub closes the issue on merge.
 */
export const issues = ({ gh, allowed, query }: IssueSettings): FeatureFactory => (core) => {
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
    const p = (queues.get(t.id) ?? Promise.resolve()).then(run);
    queues.set(t.id, p);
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
    const last = store.db.prepare("SELECT fingerprint FROM issue_suggest_runs").get() as { fingerprint: string } | undefined;
    if (backlog.length < 2 || last?.fingerprint === fp) return { links: pending(), costUsd: 0 }; // nothing changed since: no new call
    for (const a of accepted()) backlog.find((i) => i.key === a.issue_key)?.blockedBy.push(a.blocker_key);
    // shortcut: the balanced tier with no phase of its own (a phase would add a picker to every ticket); add one if it needs its own setting.
    const options = { model: core.models.tiers.balanced, effort: "medium", tools: [], maxTurns: 2, outputFormat: { type: "json_schema", schema: SUGGEST_SCHEMA }, settingSources: [] } as never;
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
      store.db.prepare("DELETE FROM issue_links WHERE state = 'pending'").run(); // the last run's, made from an older backlog
      for (const l of links) store.db.prepare("INSERT INTO issue_links (issue_key, blocker_key, reason, state) VALUES (?, ?, ?, 'pending')").run(l.issue, l.blockedBy, l.reason);
      store.db.prepare("DELETE FROM issue_suggest_runs").run();
      store.db.prepare("INSERT INTO issue_suggest_runs VALUES (?)").run(fp);
      store.db.exec("COMMIT");
    } catch (e) {
      store.db.exec("ROLLBACK");
      throw e;
    }
    return { links, costUsd: got.cost };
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
        const issue = await getIssue(gh, name, Number(params[0]), repo);
        // An issue filed through a form comes back as the matching intent form's answers (the tickets feature's forms),
        // with the comments after them (appendix). Otherwise the whole issue is the request, in Blank.
        const sections = formSections(issue.body);
        const forms = sections ? core.feature<{ forms: (repo: string) => PrefillForm[] }>("tickets")?.forms(repo) ?? [] : [];
        const prefill = prefillFrom(forms, sections);
        return {
          number: issue.number, title: issue.title, url: issue.url, request: renderIssue(name, issue),
          ...(prefill && { prefill, appendix: renderIssue(name, issue, { body: false }) }),
        };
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
    ],
    routes,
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
    api: {
      /** The line ship puts in the PR: GitHub closes the issue when the PR merges into the default branch. */
      prNote: (t: Ticket) => {
        const l = linkOf(t.id);
        return l && `Closes ${l.repo}#${l.number}`;
      },
      prOpened: (t: Ticket, url: string) => {
        const l = linkOf(t.id);
        if (l) void comment(t, l, `Pull request: ${url}`);
      },
    },
  };
};

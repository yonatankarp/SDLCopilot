import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import { found, HttpError, or, readJson, reply, type Routes, text } from "../../core/http.ts";
import { ticketModels, type PhaseModels } from "../../core/models.ts";
import type { Lab } from "../../core/runner.ts";
import type { Ticket } from "../../core/store.ts";
import { addWorktree, baseCommit, moveBranch } from "../../core/worktree.ts";
import { installCommand, installDeps } from "./deps.ts";
import { loadForms, renderAnswers } from "./intent.ts";
import { fetchClone, resolveRepo, startRef, ticketBaseRef, type RepoSettings } from "./repos.ts";
import { SETUP_PROMPT, SETUP_TITLE } from "./setup.ts";

export interface TicketDeps {
  lab: Lab;
  repos: RepoSettings;
  worktreeRoot: string;
}

export interface OpenInput {
  repo: string;
  title: string;
  prompt: string;
  body: Record<string, unknown>;
  models?: PhaseModels;
  /** Opens the ticket resting in this status and phase (a feature's own ticket): no first run, nothing queued. */
  status?: string;
  phase?: string;
}

/**
 * A new ticket: its branch and worktree, the record, the features told. Without `status` the ticket starts like
 * one from the form (`first` is its first run, for the caller to enqueue); with it, it just waits there.
 * Throws HttpError 502 when a GitHub clone can't be fetched.
 */
export async function openTicket({ lab, repos, worktreeRoot }: TicketDeps, input: OpenInput): Promise<{ ticket: Ticket; first: { phase: string; prompt: string } }> {
  const { store } = lab.core;
  const { repo, title, prompt, body } = input;
  const models = input.models ?? ticketModels(undefined, lab.core.models);
  const id = `t-${Date.now().toString(36)}-${randomUUID().slice(0, 4)}`;
  try {
    await fetchClone(repo, repos); // a GitHub clone: branch from what's on GitHub now
  } catch (e) {
    throw new HttpError(502, `Could not fetch ${repo} from GitHub: ${(e as Error).message}`);
  }
  // The branch you chose (body.base), else the clone's default, or a local checkout's if it is origin's default and up to date.
  const chosen = typeof body.base === "string" ? body.base.trim() : "";
  const start = await or(400, () => startRef(repo, repos, chosen || undefined));
  const { branch, worktree } = await addWorktree(repo, worktreeRoot, id, title, start.ref);
  const now = Date.now();
  const draft: Ticket = {
    id, repo, title, prompt, models, status: input.status ?? "queued", phase: input.phase ?? "build", branch, worktree, sessionId: null, costUsd: 0, priorCostUsd: 0, createdAt: now, statusSince: now,
    ...runChoices(body),
  };
  const first = input.status ? { phase: draft.phase, prompt } : lab.begin(draft, { prompt, body }); // a feature's first phase (the spec, the plan), or the build
  const ticket = { ...draft, phase: first.phase };
  store.createTicket(ticket);
  lab.created(ticket, { baseBranch: start.branch, body });
  lab.addItem(id, { kind: "user", text: prompt, meta: {} });
  lab.addItem(id, { kind: "setup", text: start.note, meta: {} });
  lab.core.milestone(id, "ticket created");
  return { ticket, first };
}

/** A ticket as the new-ticket dialog starts it: the request, its models, the worktree, then the install and the first run. */
export async function startTicket({ lab, repos, worktreeRoot }: TicketDeps, body: Record<string, unknown>): Promise<Ticket> {
  const { store } = lab.core;
  const repo = await or(400, () => resolveRepo(body.repo, repos));
  // A filled-in intent form (checked against the form, written as Markdown), or free text ("Blank", curl).
  let prompt: string;
  let titlePrefix = "";
  if (body.form !== undefined) {
    const form = loadForms(repo).forms.find((f) => f.id === body.form);
    if (!form) throw new HttpError(400, `There is no intent form "${String(body.form)}"`);
    prompt = await or(400, () => renderAnswers(form, body.answers as Record<string, unknown>));
    // What a feature adds after the answers (issues: where they came from, and the issue's comments).
    const appendix = text(body.appendix, "appendix", 20_000, false);
    if (appendix) prompt += `\n\n${appendix}`;
    titlePrefix = form.title;
  } else if (body.setup === true) {
    prompt = SETUP_PROMPT;
  } else prompt = text(body.prompt, "prompt", 20_000);
  const firstLine = prompt.split("\n").find((l) => l.trim() && !/^(#{1,6} |`{3,})/.test(l)) ?? prompt;
  const title = text(body.title, "title", 200, false) || (body.setup === true ? SETUP_TITLE : (titlePrefix + firstLine.trim()).slice(0, 80));
  const models = await or(400, () => ticketModels(body.models, lab.core.models));
  const { ticket: opened, first } = await openTicket({ lab, repos, worktreeRoot }, { repo, title, prompt, body, models });
  const { id, worktree } = opened;
  // A JavaScript repo's dependencies, so the agent's tests and the checks can run: then the first run.
  const install = installCommand(worktree);
  // A plan-first ticket from an issue waits for the issues that block it; anything else queues its first run.
  const startFirst = () => {
    if (!(first.phase === "plan" && lab.feature("gates")?.planWhenFree(id, first.prompt, false, false))) lab.enqueue(id, first.prompt);
  };
  if (!install) startFirst();
  else {
    const shown = install.join(" ");
    lab.addItem(id, { kind: "setup", text: `Installing dependencies: ${shown}`, meta: {} });
    // shortcut: Cancel can't stop a ticket while it installs (it isn't queued yet); add it if installs get slow.
    void installDeps(worktree, install).then(
      () => lab.addItem(id, { kind: "setup", text: `Installed dependencies: ${shown}`, meta: {} }),
      (e: Error) => lab.addItem(id, { kind: "setup", text: `Installing dependencies failed, so the agent works without them:\n${e.message}`, meta: { failed: true } }),
    ).finally(startFirst);
  }
  return store.getTicket(id)!;
}

/**
 * Tickets: the board's list, one ticket's detail, a new ticket, a follow-up message, cancel, mark done. Not a lab feature but
 * the lab's front door: it uses the lab (how a ticket begins, every feature's fields) and the repos you can pick.
 */
/** The per-ticket run settings in a new-ticket request: Auto-approve is off unless ticked; Planner decides is on unless turned off (a missing field, or Auto-approve, is on). */
export function runChoices(body: Record<string, unknown>): { autoApprove: boolean; plannerAsks: boolean } {
  const autoApprove = body.autoApprove === true;
  return { autoApprove, plannerAsks: !autoApprove && body.plannerDecides === false };
}

export function tickets({ lab, repos, worktreeRoot }: TicketDeps): Routes {
  const { store } = lab.core;
  const ticketOf = (id: string) => found(store.getTicket(id), "No such ticket");
  const sending = new Set<string>(); // tickets whose follow-up message is being read
  return {
    routes: [
      {
        method: "GET",
        path: "/api/tickets",
        handle: () => {
          const list = store.listTickets();
          // Folders tickets point to that are gone (renamed or moved on disk): the board offers to move them.
          const missingRepos = [...new Set(list.map((t) => t.repo))].filter((r) => !fs.existsSync(r));
          return { tickets: list.map(lab.view), missingRepos };
        },
      },
      {
        method: "POST",
        path: "/api/repos/moved",
        handle: async ({ req }) => {
          const body = await readJson(req);
          const from = text(body.from, "from", 4096);
          if (fs.existsSync(from)) throw new HttpError(409, `${from} is still there: only a folder that is gone can be moved`);
          const to = await or(400, () => resolveRepo(body.to, repos));
          const ids = store.moveRepo(from, to);
          if (!ids.length) throw new HttpError(404, `No ticket works on ${from}`);
          // The ticket worktrees still link to the old folder's .git: point them at the new one.
          const worktrees = ids.map((id) => store.getTicket(id)!.worktree).filter((w) => fs.existsSync(w));
          let repaired = true;
          try {
            if (worktrees.length) execFileSync("git", ["worktree", "repair", ...worktrees], { cwd: to, stdio: "pipe" });
          } catch {
            repaired = false; // the tickets moved; a follow-up on one of them may fail until you run git worktree repair
          }
          return { moved: ids.length, repaired };
        },
      },
      {
        method: "GET",
        path: /^\/api\/tickets\/([\w-]+)$/,
        handle: ({ params: [id] }) => {
          const ticket = ticketOf(id);
          return { ticket: lab.view(ticket), items: store.listItems(ticket.id), ...lab.detail(ticket) };
        },
      },
      {
        method: "POST",
        path: "/api/tickets",
        handle: async ({ req }) => reply(201, lab.view(await startTicket({ lab, repos, worktreeRoot }, await readJson(req)))),
      },
      {
        method: "POST",
        path: /^\/api\/tickets\/([\w-]+)\/messages$/,
        handle: async ({ req, params: [id] }) => {
          // Busy before the first await: a second message sent at the same time doesn't start a second paid run.
          if (!lab.statuses[ticketOf(id).status]?.followUp || sending.has(id)) throw new HttpError(409, "The ticket is still running");
          sending.add(id);
          try {
            const prompt = text((await readJson(req)).prompt, "prompt", 20_000);
            const ticket = ticketOf(id); // read again after the body: it may have moved on meanwhile
            if (!lab.statuses[ticket.status]?.followUp) throw new HttpError(409, "The ticket is still running");
            lab.addItem(ticket.id, { kind: "user", text: prompt, meta: { message: true } }); // message: the reviewers read it as a decision (gates' handoff)
            if (lab.feature("gates")?.resumeWait(ticket.id)) return reply(202, { ok: true }); // a stopped wait checks its blockers again
            lab.enqueue(ticket.id, prompt, { resume: true, byYou: true });
            return reply(202, { ok: true });
          } finally {
            sending.delete(id);
          }
        },
      },
      {
        // Start from another branch (the code the ticket needs lives there): only before the build, while the spec or
        // plan waits for you. Its commits (the audit trail) move over, and the document is written again there.
        method: "POST",
        path: /^\/api\/tickets\/([\w-]+)\/base$/,
        handle: async ({ req, params: [id] }) => {
          const ticket = ticketOf(id);
          const gates = lab.core.feature("gates");
          const kind = gates?.waiting(ticket) ?? null;
          if (!kind) throw new HttpError(409, "Only a ticket whose spec or plan waits for you can move to another branch: after that, code is built on this one");
          const branch = text((await readJson(req)).branch, "branch", 255);
          const was = (lab.view(ticket).baseBranch as string | null | undefined) ?? null;
          if (branch === was) throw new HttpError(409, `The ticket already starts from ${branch}`);
          await or(502, () => fetchClone(ticket.repo, repos));
          const start = await or(400, () => startRef(ticket.repo, repos, branch));
          const from = await baseCommit(ticket.repo, ticket.worktree, await ticketBaseRef(ticket.repo, repos, was));
          await lab.core.feature("artifacts")?.idle(id); // its audit commit runs async: a rebase meanwhile would collide
          await or(409, () => moveBranch(ticket.worktree, from, start.ref));
          // shortcut: node_modules stays the old base's; reinstall here if a moved ticket's checks fail on dependencies.
          lab.core.feature("ship")?.setBase(id, branch);
          lab.addItem(id, { kind: "setup", text: `Moved the ticket to start from ${branch}${was ? ` (it started from ${was})` : ""}.`, meta: {} });
          const feedback = `The ticket's branch now starts from ${branch}${was ? `, not ${was}` : ""}. Read the code again on this branch and write the ${kind} again.`;
          (kind === "spec" ? gates!.reviewSpec : gates!.reviewPlan)(id, false, feedback); // kind: gates answered
          return reply(202, { ok: true });
        },
      },
      {
        method: "POST",
        path: /^\/api\/tickets\/([\w-]+)\/continue$/,
        handle: ({ params: [id] }) => {
          ticketOf(id);
          if (!lab.continueHeld(id)) throw new HttpError(409, "Nothing is held for this ticket");
          return reply(202, { ok: true });
        },
      },
      {
        method: "POST",
        path: /^\/api\/tickets\/([\w-]+)\/cancel$/,
        handle: ({ params: [id] }) => (ticketOf(id), reply(lab.cancel(id) ? 202 : 409, { ok: true })),
      },
      {
        method: "POST",
        path: /^\/api\/tickets\/([\w-]+)\/done$/,
        handle: ({ params: [id] }) => {
          ticketOf(id);
          if (!lab.markDone(id)) throw new HttpError(409, "Only a ticket waiting for you, with nothing running, can be marked done");
          return reply(202, { ok: true });
        },
      },
    ],
  };
}

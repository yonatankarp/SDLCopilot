import fs from "node:fs";
import path from "node:path";
import type { FeatureFactory } from "../../core/feature.ts";
import { frictionOf, redact, type Signal } from "../../core/friction.ts";
import { found, HttpError, readJson, reply, text } from "../../core/http.ts";
import { labGit } from "../../core/git.ts";
import type { QueryFn } from "../../core/runner.ts";
import type { Settings } from "../../core/settings.ts";
import { status } from "../../core/statuses.ts";
import type { Ticket } from "../../core/store.ts";
import { allowedTarget, type Instructions } from "./instructions.ts";
import { type Change, MAX_CHANGES, MAX_CHARS, MAX_LINES, RETRO_SCHEMA, retroPrompt, type RetroOutput, renderProposal } from "./prompts.ts";
import { renderRecord } from "./record.ts";

export interface RetroSettings {
  /** RETRO=off turns it off for every repo. */
  enabled: boolean;
  query: QueryFn;
  /** Opens a proposal ticket resting in a status (tickets' openTicket). */
  open: (input: { repo: string; title: string; prompt: string; body: Record<string, unknown>; status: string; phase: string }) => Ticket | Promise<Ticket>;
  readInstructions: (repo: string, ref: string) => Instructions;
  /** The ref the repo's instructions are read at: its default branch. */
  baseRef: (repo: string) => string;
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
const clean = (s: unknown) => redact(typeof s === "string" ? s : "");

/**
 * What a model proposed, made safe: secrets redacted, then each change kept only if it is allowed (R6 to R9, R11, R20):
 * an existing instruction file, short, with evidence from the record, not already said or pending. First 3 survivors.
 */
export function validate(changes: unknown, inst: Instructions, pending: string[], signals: Pick<Signal, "ref">[]): Change[] {
  if (!Array.isArray(changes)) return [];
  const existing = norm(inst.files.map((f) => f.text).join("\n"));
  const waiting = pending.map(norm);
  const kept: Change[] = [];
  for (const raw of changes as Partial<Change>[]) {
    if (kept.length >= MAX_CHANGES) break;
    const c: Change = {
      file: typeof raw?.file === "string" ? raw.file : "",
      action: raw?.action as Change["action"],
      find: clean(raw?.find),
      text: clean(raw?.text).replace(/\s+$/, ""),
      reason: clean(raw?.reason).trim(),
      evidence: (Array.isArray(raw?.evidence) ? raw.evidence : [])
        .map((e) => ({ ref: clean(e?.ref).trim(), quote: clean(e?.quote).trim() }))
        .filter((e) => e.ref && signals.some((s) => e.ref.toLowerCase().startsWith(s.ref.toLowerCase()) || s.ref.toLowerCase().startsWith(e.ref.toLowerCase()))),
    };
    if (c.action !== "append" && c.action !== "replace") continue;
    if (!allowedTarget(c.file, inst) && !(c.file === "CLAUDE.md" && c.action === "append")) continue;
    if (!c.evidence.length) continue;
    if (!c.text.trim() || c.text.length > MAX_CHARS || c.text.split("\n").length > MAX_LINES) continue;
    const n = norm(c.text);
    if (existing.includes(n) || waiting.some((w) => w.includes(n))) continue;
    if (c.action === "replace") {
      const file = inst.files.find((f) => f.path === c.file);
      if (!file || !c.find || file.text.split(c.find).length !== 2) continue;
    }
    kept.push(c);
  }
  return kept;
}

/** Writes exactly the approved changes into the worktree (all or none). Throws when a file isn't as the proposal saw it. */
export function applyChanges(worktree: string, changes: Change[]): void {
  const next = new Map<string, string | null>();
  const read = (file: string) => {
    if (next.has(file)) return next.get(file)!;
    const p = path.join(worktree, file);
    return fs.existsSync(p) ? fs.readFileSync(p, "utf8") : null;
  };
  for (const c of changes) {
    if (c.file.startsWith("/") || c.file.split("/").includes("..")) throw new Error(`${c.file} is not a file of this repo`);
    const had = read(c.file);
    if (c.action === "append") next.set(c.file, had === null ? `${c.text}\n` : `${had}\n${c.text}\n`);
    else {
      if (had === null || had.split(c.find).length !== 2) throw new Error(`${c.file} changed since the proposal: the text to replace is no longer there exactly once`);
      next.set(c.file, had.replace(c.find, () => c.text));
    }
  }
  for (const [file, content] of next) {
    fs.mkdirSync(path.dirname(path.join(worktree, file)), { recursive: true });
    fs.writeFileSync(path.join(worktree, file), content!);
  }
}

/**
 * Step 12: when a ticket merges with friction in its record (a review finding, a CI fix, a sent-back spec…), one
 * model call proposes at most 3 changes to the repo's own instructions, each with evidence from the record. The
 * proposal is a ticket of its own, waiting for you; approving it ships the change like any other. Nothing is written
 * to the default branch except through that ship.
 */
/** The retro's setting. */
export const RETRO_SETTINGS: Settings = {
  RETRO: { meaning: "on or off: the retro after a merge (default on)", default: "on", check: (v) => { if (v !== "on" && v !== "off") throw new Error("RETRO must be on or off"); } },
};

export const retro = (s: RetroSettings): FeatureFactory => (core) => {
  const { store, addItem, setStatus, milestone } = core;
  const inflight = new Set<string>();
  const row = (id: string) => store.db.prepare("SELECT * FROM retro_proposal WHERE ticket_id = ?").get(id) as { ticket_id: string; source_id: string; repo: string; changes: string } | undefined;
  const changesOf = (id: string): Change[] => JSON.parse(row(id)?.changes ?? "[]");
  const itemOf = (id: string) => store.listItems(id).findLast((i) => i.kind === "proposal");

  /** The texts of proposals of this repo still waiting for a decision (not this ticket's own). */
  function pendingTexts(repo: string, except?: string): string[] {
    const rows = store.db.prepare(
      "SELECT r.ticket_id, r.changes FROM retro_proposal r JOIN tickets t ON t.id = r.ticket_id WHERE r.repo = ? AND t.status IN ('proposal_review', 'proposing')",
    ).all(repo) as { ticket_id: string; changes: string }[];
    return rows.filter((r) => r.ticket_id !== except).flatMap((r) => (JSON.parse(r.changes) as Change[]).map((c) => c.text));
  }

  /** One model call; its cost goes to `chargeId`. Throws without a usable answer. */
  async function ask(prompt: string, chargeId: string): Promise<{ out: RetroOutput; cost: number }> {
    const d = core.models.defaults.retro;
    const options = { model: core.models.tiers[d.tier], effort: d.effort, tools: [], maxTurns: 2, outputFormat: { type: "json_schema", schema: RETRO_SCHEMA }, ...core.callOptions() } as never;
    let got: { out: unknown; cost: number } | undefined;
    for await (const msg of s.query({ prompt, options })) {
      if (msg.type !== "result") continue;
      if (msg.subtype !== "success") throw new Error(`the model ended with ${msg.subtype}`);
      got = { out: msg.structured_output, cost: msg.total_cost_usd ?? 0 };
    }
    if (!got) throw new Error("the model returned no result");
    const t = store.getTicket(chargeId);
    if (t && got.cost > 0) store.updateTicket(chargeId, { costUsd: t.costUsd + got.cost });
    const out = got.out as Partial<RetroOutput> | undefined;
    if (!out || !Array.isArray(out.changes)) throw new Error("the model returned no proposal");
    return { out: { summary: typeof out.summary === "string" ? out.summary : "", changes: out.changes }, cost: got.cost };
  }

  async function retroFor(source: Ticket): Promise<void> {
    try {
      const items = store.listItems(source.id);
      const signals = frictionOf(items);
      if (!signals.length) return; // nothing went wrong: no run, no cost, no item
      const inst = s.readInstructions(source.repo, s.baseRef(source.repo));
      const pending = pendingTexts(source.repo);
      const { out, cost } = await ask(retroPrompt(renderRecord(source, items, signals), inst, pending), source.id);
      const changes = validate(out.changes, inst, pending, signals);
      addItem(source.id, { kind: "retro", text: clean(out.summary) || (changes.length ? `Proposed ${changes.length} change(s).` : "Proposed nothing."), meta: { costUsd: cost, proposed: changes.length, signals: signals.length } });
      if (!changes.length) return;
      const proposal = renderProposal(changes, source.title, source.id);
      const t = await s.open({ repo: source.repo, title: `Instructions from: ${source.title}`.slice(0, 80), prompt: proposal, body: { retro: source.id }, status: "proposal_review", phase: "build" });
      store.db.prepare("INSERT INTO retro_proposal (ticket_id, source_id, repo, changes) VALUES (?, ?, ?, ?)").run(t.id, source.id, source.repo, JSON.stringify(changes));
      addItem(t.id, { kind: "proposal", text: proposal, meta: { state: "pending", changes } });
      milestone(t.id, "proposal ready");
    } catch (e) {
      addItem(source.id, { kind: "error", text: `The retro failed: ${e instanceof Error ? e.message : String(e)}`, meta: { retro: true } });
    }
  }

  function setProposalState(id: string, state: string, feedback = ""): void {
    const it = itemOf(id);
    if (it) addItem(id, { ...it, meta: { ...it.meta, state, feedback } }, it.id);
  }

  /** The proposal waits for a decision again: its latest item is pending (a failed revision left it sent back). */
  function restorePending(id: string): void {
    const it = itemOf(id);
    if (it && it.meta.state !== "pending") addItem(id, { kind: "proposal", text: it.text, meta: { state: "pending", changes: changesOf(id) } });
  }

  async function revise(t: Ticket, note: string): Promise<void> {
    const r = row(t.id)!;
    try {
      const source = found(store.getTicket(r.source_id), "The source ticket is gone");
      const items = store.listItems(source.id);
      const signals = frictionOf(items);
      const inst = s.readInstructions(t.repo, s.baseRef(t.repo));
      const pending = pendingTexts(t.repo, t.id);
      const previous = itemOf(t.id)!.text;
      const { out } = await ask(retroPrompt(renderRecord(source, items, signals), inst, pending, { previous, note }), t.id);
      const changes = validate(out.changes, inst, pending, signals);
      if (!changes.length) throw new Error("The revision proposed nothing; reject it or send feedback again");
      store.db.prepare("UPDATE retro_proposal SET changes = ? WHERE ticket_id = ?").run(JSON.stringify(changes), t.id);
      addItem(t.id, { kind: "proposal", text: renderProposal(changes, source.title, source.id), meta: { state: "pending", changes } });
    } catch (e) {
      addItem(t.id, { kind: "error", text: e instanceof Error ? e.message : String(e), meta: { retro: true } });
      restorePending(t.id); // the previous changes, with their buttons
    }
    setStatus(t.id, "proposal_review");
  }

  return {
    name: "retro",
    migrations: [`CREATE TABLE retro_proposal (ticket_id TEXT PRIMARY KEY, source_id TEXT NOT NULL, repo TEXT NOT NULL, changes TEXT NOT NULL)`],
    // Only for the model picker and TIER_RETRO: the call is made here, never queued as a run.
    phases: [{ name: "retro", order: 60, tools: [], maxTurns: 5, model: { tier: "balanced", effort: "medium" }, schema: RETRO_SCHEMA as unknown as Record<string, unknown> }],
    statuses: {
      proposal_review: status("Needs you", "Approve proposal", "attention", { cancellable: true, resting: true }),
      proposing: status("Running", "Revising proposal", "active", { afterRestart: "proposal_review" }),
      proposal_rejected: status("Stopped", "Rejected", "neutral", {}),
    },
    // After a restart a revision that was running is gone: the proposal waits again, with its previous changes.
    start: () => {
      for (const t of store.listTickets()) if (t.status === "proposal_review" && row(t.id)) restorePending(t.id);
    },
    summary: (t) => {
      if (t.status === "proposal_review") return { line: `an instruction proposal is ready: ${changesOf(t.id).length} changes`, action: "Review proposal" };
      if (t.status === "proposing") return { phase: "Revising proposal" };
      return undefined;
    },
    on: {
      status: (t, st) => {
        if (core.statuses[st]?.step !== "finished" || !s.enabled || row(t.id) || inflight.has(t.id)) return;
        inflight.add(t.id);
        void retroFor(store.getTicket(t.id) ?? t).finally(() => inflight.delete(t.id));
      },
    },
    routes: [{
      method: "POST",
      path: /^\/api\/tickets\/([\w-]+)\/proposal$/,
      handle: async ({ req, params: [id] }) => {
        const t = found(store.getTicket(id), "No such ticket");
        const body = await readJson(req);
        if (t.status !== "proposal_review" || !row(id)) throw new HttpError(409, "The ticket has no proposal waiting for a decision");
        if (body.decision === "reject") {
          setProposalState(id, "rejected");
          addItem(id, { kind: "user", text: "Rejected the proposal.", meta: {} });
          setStatus(id, "proposal_rejected");
          try {
            if (fs.existsSync(t.worktree)) labGit(t.repo)("worktree", "remove", "--force", t.worktree);
          } catch (e) {
            addItem(id, { kind: "error", text: `Could not remove the worktree: ${e instanceof Error ? e.message : String(e)}`, meta: {} });
          }
        } else if (body.decision === "revise") {
          const note = text(body.feedback, "feedback", 20_000);
          setProposalState(id, "changes_requested", note);
          addItem(id, { kind: "user", text: note, meta: {} });
          setStatus(id, "proposing");
          void revise(t, note);
        } else if (body.decision === "approve") {
          try {
            applyChanges(t.worktree, changesOf(id));
          } catch (e) {
            addItem(id, { kind: "error", text: `Could not apply the proposal: ${e instanceof Error ? e.message : String(e)}`, meta: { retro: true } });
            throw new HttpError(409, e instanceof Error ? e.message : String(e));
          }
          setProposalState(id, "approved");
          addItem(id, { kind: "user", text: "Approved the proposal.", meta: {} });
          milestone(id, "proposal approved");
          setStatus(id, "done");
          core.feature("ship")?.afterDone(id);
        } else throw new HttpError(400, "decision must be approve, revise or reject");
        return reply(202, { ok: true });
      },
    }],
    artifacts: (t, items) => {
      const it = items.findLast((i) => i.kind === "proposal");
      return { "proposal.md": it ? `${it.text}\n\nState: ${String(it.meta.state)}\n` : null };
    },
    fields: (t) => ({ retroSource: row(t.id)?.source_id ?? null }),
    // A proposal ticket's PR description: the proposal, evidence included.
    prBody: (t) => {
      const it = row(t.id) ? itemOf(t.id) : undefined;
      return it ? { opening: `Proposed changes to this repo's instructions, from ticket \`${row(t.id)!.source_id}\`. Nothing changes until this is merged.\n\n${it.text}` } : undefined;
    },
  };
};

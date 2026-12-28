import type { Ability, AgentResult } from "../../core/agent.ts";
import type { FeatureFactory, Run } from "../../core/feature.ts";
import { status } from "../../core/statuses.ts";
import type { Item, Ticket } from "../../core/store.ts";
import { tableCell, when } from "../../core/markdown.ts";
import { buildPrompt, type Handoff, handoff, itemPrompt, KEEP_AS_ONE, type SplitPart, type SplitProposal, PLAN_CHECK_SCHEMA, planSchema, planCheckPrompt, type PlanCheckOutput, planFromSpecPrompt, planPrompt, type PlanOutput, renderPlanCheck, renderTasks, revisePrompt, SPEC_SCHEMA, specPrompt, type SpecOutput, type TaskItem } from "./prompts.ts";
import { approvalRoutes } from "./routes.ts";
import { waitingText, type WaitMeta } from "./wait.ts";

type Doc = "spec" | "plan";

/** The plan's task list as the agent returned it: only entries with a title, renumbered; missing parts become empty. */
function parseTasks(v: unknown): TaskItem[] {
  if (!Array.isArray(v)) return [];
  return v.filter((t): t is Record<string, unknown> => !!t && typeof t === "object" && typeof (t as { title?: unknown }).title === "string").map((t, i) => ({
    n: i + 1,
    title: String(t.title).trim(),
    does: typeof t.does === "string" ? t.does : "",
    criteria: Array.isArray(t.criteria) ? t.criteria.filter((c): c is string => typeof c === "string") : [],
    checkCommand: typeof t.checkCommand === "string" ? t.checkCommand.trim() : "",
    tests: Array.isArray(t.tests) ? t.tests.filter((x): x is string => typeof x === "string").map((x) => x.trim()).filter(Boolean) : [],
  }));
}

/** A proposed split as the agent returned it: parts with a title, `keep` one of them; fewer than two parts is no split. */
function parseSplit(v: unknown): SplitProposal | undefined {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const parts = (Array.isArray(o.parts) ? o.parts : [])
    .filter((p): p is Record<string, unknown> => !!p && typeof p === "object" && typeof p.title === "string" && !!p.title.trim())
    .map((p): SplitPart => ({ title: String(p.title).trim(), body: typeof p.body === "string" ? p.body.trim() : "", ...(p.needsKept === true && { needsKept: true }) }));
  if (parts.length < 2) return undefined;
  const keep = Number.isInteger(o.keep) && (o.keep as number) >= 0 && (o.keep as number) < parts.length ? (o.keep as number) : 0;
  return { reason: typeof o.reason === "string" ? o.reason.trim() : "", keep, parts };
}

/** A split as the spec item records it: your decision, and what was made for each other part (a new issue or ticket). */
type SplitMeta = SplitProposal & { decision?: "split" | "keep"; made?: { i: number; title: string; ref: string; url?: string }[] };

export interface GateSettings {
  /** Starts a lab ticket from a new-ticket request body (a split part when the ticket has no issue). */
  start?: (body: Record<string, unknown>) => Promise<Ticket>;
  /** Brings a ticket's branch up to date with its base branch as GitHub has it; returns the base's name. Absent: the step is skipped. */
  updateBranch?: (t: Ticket) => Promise<string>;
}

/** The spec and plan phases can look but not touch: nothing here writes or runs commands. */
export const PLAN_ABILITIES: Ability[] = ["read", "question"]; // the plan phase drops questions when the planner decides (session)
/** The plan check reads and reports: no questions (it decides for you, or hands the plan to you). */
const CHECK_ABILITIES: Ability[] = ["read"];
const strong = { tier: "strong", effort: "high" }; // a strong model decides what and how; a cheaper one builds
/** Auto-approve: how many times a plan the check flags goes back to the planner before it's built anyway. */
export const AUTO_PLAN_REVISIONS = 2;
/** What a phase that can edit or run commands is told, when a person may be asked to approve some of its calls. */
export const EXPLAIN_NOTE = `Some of your calls wait for a person to approve them: most Bash commands, files outside your worktree, and in a fix run, changes to an existing test. Edits inside your worktree run without asking. Before each Bash call, and each Edit or Write that may ask, write one or two sentences saying why it is needed (what it fixes or adds, and for which part of the request): the person sees them next to the request.`;
/** What the spec and plan phases of an auto-approved ticket are told: no one answers, so they decide. */
export const AUTO_NOTE = `Nobody will answer questions on this ticket: it runs on auto-approve, and your document is approved without a person reading it. Where something is unclear or has real options, take the choice most consistent with the request and the code, and end the document with a "Decided without you" section listing each such choice in one line (or "none").`;

/** What the plan phase is told when "Planner decides" is on: no one answers, so it decides and lists its choices. */
export const PLANNER_NOTE = `Nobody will answer questions while you plan this ticket: the person chose to let the planner decide. Where something is unclear or has real options, take the choice most consistent with the request, the spec and the code, and end the plan with a "Decided without you" section listing each such choice in one line (or "none"). The spec settles what to build: decide only how to build it. A decision about behaviour or scope that the spec should have made is reported by the plan check as a problem.`;

/**
 * Steps 02 and 03c: a ticket starts with a spec (what and why) or a plan (how), read-only, and each waits for you.
 * Approve it (optionally with a note) or send it back with feedback. Spec approved → the same session plans. Plan
 * approved → a new session builds from the spec and plan alone (maybe on a cheaper model: what the plan didn't
 * write down is lost), with the check command as you edited it; none sent (an old tab, curl) means the one the plan
 * proposed, and "" turns checks off.
 */
export const gates = ({ start, updateBranch }: GateSettings = {}): FeatureFactory => (core) => {
  const { store, addItem, setStatus, enqueue, milestone } = core;
  // The check command the plan agreed (check_command, since migration 4): null until a plan is approved, "" for none.
  const checkCommandOf = (ticketId: string): string | null =>
    (store.db.prepare("SELECT check_command FROM tickets WHERE id = ?").get(ticketId) as { check_command: string | null } | undefined)?.check_command ?? null;

  function setDocState(ticketId: string, kind: Doc, state: string, feedback = "", extra: Record<string, unknown> = {}): void {
    const doc = store.listItems(ticketId).findLast((i) => i.kind === kind);
    if (doc) addItem(ticketId, { ...doc, meta: { ...doc.meta, ...extra, state, feedback } }, doc.id);
  }

  /** A spec or plan run succeeded: its document waits for your review. */
  function documentReady(kind: Doc) {
    return (run: Run, result: AgentResult): void => {
      const ticketId = run.ticket.id;
      const meta = { state: "pending", costUsd: run.sessionCostUsd, turns: result.turns, ...run.model };
      if (kind === "spec") {
        // The run ends at the spec; approving starts a new run in the same session, which plans.
        const out = (result.output ?? {}) as Partial<SpecOutput>;
        const text = (typeof out.spec === "string" ? out.spec : result.text).trim() || "(The agent returned no spec text.)";
        // Too big for one ticket: it stops for you, on auto-approve too. Asked once: after your answer, a split is ignored.
        const split = parseSplit(out.split);
        if (split && !store.listItems(ticketId).some((i) => i.kind === "spec" && (i.meta.split as SplitMeta | undefined)?.decision)) {
          addItem(ticketId, { kind: "spec", text, meta: { ...meta, split } });
          return void setStatus(ticketId, "split_review");
        }
        addItem(ticketId, { kind: "spec", text, meta });
        if (!run.ticket.autoApprove) return void setStatus(ticketId, "spec_review");
        decide("spec", ticketId, true, "", undefined, { kind: "auto", text: "Auto-approved the spec: this ticket runs without you." });
      } else {
        // The run ends at the plan; approving starts the build in a new session, from the documents.
        const out = (result.output ?? {}) as Partial<PlanOutput> & Record<string, unknown>;
        const outputs = core.planOutputs();
        // Each feature's part of the plan is shown with it (plan card, plan.md, plan check, build handoff); the raw value stays in meta.
        const rendered = outputs.map((o) => (o.key in out ? o.render(out[o.key]) : "").trim()).filter(Boolean);
        const planText = (typeof out.plan === "string" ? out.plan : result.text).trim() || "(The agent returned no plan text.)";
        const blocker = typeof out.blocker === "string" ? out.blocker.trim() : "";
        const text = [...(blocker ? [`## Blocked\n\n${blocker}`] : []), planText, ...rendered].join("\n\n");
        const extraMeta = Object.fromEntries(outputs.filter((o) => o.key in out).map((o) => [o.key, out[o.key]]));
        const checkCommand = typeof out.checkCommand === "string" ? out.checkCommand.trim() : "";
        // After an approved spec, a fresh reader checks the plan against it instead of you (step 09). Not a plan
        // you sent back: whether your feedback landed is yours to judge. No spec: the plan is all you agree to.
        const spec = approvedSpec(ticketId);
        const youSentBack = store.listItems(ticketId).some((i) => i.kind === "plan" && i.meta.state === "changes_requested" && !i.meta.auto);
        const check = spec && !youSentBack && !blocker;
        const tasks = parseTasks(out.tasks);
        addItem(ticketId, { kind: "plan", text, meta: { ...extraMeta, state: check ? "checking" : "pending", checkCommand, tasks, blocker, costUsd: meta.costUsd, turns: meta.turns, ...run.model } });
        // Blocked: nothing to check or build until you move the ticket or answer. Auto-approve stops here too.
        if (blocker) return void setStatus(ticketId, "plan_review");
        if (!check && !run.ticket.autoApprove) return void setStatus(ticketId, "plan_review");
        if (!check) return void decide("plan", ticketId, true, "", undefined, { kind: "auto", text: "Auto-approved the plan: this ticket runs without you, and with no approved spec there is nothing to check it against." });
        enqueue(ticketId, planCheckPrompt(spec.text, spec.note, text, checkCommand, tasks, outputs), { phase: "plancheck", label: "plan check" });
      }
    };
  }

  /** Why the newest plan says it can't be built from this branch; empty when it can. */
  const blockerOf = (ticketId: string): string => String(store.listItems(ticketId).findLast((i) => i.kind === "plan")?.meta.blocker ?? "");

  /** The approved spec and the note you approved it with (the plan check holds the plan to both). */
  const approvedSpec = (ticketId: string): { text: string; note: string } | undefined => {
    const spec = store.listItems(ticketId).findLast((i) => i.kind === "spec");
    return spec?.meta.state === "approved" ? { text: spec.text, note: String(spec.meta.feedback ?? "") } : undefined;
  };

  /** The plan check's verdict: all criteria covered and no problems approves the plan; anything else waits for you. */
  function planChecked(run: Run, result: AgentResult): void {
    const ticketId = run.ticket.id;
    const meta = { costUsd: run.sessionCostUsd, turns: result.turns, ...run.model };
    const out = result.output as Partial<PlanCheckOutput> | undefined;
    const auto = run.ticket.autoApprove;
    if (typeof out?.summary !== "string" || !Array.isArray(out.criteria) || !Array.isArray(out.problems)) {
      if (!auto) {
        addItem(ticketId, { kind: "error", text: "The plan check returned no verdict, so the plan waits for you.", meta });
        return toYou(ticketId);
      }
      return void decide("plan", ticketId, true, "", undefined, { kind: "auto", text: "The plan check returned no verdict. Auto-approve builds the plan as it is." });
    }
    const check = { summary: out.summary, criteria: out.criteria, problems: out.problems };
    const passed = check.criteria.length > 0 && check.criteria.every((c) => c.covered) && !check.problems.length;
    // Auto-approve: a flagged plan goes back to the planner with what the check found, a few times, then it's built.
    const sentBack = store.listItems(ticketId).filter((i) => i.kind === "plan" && i.meta.auto && i.meta.state === "changes_requested").length;
    const next = passed || !auto ? undefined : sentBack < AUTO_PLAN_REVISIONS ? "revise" : "approve";
    const text = renderPlanCheck(check);
    addItem(ticketId, { kind: "plancheck", text, meta: { ...meta, passed, criteria: check.criteria, problems: check.problems, ...(next && { next }) } });
    if (next === "revise") {
      const feedback = `A fresh reader checked the plan against the approved spec and found this:\n\n${text}`;
      setDocState(ticketId, "plan", "changes_requested", feedback, { auto: true });
      return void enqueue(ticketId, revisePrompt("plan", feedback), { resume: true, fixKind: "revision" });
    }
    if (!passed && !auto) return toYou(ticketId);
    if (!auto) setStatus(ticketId, "plan_review"); // auto-approve never passes through Needs you (no notification, no issue label)
    decide("plan", ticketId, true, "", undefined, passed
      ? { kind: "plancheck", text: "The plan check approved the plan: it covers every acceptance criterion." }
      : { kind: "auto", text: `Auto-approved the plan after ${sentBack} revisions: the plan check still found problems (above), and this ticket runs without you.` });
  }

  /** The plan waits for your review after all (the check flagged something, or failed). */
  function toYou(ticketId: string): void {
    setDocState(ticketId, "plan", "pending");
    setStatus(ticketId, "plan_review");
  }

  // ---- Waiting for blockers (R4-R16): the plan of a ticket from an issue starts when no open issue blocks it. ----
  const log = (e: unknown) => console.error(`Blockers: ${(e as Error)?.message ?? e}`);
  const waitItem = (id: string): Item | undefined => store.listItems(id).findLast((i) => i.kind === "wait");
  const metaOf = (w: Item) => w.meta as unknown as WaitMeta;
  /** The wait's state, updated in place (the item is recorded state, not a history line). */
  function saveWait(id: string, patch: Partial<WaitMeta>, text?: string): void {
    const w = waitItem(id);
    if (w) addItem(id, { ...w, text: text ?? w.text, meta: { ...w.meta, ...patch, at: Date.now() } }, w.id);
  }
  const labelsOf = (open: { label: string }[]) => open.map((b) => b.label);
  const line = (id: string, text: string, kind = "setup") => void addItem(id, { kind, text, meta: {} });

  /** The plan is about to start: a ticket from an issue checks its blockers first. False: no issue, the caller starts the plan. */
  function planWhenFree(ticketId: string, prompt: string, resume: boolean, byYou: boolean): boolean {
    if (!core.feature("issues")?.issueOf(ticketId)) return false;
    const meta: WaitMeta = { state: "checking", pending: { prompt, resume, byYou }, open: [], unreadable: [], error: "", waited: false, note: "", at: Date.now() };
    addItem(ticketId, { kind: "wait", text: "", meta: meta as unknown as Record<string, unknown> });
    setStatus(ticketId, "blockers_checking");
    void check(ticketId, "first");
    return true;
  }

  type Mode = "first" | "again" | "resume";
  const expected = (mode: Mode) => (mode === "first" ? "blockers_checking" : "blocked_by");
  const inflight = new Map<string, Promise<void>>();
  const check = (id: string, mode: Mode): Promise<void> => {
    const running = inflight.get(id);
    if (running) return running;
    const p = run(id, mode).catch(log).finally(() => inflight.delete(id));
    inflight.set(id, p);
    return p;
  };

  async function run(id: string, mode: Mode): Promise<void> {
    const w = waitItem(id);
    const t0 = store.getTicket(id);
    if (!w || !t0 || (metaOf(w).state !== "checking" && metaOf(w).state !== "waiting")) return;
    const issues = core.feature("issues");
    if (!issues) return;
    const r = await issues.blockersOf(t0).then((b) => b ?? { open: [], unreadable: [], error: "" }, (e) => ({ open: [], unreadable: [], error: String((e as Error)?.message ?? e) }));
    const t = store.getTicket(id);
    if (!t || t.status !== expected(mode)) return; // cancelled meanwhile: on.cancelling already stopped the wait
    const m = metaOf(waitItem(id)!);
    const ref = issues.issueOf(id);
    const them = (n: number) => (n === 1 ? "it" : "them");
    if (mode === "first") {
      if (r.error) {
        const note = `Couldn't read the blockers of ${ref ? `${ref.repo}#${ref.number}` : id}: ${r.error}. The plan starts without waiting.`;
        saveWait(id, { note });
        line(id, note);
        return release(id, t);
      }
      if (r.unreadable.length) {
        const note = `Couldn't read ${r.unreadable.map((u) => `${u.label} (${u.why})`).join(", ")}: the ticket doesn't wait for ${them(r.unreadable.length)}.`;
        saveWait(id, { note });
        line(id, note);
      }
    } else if (r.error || r.unreadable.length) {
      // A failed check keeps the wait it had (R15): the blockers it couldn't read stay as they were.
      const keep = r.error ? m.open : m.open.filter((b) => r.unreadable.some((u) => u.key === b.key));
      const open = [...r.open, ...keep.filter((b) => !r.open.some((o) => o.key === b.key))];
      saveWait(id, { open, error: r.error || r.unreadable.map((u) => `${u.label}: ${u.why}`).join("; ") }, waitingText(labelsOf(open)));
      return;
    }
    if (r.open.length) {
      const text = waitingText(labelsOf(r.open));
      saveWait(id, { state: "waiting", open: r.open, unreadable: r.unreadable, error: "", waited: true }, text);
      if (t.status !== "blocked_by") {
        setStatus(id, "blocked_by");
        line(id, `${text}: the plan starts when ${them(r.open.length) === "it" ? "it closes" : "they close"}.`);
      }
      return;
    }
    saveWait(id, { unreadable: r.unreadable, error: "" });
    return release(id, t);
  }

  /** No blocker is open: bring the branch up to date if the ticket waited, then start the plan. */
  async function release(id: string, t: Ticket): Promise<void> {
    const m = metaOf(waitItem(id)!);
    if (m.waited) {
      line(id, m.open.length ? `${labelsOf(m.open).join(", ")} closed.` : "No issue blocks it any more.");
      if (updateBranch) {
        await core.feature("artifacts")?.idle(id);
        let base: string;
        try {
          base = await updateBranch(store.getTicket(id)!);
        } catch (e) {
          const why = String((e as any)?.stderr || (e as Error)?.message || e).trim();
          saveWait(id, { state: "stopped" });
          line(id, `Could not bring the branch up to date with the base branch: ${why}. Resume tries again, then starts the plan.`, "error");
          if (store.getTicket(id)?.status === "blocked_by") setStatus(id, "failed");
          return;
        }
        if (store.getTicket(id)?.status !== "blocked_by") return; // a Cancel during the update wins; the state stays stopped
        line(id, `Brought the branch up to date with ${base}.`);
      }
    }
    saveWait(id, { state: "released" });
    if (m.waited) line(id, "The plan starts.");
    enqueue(id, m.pending.prompt, { resume: m.pending.resume, byYou: m.pending.byYou });
  }

  /** Checks every waiting ticket again, one after another. */
  async function recheckBlocked(): Promise<void> {
    for (const t of store.listTickets()) if (t.status === "blocked_by") await check(t.id, "again");
  }

  /** Resume on a stopped wait: back to waiting, and the blockers are read again. False: no wait was stopped. */
  function resumeWait(ticketId: string): boolean {
    const t = store.getTicket(ticketId);
    const w = waitItem(ticketId);
    if (!t || !w || (t.status !== "cancelled" && t.status !== "failed") || metaOf(w).state !== "stopped") return false;
    saveWait(ticketId, { state: "waiting" });
    setStatus(ticketId, "blocked_by");
    void check(ticketId, "resume");
    return true;
  }

  /** Starts the build: item by item when the plan has enough items (tasks), otherwise one run. */
  function startBuild(ticketId: string, note: string, byYou: boolean): void {
    const h = handoff(store, ticketId);
    const branch = store.getTicket(ticketId)!.branch;
    if (!core.feature("tasks")?.start(ticketId, note, byYou)) enqueue(ticketId, buildPrompt(note, checkCommandOf(ticketId) ?? "", h, branch), byYou ? { byYou: true } : {});
  }

  /** Your verdict on the spec or the plan, or one made without you (`by`: the plan check's, auto-approve's). False: it isn't waiting for one. */
  function decide(kind: Doc, ticketId: string, approve: boolean, feedback: string, edited?: string, by?: { kind: string; text: string }): boolean {
    const t = store.getTicket(ticketId);
    // Waiting for a verdict; or approved without you on an auto-approve ticket, which never waits.
    if (t?.status !== `${kind}_review` && !(by && t?.autoApprove)) return false;
    if (approve && kind === "plan" && blockerOf(ticketId)) return false; // a blocked plan is sent back or moved, never built
    if (!approve) {
      setDocState(ticketId, kind, "changes_requested", feedback);
      addItem(ticketId, { kind: "user", text: feedback, meta: {} });
      enqueue(ticketId, revisePrompt(kind, feedback), { resume: true, byYou: true, fixKind: "revision" });
      return true;
    }
    const approved = feedback ? `Approved the ${kind}.\n\n${feedback}` : `Approved the ${kind}.`;
    const note = by ? { kind: by.kind, text: by.text, meta: { approved: true } } : { kind: "user", text: approved, meta: {} };
    if (kind === "spec") {
      setDocState(ticketId, "spec", "approved", feedback);
      store.updateTicket(ticketId, { phase: "plan" });
      addItem(ticketId, note);
      milestone(ticketId, "spec approved");
      const prompt = planFromSpecPrompt(feedback, core.planOutputs(), !t!.plannerAsks);
      if (!planWhenFree(ticketId, prompt, true, !by)) enqueue(ticketId, prompt, { resume: true, byYou: !by });
    } else {
      const proposed = store.listItems(ticketId).findLast((i) => i.kind === "plan")?.meta.checkCommand;
      const checkCommand = edited ?? (typeof proposed === "string" ? proposed : "");
      setDocState(ticketId, "plan", "approved", feedback, { checkCommand });
      store.updateTicket(ticketId, { phase: "build" });
      store.db.prepare("UPDATE tickets SET check_command = ? WHERE id = ?").run(checkCommand, ticketId);
      addItem(ticketId, note);
      milestone(ticketId, "plan approved");
      if (!core.feature("testsfirst")?.start(ticketId, feedback, !by)) startBuild(ticketId, feedback, !by);
    }
    return true;
  }

  /**
   * Your answer to a proposed split. Keep as one: the spec is written again for the whole request. Split: each other
   * part becomes a GitHub issue linked to the ticket's (or, with no issue, a lab ticket), the ticket narrows to its
   * part, and its spec (written for that part) waits for you. A part made before a failure isn't made again on retry.
   * False: no split waits for an answer.
   */
  const splitting = new Set<string>();
  async function decideSplit(ticketId: string, yes: boolean): Promise<boolean> {
    const t = store.getTicket(ticketId);
    const doc = () => store.listItems(ticketId).findLast((i) => i.kind === "spec");
    const split = doc()?.meta.split as SplitMeta | undefined;
    if (t?.status !== "split_review" || !split || splitting.has(ticketId)) return false;
    if (!yes) {
      setDocState(ticketId, "spec", "changes_requested", KEEP_AS_ONE, { split: { ...split, decision: "keep" } });
      addItem(ticketId, { kind: "user", text: "Keep it as one ticket.", meta: {} });
      enqueue(ticketId, revisePrompt("spec", KEEP_AS_ONE), { resume: true, byYou: true });
      return true;
    }
    splitting.add(ticketId);
    try {
      const issues = core.feature("issues");
      const made = [...(split.made ?? [])];
      const save = () => { const d = doc()!; addItem(ticketId, { ...d, meta: { ...d.meta, split: { ...split, made } } }, d.id); };
      const kept = split.parts[split.keep];
      for (const [i, part] of split.parts.entries()) {
        if (i === split.keep || made.some((m) => m.i === i)) continue;
        const issue = issues ? await issues.splitOff(t, part) : null;
        if (issue) made.push({ i, title: part.title, ...issue });
        else {
          if (!start) throw new Error("This server can't start tickets for the other parts");
          const other = await start({ repo: t.repo, title: part.title, prompt: `${part.body}\n\n(Split from ticket ${t.id}: ${t.title}.${part.needsKept ? ` It builds on that ticket's work, "${kept.title}", which has to be merged first.` : ""})`, autoApprove: t.autoApprove, plannerDecides: !t.plannerAsks });
          made.push({ i, title: part.title, ref: other.id });
        }
        save();
      }
      if (store.getTicket(ticketId)?.status !== "split_review") return true; // cancelled meanwhile: what was made stays, the ticket stays cancelled
      await issues?.splitDone(t, kept.title, made);
      const list = made.map((m) => `- ${m.title}: ${m.url ?? `ticket ${m.ref}`}`).join("\n");
      // The ticket's request narrows to its part; the original stays below it, for context.
      const prompt = `${kept.body}\n\nThis ticket was narrowed to this part. The other parts are separate work now:\n${list}\n\nThe original request, for context only:\n\n${t.prompt}`;
      store.db.prepare("UPDATE tickets SET title = ?, prompt = ? WHERE id = ?").run(kept.title.slice(0, 200), prompt, ticketId);
      const d = doc()!;
      addItem(ticketId, { ...d, meta: { ...d.meta, state: "pending", split: { ...split, made, decision: "split" } } }, d.id);
      addItem(ticketId, { kind: "user", text: `Split the ticket. It keeps: ${kept.title}. The other parts:\n${list}`, meta: {} });
      if (!t.autoApprove) setStatus(ticketId, "spec_review");
      else decide("spec", ticketId, true, "", undefined, { kind: "auto", text: "Auto-approved the spec of the kept part: this ticket runs without you." });
      return true;
    } catch (e) {
      const why = String((e as any)?.stderr || (e as Error)?.message || e).trim();
      addItem(ticketId, { kind: "error", text: `Could not split the ticket: ${why}. Parts already made are kept; Split again to make the rest.`, meta: {} });
      throw e;
    } finally {
      splitting.delete(ticketId);
    }
  }

  return {
    name: "gates",
    statuses: {
      spec_review: status("Needs you", "Approve spec", "attention", { cancellable: true, resting: true }),
      split_review: status("Needs you", "Split the ticket?", "attention", { cancellable: true, resting: true, step: "spec" }),
      plan_review: status("Needs you", "Approve plan", "attention", { cancellable: true, resting: true }),
      plan_checking: status("Running", "Checking the plan", "active", { cancellable: true, afterRestart: "interrupted" }),
      // The spec is approved and an issue blocks the plan: the lab's turn. Cancel ends the check at once.
      blockers_checking: status("Running", "Checking blockers", "active", { cancellable: true, background: true, step: "plan", afterRestart: "blocked_by" }),
      blocked_by: status("Running", "Waiting for blockers", "neutral", { cancellable: true, resting: true, step: "plan", activity: "waiting", waiting: true }),
    },
    summary: (t) => {
      if (t.status === "blocked_by") {
        const w = waitItem(t.id);
        return { phase: waitingText(w ? labelsOf(metaOf(w).open) : []) };
      }
      if (t.status === "blockers_checking") return { phase: "Checking what blocks it" };
      if (t.status === "plan_checking") return { phase: "Checking the plan" };
      if (t.status === "split_review") {
        const n = (core.store.listItems(t.id).findLast((i) => i.kind === "spec")?.meta.split as SplitMeta | undefined)?.parts.length ?? 0;
        return { line: `it looks too big: the spec proposes ${n} tickets`, action: "Review split" };
      }
      if (t.status === "plan_review") return blockerOf(t.id) ? { line: "the plan says it's blocked", action: "See why" } : { line: "the plan is ready", action: "Approve plan" };
      if (t.status !== "spec_review") return undefined;
      const spec = core.store.listItems(t.id).filter((i) => i.kind === "spec").at(-1);
      const n = spec ? (spec.text.match(/^\s*(?:[-*]\s*)?\**AC\d+\b/gm) ?? []).length : 0;
      return { line: n ? `the spec is ready: ${n} acceptance criteria` : "the spec is ready", action: "Approve spec" };
    },
    phases: [
      { name: "spec", order: 10, abilities: PLAN_ABILITIES, model: strong, schema: SPEC_SCHEMA, onSuccess: documentReady("spec") },
      { name: "plan", order: 20, abilities: PLAN_ABILITIES, model: strong, schema: () => planSchema(core.planOutputs()), onSuccess: documentReady("plan") },
      // A reader of its own, like the review: the planner's session would share the plan's blind spots.
      {
        name: "plancheck", order: 25, label: "Plan check", abilities: CHECK_ABILITIES, maxTurns: 25, model: strong, modelFallback: "plan", schema: PLAN_CHECK_SCHEMA, ownSession: true,
        running: "plan_checking", failed: "plan_review", onSuccess: planChecked,
      },
    ],
    // Auto-approve: the spec and plan decide what they'd have asked (the tool is gone: the runner drops it).
    // Otherwise a phase that can edit or run commands may wait for your approval: it says why first, and the request
    // card shows that next to the diff. Read-only phases (spec, plan, check, reviews) aren't told.
    session: (r) => {
      if (r.ticket.autoApprove) return r.phase.name === "spec" || r.phase.name === "plan" ? { instructions: AUTO_NOTE } : undefined;
      if (r.phase.name === "plan" && !r.ticket.plannerAsks) return { instructions: PLANNER_NOTE, without: ["question"] };
      return r.phase.abilities.some((a) => a === "change" || a === "run") ? { instructions: EXPLAIN_NOTE } : undefined;
    },
    // Requirements first unless you untick it (small fixes): then the plan.
    begin: (ticket, { prompt, body }) => (body.specFirst !== false ? { phase: "spec", prompt: specPrompt(prompt) } : { phase: "plan", prompt: planPrompt(prompt, core.planOutputs(), !ticket.plannerAsks) }),
    routes: approvalRoutes(core, decide, blockerOf, decideSplit),
    on: {
      cancelling: (ticketId, s) => {
        if (s === "blocked_by" || s === "blockers_checking") saveWait(ticketId, { state: "stopped" });
        if (s === "spec_review" || s === "split_review" || s === "plan_review" || s === "plan_checking") setDocState(ticketId, s === "plan_review" || s === "plan_checking" ? "plan" : "spec", "cancelled");
      },
      status: (t, s) => { if (s === "merged") void recheckBlocked().catch(log); },
    },
    // The plan's check command, as you approved it: what checks runs and the reviewer is told about.
    fields: (t) => {
      const w = waitItem(t.id);
      const m = w ? metaOf(w) : undefined;
      const waiting = t.status === "blocked_by" || t.status === "blockers_checking";
      return {
        checkCommand: checkCommandOf(t.id),
        blockers: waiting && m ? { open: m.open, unreadable: m.unreadable, error: m.error, at: m.at } : null,
        blockerNote: t.phase === "plan" && m?.note ? m.note : null,
      };
    },
    // What the reviewers judge the change against: the approved spec (or the request), the plan, your decisions since.
    reviewContext: (t) => ({ docs: handoff(store, t.id) }),
    api: {
      /** What a new session starts from: the approved spec (or the request) and the plan. */
      handoff: (ticketId: string) => handoff(store, ticketId),
      itemPrompt: (ticketId: string, n: number, progress: string, opts: { continuing: boolean; note: string }) => itemPrompt(handoff(store, ticketId), n, progress, opts, store.getTicket(ticketId)!.branch),
      reviewSpec: (ticketId: string, approve: boolean, feedback: string) => decide("spec", ticketId, approve, feedback),
      reviewPlan: (ticketId: string, approve: boolean, feedback: string, edited?: string) => decide("plan", ticketId, approve, feedback, edited),
      reviewSplit: decideSplit,
      planWhenFree,
      recheckBlocked,
      resumeWait,
      startBuild,
      /** Which document waits for your review: "spec" or "plan" (null: neither). */
      waiting: (t: Ticket) => (t.status === "spec_review" ? "spec" : t.status === "plan_review" ? "plan" : null),
    } satisfies GatesApi,
    artifacts: (t, items) => ({ "spec.md": renderDoc(t, items, "spec"), "plan.md": renderDoc(t, items, "plan") }),
  };
};

/** spec.md (requirements: what and why) or plan.md (implementation: how), with the revision history. */
export function renderDoc(t: Ticket, items: Item[], kind: "spec" | "plan"): string | null {
  const plans = items.filter((i) => i.kind === kind);
  if (!plans.length) return null;
  const current = plans.at(-1)!;
  const state = String(current.meta.state);
  const name = kind === "spec" ? "Spec" : "Plan";
  const out = [`# ${name}: ${t.title}`, "", "| | |", "|---|---|", `| Ticket | \`${t.id}\` |`, `| State | ${state.replace("_", " ")} |`];
  if (kind === "plan") {
    const command = typeof current.meta.checkCommand === "string" ? current.meta.checkCommand : "";
    out.push(`| Checks | ${command ? `\`${tableCell(command)}\`` : "none"} |`);
  }
  out.push(`| Versions | ${plans.length} |`);
  if (current.meta.feedback) out.push("", "## Note from the reviewer", "", String(current.meta.feedback));
  out.push("", `## ${name}`, "", current.text);
  const tasks = kind === "plan" && Array.isArray(current.meta.tasks) ? (current.meta.tasks as TaskItem[]) : [];
  if (tasks.length) out.push("", "## Task list", "", renderTasks(tasks));
  // Who approved the plan: the plan check's verdict, when it had one (step 09).
  const check = kind === "plan" ? items.findLast((i) => i.kind === "plancheck" && !i.meta.approved) : undefined;
  const verdict = check?.meta.passed ? "passed, approved without you" : check?.meta.next === "approve" ? "problems remain, built anyway (auto-approve)" : check?.meta.next === "revise" ? "sent back to the planner (auto-approve)" : "handed to you";
  if (check) out.push("", `## Plan check: ${verdict}`, "", check.text);
  if (plans.length > 1) {
    out.push("", "## Earlier versions", "");
    plans.slice(0, -1).forEach((p, i) => {
      out.push(`### Version ${i + 1}: ${String(p.meta.state).replace("_", " ")}, ${when(p.ts)}`, "");
      if (p.meta.feedback) out.push(`Feedback: ${p.meta.feedback}`, "");
      out.push(`<details><summary>${name} text</summary>`, "", p.text, "", "</details>", "");
    });
  }
  return out.join("\n") + "\n";
}


export interface GatesApi {
  handoff: (ticketId: string) => Handoff;
  itemPrompt: (ticketId: string, n: number, progress: string, opts: { continuing: boolean; note: string }) => string;
  reviewSpec: (ticketId: string, approve: boolean, feedback: string) => boolean;
  reviewPlan: (ticketId: string, approve: boolean, feedback: string, edited?: string) => boolean;
  reviewSplit: (ticketId: string, split: boolean) => Promise<boolean>;
  /** The plan is about to start: true when the ticket (from an issue) checks its blockers first; false: start it yourself. */
  planWhenFree: (ticketId: string, prompt: string, resume: boolean, byYou: boolean) => boolean;
  /** Checks every waiting ticket again. */
  recheckBlocked: () => Promise<void>;
  /** Resume on a stopped wait: waits again and checks. False: no wait was stopped. */
  resumeWait: (ticketId: string) => boolean;
  startBuild: (ticketId: string, note: string, byYou: boolean) => void;
  waiting: (t: Ticket) => "spec" | "plan" | null;
}

declare module "../../core/feature.ts" {
  interface FeatureApis { gates: GatesApi }
}

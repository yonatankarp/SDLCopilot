import type { SDKResultSuccess } from "@anthropic-ai/claude-agent-sdk";
import type { FeatureFactory, Run } from "../../core/feature.ts";
import { status } from "../../core/statuses.ts";
import type { Item, Ticket } from "../../core/store.ts";
import { tableCell, when } from "../../core/markdown.ts";
import { buildPrompt, handoff, itemPrompt, PLAN_CHECK_SCHEMA, PLAN_SCHEMA, planCheckPrompt, type PlanCheckOutput, planFromSpecPrompt, planPrompt, type PlanOutput, renderPlanCheck, renderTasks, revisePrompt, SPEC_SCHEMA, specPrompt, type SpecOutput, type TaskItem } from "./prompts.ts";
import { approvalRoutes } from "./routes.ts";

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
  }));
}

/** The spec and plan phases can look but not touch: nothing here writes or runs commands. */
export const PLAN_TOOLS = ["Read", "Glob", "Grep", "AskUserQuestion"];
/** The plan check reads and reports: no questions (it decides for you, or hands the plan to you). */
const CHECK_TOOLS = ["Read", "Glob", "Grep"];
const strong = { tier: "strong", effort: "high" }; // a strong model decides what and how; a cheaper one builds

/**
 * Steps 02 and 03c: a ticket starts with a spec (what and why) or a plan (how), read-only, and each waits for you.
 * Approve it (optionally with a note) or send it back with feedback. Spec approved → the same session plans. Plan
 * approved → a new session builds from the spec and plan alone (maybe on a cheaper model: what the plan didn't
 * write down is lost), with the check command as you edited it; none sent (an old tab, curl) means the one the plan
 * proposed, and "" turns checks off.
 */
export const gates = (): FeatureFactory => (core) => {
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
    return (run: Run, msg: SDKResultSuccess): void => {
      const ticketId = run.ticket.id;
      const meta = { state: "pending", costUsd: msg.total_cost_usd, turns: msg.num_turns, ...run.model };
      if (kind === "spec") {
        // The run ends at the spec; approving starts a new run in the same session, which plans.
        const out = (msg.structured_output ?? {}) as Partial<SpecOutput>;
        const text = (typeof out.spec === "string" ? out.spec : msg.result).trim() || "(The agent returned no spec text.)";
        addItem(ticketId, { kind: "spec", text, meta });
        setStatus(ticketId, "spec_review");
      } else {
        // The run ends at the plan; approving starts the build in a new session, from the documents.
        const out = (msg.structured_output ?? {}) as Partial<PlanOutput>;
        const text = (typeof out.plan === "string" ? out.plan : msg.result).trim() || "(The agent returned no plan text.)";
        const checkCommand = typeof out.checkCommand === "string" ? out.checkCommand.trim() : "";
        // After an approved spec, a fresh reader checks the plan against it instead of you (step 09). Not a plan
        // you sent back: whether your feedback landed is yours to judge. No spec: the plan is all you agree to.
        const spec = approvedSpec(ticketId);
        const youSentBack = store.listItems(ticketId).some((i) => i.kind === "plan" && i.meta.state === "changes_requested");
        const check = spec && !youSentBack;
        const tasks = parseTasks(out.tasks);
        addItem(ticketId, { kind: "plan", text, meta: { state: check ? "checking" : "pending", checkCommand, tasks, costUsd: meta.costUsd, turns: meta.turns, ...run.model } });
        if (!check) return void setStatus(ticketId, "plan_review");
        enqueue(ticketId, planCheckPrompt(spec.text, spec.note, text, checkCommand, tasks), { phase: "plancheck", label: "plan check" });
      }
    };
  }

  /** The approved spec and the note you approved it with (the plan check holds the plan to both). */
  const approvedSpec = (ticketId: string): { text: string; note: string } | undefined => {
    const spec = store.listItems(ticketId).findLast((i) => i.kind === "spec");
    return spec?.meta.state === "approved" ? { text: spec.text, note: String(spec.meta.feedback ?? "") } : undefined;
  };

  /** The plan check's verdict: all criteria covered and no problems approves the plan; anything else waits for you. */
  function planChecked(run: Run, msg: SDKResultSuccess): void {
    const ticketId = run.ticket.id;
    const meta = { costUsd: msg.total_cost_usd, turns: msg.num_turns, ...run.model };
    const out = msg.structured_output as Partial<PlanCheckOutput> | undefined;
    if (typeof out?.summary !== "string" || !Array.isArray(out.criteria) || !Array.isArray(out.problems)) {
      addItem(ticketId, { kind: "error", text: "The plan check returned no verdict, so the plan waits for you.", meta });
      return toYou(ticketId);
    }
    const check = { summary: out.summary, criteria: out.criteria, problems: out.problems };
    const passed = check.criteria.length > 0 && check.criteria.every((c) => c.covered) && !check.problems.length;
    addItem(ticketId, { kind: "plancheck", text: renderPlanCheck(check), meta: { ...meta, passed, criteria: check.criteria, problems: check.problems } });
    if (!passed) return toYou(ticketId);
    setStatus(ticketId, "plan_review");
    decide("plan", ticketId, true, "", undefined, "The plan check approved the plan: it covers every acceptance criterion.");
  }

  /** The plan waits for your review after all (the check flagged something, or failed). */
  function toYou(ticketId: string): void {
    setDocState(ticketId, "plan", "pending");
    setStatus(ticketId, "plan_review");
  }

  /** Your verdict on the spec or the plan (or the plan check's: `by` says so). False: it isn't waiting for one. */
  function decide(kind: Doc, ticketId: string, approve: boolean, feedback: string, edited?: string, by?: string): boolean {
    if (store.getTicket(ticketId)?.status !== `${kind}_review`) return false;
    if (!approve) {
      setDocState(ticketId, kind, "changes_requested", feedback);
      addItem(ticketId, { kind: "user", text: feedback, meta: {} });
      enqueue(ticketId, revisePrompt(kind, feedback), { resume: true, byYou: true });
      return true;
    }
    const approved = by ?? (feedback ? `Approved the ${kind}.\n\n${feedback}` : `Approved the ${kind}.`);
    if (kind === "spec") {
      setDocState(ticketId, "spec", "approved", feedback);
      store.updateTicket(ticketId, { phase: "plan" });
      addItem(ticketId, { kind: "user", text: approved, meta: {} });
      milestone(ticketId, "spec approved");
      enqueue(ticketId, planFromSpecPrompt(feedback), { resume: true, byYou: !by });
    } else {
      const proposed = store.listItems(ticketId).findLast((i) => i.kind === "plan")?.meta.checkCommand;
      const checkCommand = edited ?? (typeof proposed === "string" ? proposed : "");
      setDocState(ticketId, "plan", "approved", feedback, { checkCommand });
      store.updateTicket(ticketId, { phase: "build" });
      store.db.prepare("UPDATE tickets SET check_command = ? WHERE id = ?").run(checkCommand, ticketId);
      addItem(ticketId, by ? { kind: "plancheck", text: by, meta: { approved: true } } : { kind: "user", text: approved, meta: {} });
      milestone(ticketId, "plan approved");
      const h = handoff(store, ticketId);
      const branch = store.getTicket(ticketId)!.branch;
      if (!core.feature<{ start: (id: string, note: string, byYou: boolean) => boolean }>("tasks")?.start(ticketId, feedback, !by)) enqueue(ticketId, buildPrompt(feedback, checkCommand, h, branch), { byYou: !by });
    }
    return true;
  }

  return {
    name: "gates",
    statuses: {
      spec_review: status("Needs you", "Approve spec", "attention", { cancellable: true, resting: true }),
      plan_review: status("Needs you", "Approve plan", "attention", { cancellable: true, resting: true }),
      plan_checking: status("Running", "Checking the plan", "active", { cancellable: true, afterRestart: "interrupted" }),
    },
    summary: (t) => {
      if (t.status === "plan_checking") return { phase: "Checking the plan" };
      if (t.status === "plan_review") return { line: "the plan is ready", action: "Review plan" };
      if (t.status !== "spec_review") return undefined;
      const spec = core.store.listItems(t.id).filter((i) => i.kind === "spec").at(-1);
      const n = spec ? (spec.text.match(/^\s*(?:[-*]\s*)?\**AC\d+\b/gm) ?? []).length : 0;
      return { line: n ? `the spec is ready: ${n} acceptance criteria` : "the spec is ready", action: "Review spec" };
    },
    phases: [
      { name: "spec", order: 10, tools: PLAN_TOOLS, model: strong, schema: SPEC_SCHEMA, onSuccess: documentReady("spec") },
      { name: "plan", order: 20, tools: PLAN_TOOLS, model: strong, schema: PLAN_SCHEMA, onSuccess: documentReady("plan") },
      // A reader of its own, like the review: the planner's session would share the plan's blind spots.
      {
        name: "plancheck", order: 25, tools: CHECK_TOOLS, model: strong, modelFallback: "plan", schema: PLAN_CHECK_SCHEMA, ownSession: true,
        running: "plan_checking", failed: "plan_review", onSuccess: planChecked,
      },
    ],
    // Requirements first unless you untick it (small fixes): then the plan.
    begin: (_ticket, { prompt, body }) => (body.specFirst !== false ? { phase: "spec", prompt: specPrompt(prompt) } : { phase: "plan", prompt: planPrompt(prompt) }),
    routes: approvalRoutes(core, decide),
    on: {
      cancelling: (ticketId, s) => {
        if (s === "spec_review" || s === "plan_review" || s === "plan_checking") setDocState(ticketId, s === "spec_review" ? "spec" : "plan", "cancelled");
      },
    },
    // The plan's check command, as you approved it: what checks runs and the reviewer is told about.
    fields: (t) => ({ checkCommand: checkCommandOf(t.id) }),
    api: {
      /** What a new session starts from: the approved spec (or the request) and the plan. */
      handoff: (ticketId: string) => handoff(store, ticketId),
      itemPrompt: (ticketId: string, n: number, progress: string, opts: { continuing: boolean; note: string }) => itemPrompt(handoff(store, ticketId), n, progress, opts, store.getTicket(ticketId)!.branch),
      reviewSpec: (ticketId: string, approve: boolean, feedback: string) => decide("spec", ticketId, approve, feedback),
      reviewPlan: (ticketId: string, approve: boolean, feedback: string, edited?: string) => decide("plan", ticketId, approve, feedback, edited),
    },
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
  if (check) out.push("", `## Plan check: ${check.meta.passed ? "passed, approved without you" : "handed to you"}`, "", check.text);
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


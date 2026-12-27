import { randomUUID } from "node:crypto";
import type { EventEmitter } from "node:events";
import type { Options, PermissionResult, SDKMessage, SDKResultSuccess } from "@anthropic-ai/claude-agent-sdk";
import type { Core, Created, Feature, FeatureFactory, Hooks, Job, JobOptions, NewItem, PhaseDef, Run, RunStop, StepContext } from "./feature.ts";
import type { Route } from "./http.ts";
import { type ModelChoice, modelSettings } from "./models.ts";
import type { Gh } from "./git.ts";
import { decideWithLookup, TOOLS } from "./permissions.ts";
import { describe, toDelta, toItems } from "./sdk.ts";
import { CORE_STATUSES, coreSummary, type StatusInfo } from "./statuses.ts";
import type { Item, Store, Ticket } from "./store.ts";

/** Same shape as the SDK's query(); tests pass a fake. */
export type QueryFn = (args: { prompt: string; options: Options }) => AsyncIterable<SDKMessage>;

export interface Answer {
  allow: boolean;
  answers?: Record<string, string>;
  message?: string;
}

export interface LabDeps {
  store: Store;
  /** Looks up a CI run's branch before `gh run view` runs without asking. Absent: `gh run view` always asks. */
  gh?: Gh;
  events: EventEmitter;
  query: QueryFn;
  maxTurns: number;
  /** Per run, every phase except the build. */
  maxBudgetUsd: number;
  /** Per run in the build's session. Default: maxBudgetUsd. */
  maxBuildBudgetUsd?: number;
  /** A ticket's total cost cap. Undefined: none. */
  maxTicketUsd?: number;
  /** How many runs may work at once (MAX_PARALLEL). Default 1. A run waiting for your answer doesn't count. */
  maxParallel?: number;
  /** TIER_<PHASE>, MODEL_<TIER>: see models.ts. */
  env?: Record<string, string | undefined>;
  features?: FeatureFactory[];
}

/** A run in progress. interrupt: the SDK query's, while its messages are read; cancelled: cancel() was accepted. */
interface Slot {
  abort: AbortController;
  running: string;
  interrupt?: () => Promise<void>;
  cancelled?: boolean;
  grace?: ReturnType<typeof setTimeout>;
}

/** How long a cancelled query has to end on its interrupt (with its cost so far) before it is aborted. */
const INTERRUPT_GRACE_MS = 5_000;

interface Pending {
  ticketId: string;
  tool: string;
  input: Record<string, unknown>;
  toolUseID?: string;
  /** The agent's words before the call, when they reach the loop after the call asked. */
  explain: (reason: string) => void;
  settle: (result: PermissionResult, state: string, extra?: Record<string, unknown>) => void;
}

/** The core's own phase: do the work. It may change code; it ends in the after-build steps, then done. */
/** What an auto-approved ticket's agent hears when a call would have asked you. */
export const AUTO_DENIED = "Denied without asking: this ticket runs on auto-approve and no one is watching. Do without it and say in your summary what you couldn't do.";
/** What an auto-approved ticket's fix runs hear after their prompt: a "Needs you" section has no reader. */
export const AUTO_FIX_NOTE = `\n\nThis ticket runs on auto-approve: nobody will read a "Needs you" section or answer one. Decide what it would have listed yourself, as the spec and plan allow, and say so in your summary; what you can't do at all, leave out and say why.`;
const BUILD: PhaseDef = { name: "build", order: 30, tools: TOOLS, model: { tier: "balanced", effort: "medium" } };

export type Lab = ReturnType<typeof createLab>;

/**
 * The core: runs up to maxParallel tickets at once, each in its own worktree; the rest wait in a queue. It owns
 * the SDK session, cost, items, statuses, your answers to permission requests, and cancel. Everything else (which
 * phases exist, what happens after a run, what you approve) comes from the features, which it never names.
 * Emits "ticket" (the ticket as the API shows it), "item" (Item) and "delta" ({ticketId, kind, text}) on `events`.
 */
export function createLab(deps: LabDeps) {
  const { store, events, query } = deps;
  // Read where used, not copied: the caller may pass getters, so a changed setting applies to the next run.
  const maxParallelNow = () => deps.maxParallel ?? 1;
  const queue: Job[] = [];
  // The run the cost cap held back, per ticket. After a restart Continue reads it from the cap card (heldJob).
  const held = new Map<string, Job>();
  const pending = new Map<string, Pending>();
  const active = new Map<string, Slot>();
  // shortcut: in memory, from the last run's rate_limit_event; after a restart it's unknown until a run starts. Persist it if that bothers.
  let weekly: Weekly | null = null;

  const statuses: Record<string, StatusInfo> = { ...CORE_STATUSES };
  const phases = new Map<string, PhaseDef>([["build", BUILD]]);
  const features: Feature[] = [];
  // One feature's failing handler must not stop the others, the queue, or the server.
  const hook = <K extends keyof Hooks>(name: K, ...args: Parameters<NonNullable<Hooks[K]>>) => {
    for (const f of features) {
      try {
        (f.on?.[name] as ((...a: unknown[]) => void) | undefined)?.(...args);
      } catch (err) {
        console.error(`Feature ${f.name}, ${name}: ${err instanceof Error ? err.stack : err}`);
      }
    }
  };

  const summaryOf = (t: Ticket) => {
    try {
      const owner = features.find((f) => f.statuses?.[t.status]);
      return (owner ? owner.summary?.(t) : coreSummary(t)) ?? null;
    } catch (err) {
      console.error(`Summary of ${t.status}: ${err instanceof Error ? err.stack : err}`);
      return null;
    }
  };
  const labelOf = (job: Job, t: Ticket) => job.label ?? job.phase ?? t.phase;
  const view = (t: Ticket) =>
    Object.assign({ ...t }, ...features.map((f) => f.fields?.(t) ?? {}), {
      capUsd: deps.maxTicketUsd ?? null,
      held: ((j) => (j ? labelOf(j, t) : null))(heldJob(t.id)),
      summary: summaryOf(t),
    });
  const capReached = (id: string) => deps.maxTicketUsd != null && store.getTicket(id)!.costUsd >= deps.maxTicketUsd;
  const dollars = (n: number) => `$${n.toFixed(2)}`;
  function setStatus(id: string, status: string): void {
    if (!statuses[status]) throw new Error(`No feature registers the status "${status}"`);
    const ticket = store.updateTicket(id, { status });
    events.emit("ticket", view(ticket));
    hook("status", ticket, status);
  }

  function addItem(ticketId: string, { kind, text, meta }: NewItem, id: string = randomUUID()): Item {
    const item = { id, ticketId, kind, text, meta, ts: Date.now() };
    store.saveItem(item);
    events.emit("item", item);
    return item;
  }

  /** The ticket is at its cap: keep the run for Continue and wait for you. */
  function hold(job: Job): void {
    const id = job.ticketId;
    const ticket = store.getTicket(id)!;
    const label = labelOf(job, ticket);
    held.set(id, job);
    addItem(id, {
      kind: "cap",
      text: `The ticket has spent ${dollars(ticket.costUsd)} of its ${dollars(deps.maxTicketUsd!)} cost cap, so the lab didn't start the ${label} run. Continue to run it once anyway, reply with what to do instead, or cancel.`,
      meta: { costUsd: ticket.costUsd, capUsd: deps.maxTicketUsd, held: label, job }, // job: Continue finds it after a restart
    });
    setStatus(id, "cost_cap");
    // No run is ending here, so its finally won't record the stop.
    if (!active.has(id)) {
      milestone(id, "cost cap");
      hook("settled", id, "cost_cap");
    }
  }

  function enqueue(ticketId: string, prompt: string, opts: JobOptions = {}): void {
    held.delete(ticketId); // any new run drops a held one
    const job: Job = { ...opts, ticketId, prompt, counters: opts.counters ?? {} };
    if (!opts.byYou && capReached(ticketId)) return hold(job);
    queue.push(job);
    setStatus(ticketId, "queued");
    pump();
  }

  // A run waiting for your answer doesn't hold a slot: it costs nothing until you answer.
  // shortcut: when it resumes, more than maxParallel may work for a while; pause the queue instead if that matters.
  const working = () => [...active.keys()].filter((id) => ![...pending.values()].some((p) => p.ticketId === id)).length;
  function pump(): void {
    while (queue.length && working() < maxParallelNow()) {
      // One run per ticket: a follow-up queued while its ticket still runs waits for it.
      const i = queue.findIndex((j) => !active.has(j.ticketId));
      if (i < 0) return;
      void run(queue.splice(i, 1)[0]);
    }
  }

  const milestone = (ticketId: string, name: string) => hook("milestone", ticketId, name);

  /** Continue: run the held run once, over the cap, with its full budget. False: nothing is held. */
  function continueHeld(id: string): boolean {
    const job = heldJob(id);
    if (!job) return false;
    addItem(id, { kind: "user", text: `Continue: ${labelOf(job, store.getTicket(id)!)}`, meta: {} });
    enqueue(id, job.prompt, { ...job, byYou: true });
    return true;
  }

  /**
   * What Continue runs on a ticket at its cap; undefined: nothing is held (the run used what was left: reply instead).
   * After a restart: the job on the last cap card, else (a card from before it carried one) the ticket's phase, resumed.
   */
  function heldJob(id: string): Job | undefined {
    const t = store.getTicket(id);
    if (t?.status !== "cost_cap") return undefined;
    if (held.has(id)) return held.get(id);
    const card = store.listItems(id).findLast((i) => i.kind === "cap");
    if (card?.meta.job) return card.meta.job as Job;
    if (card && !card.meta.held) return undefined;
    return { ticketId: id, prompt: "Go on with the work you were doing when the ticket reached its cost cap.", phase: t.phase, resume: true, counters: {} };
  }

  /** The after-build steps, from index `i`: each passes on with next(); after the last, the ticket is done. */
  function stepsFrom(i: number, ctx: Omit<StepContext, "next">): Promise<void> {
    const steps = features.filter((f) => f.afterBuild);
    if (i >= steps.length) return Promise.resolve(setStatus(ctx.ticket.id, "done"));
    return Promise.resolve(steps[i].afterBuild!({ ...ctx, next: () => stepsFrom(i + 1, ctx) }));
  }

  const core: Core = {
    store,
    models: { tiers: { strong: "", balanced: "", fast: "" }, defaults: {} }, // set once every phase is known
    statuses,
    addItem,
    setStatus,
    closeResting,
    view,
    enqueue,
    capReached,
    modelOf: (t, p) => modelOf(t, p),
    buildRunFits: (id) => deps.maxTicketUsd == null || deps.maxTicketUsd - store.getTicket(id)!.costUsd >= (deps.maxBuildBudgetUsd ?? deps.maxBudgetUsd),
    milestone,
    continueAfter: (from, ctx) => stepsFrom(features.filter((f) => f.afterBuild).findIndex((f) => f.name === from) + 1, ctx),
    continueAt: (step, ctx) => {
      const i = features.filter((f) => f.afterBuild).findIndex((f) => f.name === step);
      return i < 0 ? Promise.resolve() : stepsFrom(i, ctx);
    },
    sections: () => features.flatMap((f) => (f.artifacts ? [f.artifacts] : [])),
    planOutputs: () => features.flatMap((f) => (f.planOutput ? [f.planOutput] : [])),
    prParts: (t) => features.flatMap((f) => f.prBody?.(t) ?? []),
    reviewContext: (t) => Object.assign({}, ...features.map((f) => f.reviewContext?.(t) ?? {}).reverse()),
    feature: (name) => features.find((f) => f.name === name)?.api as never,
    counters: (job) => (job.counters[""] ?? {}) as never,
    withCounters: (job, mine) => ({ ...job.counters, "": mine }),
    callOptions: () => ({ env: agentEnv(process.env), settingSources: [], strictMcpConfig: true, mcpServers: {}, maxBudgetUsd: deps.maxBudgetUsd }),
  };

  // Who registered each status first (a feature adding to the core's, like ship's done, doesn't own it).
  const owner = new Map<string, string>();
  /** The core as one feature sees it: it sets only its own statuses and the core's, and keeps its own counters. */
  function coreFor(name: () => string): Core {
    const mine: Core = Object.create(core);
    const own = (s: string) => {
      const by = owner.get(s);
      if (by && by !== name()) throw new Error(`Feature ${name()} set the status "${s}", which is ${by}'s: ask ${by} through its api`);
    };
    mine.setStatus = (id, s) => (own(s), setStatus(id, s));
    mine.closeResting = (id, s) => (own(s), closeResting(id, s));
    mine.counters = (job) => (job.counters[name()] ?? {}) as never;
    mine.withCounters = (job, counts) => {
      const steps = features.filter((f) => f.afterBuild).map((f) => f.name);
      const at = steps.indexOf(name());
      return { ...Object.fromEntries(Object.entries(job.counters).filter(([k]) => !steps.slice(0, Math.max(at, 0)).includes(k))), [name()]: counts };
    };
    return mine;
  }

  // Install the features: each sees the core; the core collects what they bring, in their order.
  for (const make of deps.features ?? []) {
    let self = "";
    const f = make(coreFor(() => self)) as Feature;
    self = f.name;
    features.push(f);
    // A new status, or more about one that exists (ship: done is where shipping starts).
    for (const [name, info] of Object.entries(f.statuses ?? {})) {
      if (!statuses[name]) owner.set(name, f.name);
      statuses[name] = { ...statuses[name], ...info } as StatusInfo;
    }
    for (const p of f.phases ?? []) phases.set(p.name, p);
    if (f.migrations) store.migrateFeature(f.name, f.migrations);
  }
  for (const f of features) {
    const missing = (f.requires ?? []).filter((r) => !features.some((g) => g.name === r));
    if (missing.length) throw new Error(`Feature ${f.name} needs ${missing.join(", ")}, which isn't installed`);
  }
  const ordered = [...phases.values()].sort((a, b) => a.order - b.order);
  store.knowPhases(ordered);
  // Read each time: a changed TIER_<PHASE> or MODEL_* applies to tickets created after it.
  Object.defineProperty(core, "models", { get: () => modelSettings(deps.env ?? {}, ordered), enumerable: true });

  /** The ticket's choice for the phase; a ticket from before the phase existed gets today's default. */
  function modelOf(ticket: Ticket, phase: string): ModelChoice {
    const chosen = ticket.models[phase];
    if (chosen) return chosen;
    const d = core.models.defaults[phase] ?? core.models.defaults.build;
    return { ...d, model: core.models.tiers[d.tier] };
  }

  /** The fallback when `model` is overloaded: the balanced tier's model, or the strong one's for a balanced run. */
  function fallback(model: string): string | undefined {
    const { strong, balanced } = core.models.tiers;
    return [balanced, strong].find((m) => m && m !== model);
  }

  async function run(job: Job): Promise<void> {
    const ticket = store.getTicket(job.ticketId)!;
    const abort = new AbortController();
    const slot: Slot = { abort, running: "running" };
    active.set(ticket.id, slot);
    let gotResult = false;
    let success: SDKResultSuccess | null = null;
    let failure: string | null = null;
    let stopped = null as RunStop | null; // a feature stopped the run (Run.stop)
    let capped = false; // the run's budget was cut down to what was left under the ticket's cap
    let failedStatus = "failed"; // the phase's own failed state, once the phase is known

    try {
      // A phase no installed feature runs fails the run: running it as a build would hand a read-only phase write tools.
      const phase = phases.get(job.phase ?? ticket.phase);
      if (!phase) throw new Error(`No installed feature runs the "${job.phase ?? ticket.phase}" phase`);
      failedStatus = phase.failed ?? "failed";
      const side = !!phase.ownSession;
      slot.running = phase.running ?? "running";
      let sessionId = ticket.sessionId;
      const fresh = side || !(job.resume && ticket.sessionId);
      // The SDK reports cost per session. A new session starts from what the ticket has spent so far.
      const priorCost = fresh ? ticket.costUsd : ticket.priorCostUsd;
      if (fresh && !side) store.updateTicket(ticket.id, { priorCostUsd: priorCost });
      const model = job.model ?? ((job.modelOf && ticket.models[job.modelOf]) || modelOf(ticket, phase.name));
      const ran = { tier: model.tier, effort: model.effort, model: model.model }; // on every result and document card: what did this
      const sessionCostBefore = fresh ? 0 : ticket.costUsd - ticket.priorCostUsd; // total_cost_usd counts the whole session
      const stopRun = (why: RunStop) => {
        if (stopped || slot.cancelled || !active.has(ticket.id)) return;
        stopped = why;
        hook("stopped", r, why);
        for (const p of pending.values()) {
          if (p.ticketId === ticket.id) p.settle({ behavior: "deny", message: "The run was stopped: it was going in circles." }, "expired");
        }
        if (slot.interrupt) {
          slot.grace = setTimeout(() => abort.abort(), INTERRUPT_GRACE_MS);
          slot.interrupt().catch(() => abort.abort());
        } else abort.abort();
      };
      const r: Run = { ticket, job, phase, fresh, model: ran, sessionCostBefore, signal: abort.signal, stop: (why) => stopRun(why) };
      hook("runStart", r);
      // What the agent said before each tool call (by its tool_use id): the request card shows it as the call's reason.
      const said = new Map<string, string>();
      const lastSaid = new Map<string | null, string>(); // by parent_tool_use_id: a subagent's words are its own
      const decided = (id: string, how: string) => (res: PermissionResult) =>
        (hook("decision", r, id, res.behavior === "allow" ? how : res.message === AUTO_DENIED ? "auto-approve: denied without asking" : `${how}: denied`), res);

      // What features add to this session: none (the usual case without CLAUDE.md or skills) leaves the options as they were.
      // Async: reading the repo's instructions and skills runs git, and the server answers meanwhile.
      const named = (await Promise.all(features.map(async (f) => { try { const add = await f.session?.(r); return add ? [{ feature: f.name, add }] : []; } catch (err) { console.error(`Feature ${f.name}: session:`, err); return []; } }))).flat();
      setStatus(ticket.id, slot.running); // after the awaited hooks: running means the SDK is about to start
      const adds = named.map((n) => n.add);
      r.loaded = { files: adds.flatMap((a) => a.files ?? []), promptChars: job.prompt.length, added: named.filter((n) => n.add.instructions).map((n) => ({ feature: n.feature, chars: n.add.instructions!.length })) };
      const instructions = adds.map((a) => a.instructions).filter(Boolean).join("\n\n");
      const skills = adds.flatMap((a) => a.skills ?? []);
      const sandbox = adds.find((a) => a.sandbox)?.sandbox;
      const addedEnv = Object.assign({}, ...adds.map((a) => a.env ?? {}));
      const addedMcp = Object.assign({}, ...adds.map((a) => a.mcpServers ?? {}));
      const dropped = new Set(adds.flatMap((a) => a.withoutTools ?? []));
      const allowedTools = adds.flatMap((a) => a.allowedTools ?? []);
      const schema = typeof phase.schema === "function" ? phase.schema() : phase.schema;
      const phaseBudget = phase.name === "build" ? (deps.maxBuildBudgetUsd ?? deps.maxBudgetUsd) : deps.maxBudgetUsd;
      const left = deps.maxTicketUsd == null ? Infinity : deps.maxTicketUsd - store.getTicket(ticket.id)!.costUsd;
      capped = !job.byYou && left < phaseBudget;
      const messages = query({
        prompt: ticket.autoApprove && job.fix ? job.prompt + AUTO_FIX_NOTE : job.prompt,
        options: {
          cwd: ticket.worktree,
          model: model.model,
          effort: model.effort,
          resume: fresh ? undefined : ticket.sessionId!,
          // Auto-approve: nobody answers, so no questions (the spec and plan decide instead, as the build does).
          tools: [...new Set([...phase.tools, ...adds.flatMap((a) => a.tools ?? [])])].filter((t) => !(ticket.autoApprove && t === "AskUserQuestion") && !dropped.has(t)),
          ...(instructions && { systemPrompt: instructions }),
          ...(skills.length && { skills, plugins: adds.flatMap((a) => a.plugins ?? []) }),
          // Bash in a sandbox: what it may do runs without asking; a command that leaves it still asks you.
          ...(sandbox && { sandbox }),
          // The SDK's env replaces the process's whole environment, so ours goes on top of it. No background tasks:
          // the session ends with the agent's turn, so a backgrounded check never reports back and the run is lost.
          env: { ...agentEnv(process.env), ...addedEnv, CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: "1" },
          permissionMode: "default",
          // No user/project settings: their allow-rules would be checked before canUseTool and skip our gate.
          settingSources: [],
          // No Co-Authored-By trailer or PR footer: many repos forbid them, and a review that catches one costs a history rewrite.
          settings: { attribution: { commit: "", pr: "" } },
          // Only the MCP servers we pass (none). Without this the session also gets the account's claude.ai
          // connectors (mail, drive...): more tools to approve by mistake, and ~60k extra tokens of context.
          strictMcpConfig: true,
          mcpServers: addedMcp,
          ...(allowedTools.length && { allowedTools }),
          // A phase that ends in a document or findings: structured output.
          outputFormat: schema && { type: "json_schema", schema },
          // The features' rules first: they can only make a call ask you (a fix changing a test), never skip the
          // core's rule. Then the core's rule, then you.
          canUseTool: (tool, input, { signal, toolUseID, decisionReason }) => {
            for (const f of features) {
              const d = f.decide?.({ tool, input, ticket, job });
              if (d && "deny" in d) return Promise.resolve({ behavior: "deny" as const, message: d.deny }).then(decided(toolUseID, d.how));
              if (d) return ask(ticket.id, tool, input, signal, d.ask, toolUseID, said.get(toolUseID)).then(decided(toolUseID, d.how));
            }
            // A command that stays in the sandbox reaches us only when one of the SDK's own checks on its text flagged
            // it (e.g. a sed or a heredoc edit): the sandbox bounds it whatever the text says, so it runs, and its Debug
            // row says why the SDK flagged it. Not on Windows (no sandbox auto-allow there). Leaving the sandbox asks.
            if (tool === "Bash" && sandbox?.enabled && process.platform !== "win32" && input.dangerouslyDisableSandbox !== true)
              return Promise.resolve({ behavior: "allow" as const }).then(decided(toolUseID, `sandboxed (the SDK's check: ${decisionReason ?? "no reason given"})`));
            return decideWithLookup(tool, input, ticket, deps.gh).then((d) =>
              d === "allow"
                ? decided(toolUseID, "allowed by rule")({ behavior: "allow" as const })
                : ask(ticket.id, tool, input, signal, "", toolUseID, said.get(toolUseID)).then(decided(toolUseID, "asked you")),
            );
          },
          includePartialMessages: true,
          maxTurns: Math.min(phase.maxTurns ?? Infinity, deps.maxTurns),
          // When the model is overloaded: another tier's, so the run goes on instead of failing (the next turn tries the first again).
          ...(fallback(model.model) && { fallbackModel: fallback(model.model) }),
          maxBudgetUsd: capped ? Math.max(left, 0.01) : phaseBudget,
          abortController: abort,
        },
      });
      const interrupt = (messages as { interrupt?: () => Promise<void> }).interrupt;
      if (interrupt) slot.interrupt = () => interrupt.call(messages);

      for await (const msg of messages) {
        if (!side && "session_id" in msg && msg.session_id && msg.session_id !== sessionId) {
          sessionId = msg.session_id;
          store.updateTicket(ticket.id, { sessionId });
        }
        hook("message", r, msg);
        noteReasons(msg, said, lastSaid);
        if (msg.type === "rate_limit_event") weekly = weeklyOf(msg) ?? weekly;
        const delta = toDelta(msg);
        if (delta) events.emit("delta", { ticketId: ticket.id, ...delta });
        // A phase that ends in its own outcome (a document, findings) doesn't also say "Completed."
        const ownEnd = msg.type === "result" && msg.subtype === "success" && !!phase.onSuccess;
        for (const item of toItems(msg)) {
          if (ownEnd && item.kind === "result") continue;
          // The stop card says why; the interrupted result's own error would only say "error_during_execution".
          if (stopped && msg.type === "result" && item.kind === "error") continue;
          hook("item", r, item);
          addItem(ticket.id, item.kind === "result" || item.kind === "error" ? { ...item, meta: { ...item.meta, ...ran } } : item);
        }
        if (msg.type === "result") {
          gotResult = true;
          // total_cost_usd already includes earlier turns of a resumed session, so assign rather than add.
          // A side session's cost also counts as "earlier" for the next run in the build's session.
          // Never lower: a result that reports less (a failed resume's $0) would let the ticket slip past its cap.
          const now = store.getTicket(ticket.id)!;
          store.updateTicket(ticket.id, { costUsd: Math.max(now.costUsd, priorCost + msg.total_cost_usd), ...(side && { priorCostUsd: now.priorCostUsd + msg.total_cost_usd }) });
          if (slot.cancelled || stopped) break; // the cancel's (or a feature's stop's) interrupt ended it: the finally records the cancel
          if (msg.subtype === "success") success = msg;
          else if (msg.subtype === "error_max_budget_usd" && capped) {
            // It used what was left under the cap: the ticket waits for you, it didn't fail. Nothing is held (the SDK throws next).
            const spent = store.getTicket(ticket.id)!.costUsd;
            addItem(ticket.id, {
              kind: "cap",
              text: `The run used what was left of the ticket's ${dollars(deps.maxTicketUsd!)} cost cap; it has spent ${dollars(spent)} so far. Reply to send it back to work, or cancel.`,
              meta: { costUsd: spent, capUsd: deps.maxTicketUsd },
            });
            setStatus(ticket.id, "cost_cap");
          } else setStatus(ticket.id, phase.failed ?? "failed");
          // The run is over: don't wait for the CLI to exit, which a command it left running can hold up for ever.
          // Leaving the loop closes the query, and with it the CLI and what it left.
          break;
        }
      }
      slot.interrupt = undefined;
      if (!gotResult && !slot.cancelled && !stopped) failure = "Agent stopped without a result.";
      // A cancel or a stop that landed while the run closed: no onSuccess, no next phase.
      if (slot.cancelled || stopped) success = null;
      // Inside the run's slot: Cancel still reaches what a phase or a step does next (checks run here).
      if (success && phase.onSuccess) await phase.onSuccess(r, success);
      else if (success && job.fix && leftForYou(success.result) && ticket.autoApprove) {
        // Auto-approve: nobody reads it, so the ticket goes on; a fix that really can't be made runs out of rounds.
        addItem(ticket.id, { kind: "auto", text: "The fix run listed something for you. Auto-approve goes on: the checks and review run again.", meta: {} });
        await stepsFrom(0, { ticket: store.getTicket(ticket.id)!, job, signal: abort.signal });
      } else if (success && job.fix && leftForYou(success.result)) {
        // A fix run can't ask you: what it couldn't settle stops here, instead of going round the checks and review again.
        addItem(ticket.id, { kind: "error", text: "The fix run left something for you: see its \"Needs you\" section. Reply to send it back to work.", meta: {} });
        setStatus(ticket.id, "needs_decision");
      } else if (success) await stepsFrom(0, { ticket: store.getTicket(ticket.id)!, job, signal: abort.signal });
    } catch (err) {
      // After an error result the SDK also throws; the result item already says what went wrong.
      if (!gotResult && !slot.cancelled && !stopped) failure = err instanceof Error ? err.message : String(err);
    } finally {
      clearTimeout(slot.grace);
      active.delete(ticket.id);
      for (const p of pending.values()) {
        if (p.ticketId === ticket.id) p.settle({ behavior: "deny", message: "The run ended." }, "expired");
      }
      if ((slot.cancelled && !success) || (abort.signal.aborted && !gotResult && !stopped)) {
        setStatus(ticket.id, "cancelled");
      } else if (stopped) {
        addItem(ticket.id, { kind: "stopped", text: stopped.text, meta: stopped.meta });
        setStatus(ticket.id, "needs_decision");
      } else if (failure) {
        addItem(ticket.id, { kind: "error", text: failure, meta: {} });
        setStatus(ticket.id, failedStatus);
      }
      const status = store.getTicket(ticket.id)!.status;
      if (statuses[status].recorded) milestone(ticket.id, status.replace("_", " "));
      hook("settled", ticket.id, status); // after the milestone (the audit commit), before the next job
      pump();
    }
  }

  /** Parks the agent until the human answers via answer(); the abort signal (cancel) settles it too. */
  /** Keeps the agent's latest words per (sub)agent; a tool call takes them as its reason, a tool result clears them. */
  function noteReasons(msg: SDKMessage, said: Map<string, string>, last: Map<string | null, string>) {
    const parent = (msg as any).parent_tool_use_id ?? null;
    if (msg.type === "user") return void last.delete(parent);
    if (msg.type !== "assistant") return;
    for (const b of msg.message.content as any[]) {
      if (b.type === "text" && b.text?.trim()) last.set(parent, b.text.trim());
      else if (b.type === "tool_use" && last.has(parent)) {
        said.set(b.id, last.get(parent)!);
        for (const p of pending.values()) if (p.toolUseID === b.id) p.explain(last.get(parent)!);
      }
    }
  }

  function ask(ticketId: string, tool: string, input: Record<string, unknown>, signal: AbortSignal, why = "", toolUseID?: string, reason?: string): Promise<PermissionResult> {
    const id = randomUUID();
    const text = why ? `${why}. ${describe(tool, input)}` : describe(tool, input);
    // Auto-approve never waits for you: what would ask is denied, and the request stays on record (Debug, the audit).
    if (store.getTicket(ticketId)?.autoApprove) {
      addItem(ticketId, { kind: "request", text, meta: { tool, input, state: "denied", auto: true, ...(why && { why }), ...(reason && { reason }) } }, id);
      return Promise.resolve({ behavior: "deny", message: AUTO_DENIED });
    }
    let request = addItem(ticketId, { kind: "request", text, meta: { tool, input, state: "pending", ...(why && { why }), ...(reason && { reason }) } }, id);
    setStatus(ticketId, "needs_input");
    queueMicrotask(pump); // its slot is free while it waits (after pending has it)

    return new Promise((resolve) => {
      const onAbort = () => settle({ behavior: "deny", message: "The run was cancelled." }, "expired");
      function settle(result: PermissionResult, state: string, extra: Record<string, unknown> = {}) {
        if (!pending.delete(id)) return;
        signal.removeEventListener("abort", onAbort);
        addItem(ticketId, { kind: "request", text: request.text, meta: { ...request.meta, ...extra, state } }, id);
        const stillWaiting = [...pending.values()].some((p) => p.ticketId === ticketId);
        const slot = active.get(ticketId);
        if (slot && !signal.aborted && !slot.cancelled && !stillWaiting) setStatus(ticketId, slot.running);
        resolve(result);
      }
      const explain = (r: string) => { if (!request.meta.reason) request = addItem(ticketId, { kind: "request", text: request.text, meta: { ...request.meta, reason: r } }, id); };
      pending.set(id, { ticketId, tool, input, toolUseID, explain, settle });
      signal.addEventListener("abort", onAbort, { once: true });
    });
  }

  function answer(requestId: string, a: Answer): boolean {
    const p = pending.get(requestId);
    if (!p) return false;
    if (!a.allow) {
      p.settle({ behavior: "deny", message: a.message || "The user denied this." }, "denied");
    } else if (p.tool === "AskUserQuestion") {
      // The tool expects answers keyed by the exact question text.
      const answers: Record<string, string> = {};
      const questions = Array.isArray(p.input.questions) ? p.input.questions : [];
      for (const q of questions) {
        const key = q?.question;
        if (typeof key === "string" && typeof a.answers?.[key] === "string") answers[key] = a.answers[key];
      }
      p.settle({ behavior: "allow", updatedInput: { ...p.input, answers } }, "answered", { answers });
    } else {
      p.settle({ behavior: "allow" }, "approved");
    }
    return true;
  }

  /** A ticket waiting for you, closed without a run: cancelled, done (nothing needed to change), or a feature's (merged on GitHub). */
  function closeResting(ticketId: string, to: string): boolean {
    const status = store.getTicket(ticketId)?.status;
    if (!status || !statuses[status]?.resting) return false;
    held.delete(ticketId);
    hook("cancelling", ticketId, status);
    setStatus(ticketId, to);
    milestone(ticketId, to.replace("_", " "));
    hook("settled", ticketId, to);
    return true;
  }

  /** Done as it is: a ticket waiting for you where nothing needs to change (the build changed no code). */
  const markDone = (ticketId: string): boolean => closeResting(ticketId, "no_change"); // not "done": that is "built, ship it"

  function cancel(ticketId: string): boolean {
    const status = store.getTicket(ticketId)?.status;
    // Resting states: nothing runs, so there's nothing to abort.
    if (closeResting(ticketId, "cancelled")) return true;
    const slot = active.get(ticketId);
    if (slot) {
      if (slot.cancelled) return true;
      slot.cancelled = true;
      // Interrupt first: the query then ends with a result that carries what it spent. Abort if it doesn't end soon,
      // and at once when there is nothing to interrupt (the run's own steps, the checks, run on the abort signal).
      if (!slot.interrupt) slot.abort.abort();
      else {
        for (const p of pending.values()) if (p.ticketId === ticketId) p.settle({ behavior: "deny", message: "The run was cancelled." }, "expired");
        slot.grace = setTimeout(() => slot.abort.abort(), INTERRUPT_GRACE_MS);
        slot.interrupt().catch(() => slot.abort.abort());
      }
      return true;
    }
    const i = queue.findIndex((j) => j.ticketId === ticketId);
    if (i < 0) {
      // Nothing queued or running: a feature may still have work of its own going (the checks' retry).
      if (!status || !statuses[status]?.background) return false;
      hook("cancelling", ticketId, status);
      setStatus(ticketId, "cancelled");
      milestone(ticketId, "cancelled");
      hook("settled", ticketId, "cancelled");
      return true;
    }
    queue.splice(i, 1);
    setStatus(ticketId, "cancelled");
    milestone(ticketId, "cancelled");
    hook("settled", ticketId, "cancelled");
    return true;
  }

  /** How a new ticket starts: a feature's first phase (the spec, the plan), or straight to the build. */
  const begin = (ticket: Ticket, request: { prompt: string; body: Record<string, unknown> }) =>
    features.reduce<{ phase: string; prompt: string } | undefined>((got, f) => got ?? f.begin?.(ticket, request), undefined) ?? { phase: "build", prompt: request.prompt };

  return {
    core,
    enqueue,
    answer,
    cancel,
    markDone,
    continueHeld,
    addItem,
    view,
    begin,
    /** A setting changed: a raised MAX_PARALLEL starts waiting tickets at once. */
    settingsChanged: pump,
    /** The phases the features brought, in order. */
    phases: ordered,
    /** After a restart's markInterrupted: tells the features which tickets it moved. */
    restarted: (ids: string[]) => { for (const id of ids) { const t = store.getTicket(id); if (t) hook("restarted", t, t.status); } },
    created: (ticket: Ticket, ctx: Created) => hook("created", ticket, ctx),
    routes: (): Route[] => features.flatMap((f) => f.routes ?? []),
    detail: (ticket: Ticket) => Object.assign({}, ...features.map((f) => f.detail?.(ticket) ?? {})),
    statuses,
    /** Background work (ship's PR polling), once the server listens. */
    start: () => features.forEach((f) => f.start?.()),
    feature: core.feature,
    /** The plan's 7-day window as the last run saw it; null: no run has reported it (or not on a plan). */
    weekly: () => weekly,
  };
}

/** The plan's 7-day window: share used (0-1), when it resets (epoch ms), and when we heard it. */
export interface Weekly {
  used: number;
  resetsAt: number | null;
  at: number;
}

/** The 7-day window of a rate_limit_event. It sits in `unifiedWindows`, which the SDK's type doesn't list. */
/**
 * The server's environment without what looks like someone's secret (GH_TOKEN, cloud keys, passwords): the agent's
 * Bash inherits the session's env, and a sandboxed command runs without asking. What Claude Code signs in with stays
 * (ANTHROPIC_*, CLAUDE_*; AWS_* with Bedrock, Google's with Vertex), so the agent can still reach the model.
 * shortcut: names only; a secret in a variable named like a setting (DATABASE_URL) still passes. Allowlist if that matters.
 */
export function agentEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const keep = (k: string) =>
    /^(ANTHROPIC|CLAUDE)_/.test(k) ||
    (!!env.CLAUDE_CODE_USE_BEDROCK && /^AWS_/.test(k)) ||
    (!!env.CLAUDE_CODE_USE_VERTEX && /^(GOOGLE|GCLOUD|CLOUD_ML|VERTEX)_/.test(k));
  const secret = /TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIAL|PRIVATE|_KEY$|API_?KEY|^AWS_|^AZURE_|^GOOGLE_APPLICATION/i;
  return Object.fromEntries(Object.entries(env).filter(([k]) => keep(k) || !secret.test(k)));
}

export function weeklyOf(msg: SDKMessage): Weekly | null {
  const w = (msg as { rate_limit_info?: { unifiedWindows?: { seven_day?: { utilization?: number; resetsAt?: number } } } }).rate_limit_info?.unifiedWindows?.seven_day;
  if (typeof w?.utilization !== "number") return null;
  return { used: w.utilization, resetsAt: typeof w.resetsAt === "number" ? w.resetsAt * 1000 : null, at: Date.now() };
}

/** A "## Needs you" section with something in it: what a fix run couldn't settle without you (its prompt asks for it). */
export function leftForYou(text: string): boolean {
  const m = /^#{1,3}\s*Needs you\s*$([\s\S]*?)(?=^#{1,3}\s|(?![\s\S]))/im.exec(text);
  return !!m && /\S/.test(m[1]) && !/^\s*(-\s*)?(none|nothing)\.?\s*$/i.test(m[1]);
}

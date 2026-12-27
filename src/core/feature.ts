import type { Options, PermissionResult, SdkPluginConfig, SDKMessage, SDKResultSuccess } from "@anthropic-ai/claude-agent-sdk";
import type { Route } from "./http.ts";
import type { ModelChoice, ModelSettings } from "./models.ts";
import type { StatusInfo, Summary } from "./statuses.ts";
import type { Item, Store, Ticket } from "./store.ts";

/**
 * A feature plugs into the core: its phases, statuses, permission rules, routes and reactions to what a run does.
 * The core never names a feature; a feature names only the core (another feature it reaches through core.feature()).
 * A feature sets only its own statuses and the core's: a move into another feature's status goes through that
 * feature's api (the core throws otherwise). Facts about a status that others need (the work is done, it stopped)
 * are StatusInfo flags, not status names.
 * In Kotlin terms: an interface whose every member is optional, like a Ktor plugin's hooks.
 *
 * A feature is created in two steps: its options (settings, fakes in tests), then `(core) => Feature`,
 * because its hooks need the core and the core needs every feature's phases and statuses.
 */
export type FeatureFactory = (core: Core) => Feature | Promise<Feature>;

export interface Feature {
  name: string;
  /** Features it can't work without: the lab fails to start when one isn't installed. */
  requires?: string[];
  /** Statuses it adds (the core has queued, running, needs_input, needs_decision, done, no_change, failed, interrupted, cancelled). */
  statuses?: Record<string, Partial<StatusInfo>>;
  /** Agent phases it adds (the core has build). */
  phases?: PhaseDef[];
  /** What runs after a build succeeds, in feature order (checks, then review); each passes on with next(). */
  afterBuild?: (ctx: StepContext) => void | Promise<void>;
  /** What it adds to each agent session, built just before the session starts (step 07: the repo's instructions and skills). */
  session?: (run: Run) => SessionAdds | undefined | Promise<SessionAdds | undefined>;
  /** A rule that makes a tool call ask you (with why). The first feature to answer wins; none: the core's rule. */
  decide?: (call: ToolCall) => Decision | undefined;
  /** How a new ticket starts: the first feature to answer wins; none: the request goes straight to the build. */
  begin?: (ticket: Ticket, request: { prompt: string; body: Record<string, unknown> }) => { phase: string; prompt: string } | undefined;
  /** Wording for the home screen, asked only for tickets in a status this feature registers. */
  summary?: (ticket: Ticket) => Summary | undefined;
  /** Fields it adds to a ticket in the API (list, detail, events): its own columns. */
  fields?: (ticket: Ticket) => object;
  /** Fields it adds to one ticket's detail view only. */
  detail?: (ticket: Ticket) => object;
  /** An extra field of the plan's structured output (the visual check): the planner returns it, the plan text shows it. */
  planOutput?: PlanOutputDef;
  routes?: Route[];
  /** Its tables: SQL statements, in order, never edited once shipped (tracked per feature). */
  migrations?: string[];
  /** Its part of a pull request's description, asked when the PR is pushed (ship collects them, in feature order). */
  prBody?: (ticket: Ticket) => PrPart | undefined;
  /** What it tells the reviewers (code and security) about the ticket. For each part, the first feature to give it wins. */
  reviewContext?: (ticket: Ticket) => ReviewContext | undefined;
  /** Files of the audit trail it writes (name → Markdown, or null for none yet). */
  artifacts?: (ticket: Ticket, items: Item[]) => Record<string, string | null>;
  on?: Hooks;
  /** Background work once the server runs (ship: polling pull requests). */
  start?: () => void;
  /** What other features (and tests) may call. Its types go in FeatureApis, so callers get them without importing it. */
  api?: Record<string, (...args: any[]) => any>;
}

/**
 * Each feature's api by its name, for core.feature(). A feature adds its own here, from its own file:
 * `declare module "../../core/feature.ts" { interface FeatureApis { ship: ShipApi } }`. That is a type, not an
 * import: the core still names no feature, and a feature still imports only the core.
 */
export interface FeatureApis {}

/** A feature's own counts carried from run to run (fix rounds, review rounds): its slice of Job.counters. */
export type Counts = Record<string, number>;

/** A feature's part of a pull request's description. */
export interface PrPart {
  /** The description's opening, in place of the ticket's request; the first feature to give one wins (a retro proposal, an issue's Closes line). */
  opening?: string;
  /** A section of its own, after "Decided without you". */
  section?: {
    /** What the notes call it when it fails ("the screenshots"). */
    name: string;
    /** The section ("" for none), made when the PR is pushed. A throw is a note on the ticket, never a failed ship. */
    make: () => Promise<string>;
    /** An open PR's description with the section swapped for a new one ("" removes it), on a later push. */
    replace: (body: string, section: string) => string;
  };
  /** A sentence for the description's footer. */
  footer?: string;
}

/** What the reviewers are told about the ticket, besides the change. */
export interface ReviewContext {
  /** What the change is judged against: the request, the approved spec and plan, and your decisions since (gates). */
  docs?: { request: string; spec?: string; plan: string; decisions?: string[] };
  /** The linked issue as it is now, read when asked (it calls GitHub); "" without one. */
  issue?: () => Promise<string>;
  /** The screens captured before and after the change ("" for none). */
  screens?: string;
  /** The Tests first record (tests written before the build, their before and after results); "" for none. */
  testsFirst?: string;
}

/** A feature's part of the plan: `key` in the plan's output, shown in the plan text through `render`. */
export interface PlanOutputDef {
  key: string;
  /** JSON schema of the value. */
  schema: Record<string, unknown>;
  /** What the planner is told about it. */
  instructions: string;
  /** Markdown appended to the plan text ("" for none). */
  render: (value: unknown) => string;
  /** What the plan check is told to verify about this output. */
  checkInstructions?: string;
}

/** Additions to one agent session. Several features' additions are joined in feature order. */
export interface SessionAdds {
  /** Text for the system prompt (the session's is empty otherwise). */
  instructions?: string;
  /** The instruction files that `instructions` came from, with their sizes (Debug). */
  files?: { path: string; chars: number }[];
  /** Local plugins to load: the only way skills reach a session, since no settings are loaded. */
  plugins?: SdkPluginConfig[];
  /** The skills the session may use, as `plugin:name`. Unlisted ones (the CLI's own) stay hidden. */
  skills?: string[];
  /** The sandbox Bash runs in (the SDK's): commands it allows run without asking. The first feature's wins. */
  sandbox?: Options["sandbox"];
  /** Tools taken out of the phase's own for this session (gates: AskUserQuestion when the planner decides). */
  withoutTools?: string[];
  /** Variables added to the agent's environment (its Bash), on top of the lab's own. */
  env?: Record<string, string>;
  /** Tools added to the phase's own (Skill). */
  tools?: string[];
  /** MCP servers for this session, by name (the session otherwise has none). */
  mcpServers?: NonNullable<Options["mcpServers"]>;
  /** Tools that run without asking (an added MCP server's tools); the core's rule still covers everything else. */
  allowedTools?: string[];
}

/** What a new ticket's creation tells the features: its base branch, and the request as sent (a feature's own fields). */
export interface Created {
  baseBranch: string | null;
  body: Record<string, unknown>;
}

/** What happens, as it happens. Handlers run in feature order. */
export interface Hooks {
  /** A new ticket, before its first run. baseBranch: the branch its worktree started from (null: a detached HEAD). */
  created?: (ticket: Ticket, ctx: Created) => void;
  runStart?: (run: Run) => void;
  message?: (run: Run, msg: SDKMessage) => void;
  /** Before an item of the run is stored: a handler may add to its meta. */
  item?: (run: Run, item: NewItem) => void;
  /** How a tool call was allowed or denied (Debug). */
  decision?: (run: Run, toolUseId: string, how: string) => void;
  /** A moment worth recording: a status with `recorded`, or a step like "plan approved". */
  milestone?: (ticketId: string, name: string) => void;
  /** Every status change, as it's stored (a server restart's: see restarted). */
  status?: (ticket: Ticket, status: string) => void;
  /** A server restart moved the ticket to `status` (its old status's afterRestart), outside setStatus: no event, no milestone, and no `status` hook. */
  restarted?: (ticket: Ticket, status: string) => void;
  /** The ticket came to rest (after its run, or a cancel), after its milestone. */
  settled?: (ticketId: string, status: string) => void;
  /** Cancel on a ticket that waits for you, before it becomes cancelled. */
  cancelling?: (ticketId: string, status: string) => void;
  /** A feature stopped the run (Debug records why). */
  stopped?: (run: Run, why: RunStop) => void;
}

/** Why a feature stopped a run: `text` is the card the ticket shows, `meta` is what Debug records. */
export type RunStop = { text: string; meta: Record<string, unknown> };

/** What the core lends features. */
export interface Core {
  store: Store;
  models: ModelSettings;
  /** Every status, the core's and the features'. */
  statuses: Record<string, StatusInfo>;
  addItem: (ticketId: string, item: NewItem, id?: string) => Item;
  /** Sets one of the core's statuses or the calling feature's own (another feature's throws: ask it through its api). */
  setStatus: (ticketId: string, status: string) => void;
  /** A ticket waiting for you with nothing running, closed into `status` as Mark done closes it; false when it isn't waiting any more. */
  closeResting: (ticketId: string, status: string) => boolean;
  /** A ticket as the API shows it: with every feature's fields. */
  view: (ticket: Ticket) => Ticket & Record<string, unknown>;
  enqueue: (ticketId: string, prompt: string, opts?: JobOptions) => void;
  /** The ticket has spent its cost cap (MAX_TICKET_USD); false when there is no cap. */
  capReached: (ticketId: string) => boolean;
  /** The ticket's choice for a phase; a ticket from before the phase existed gets today's default. */
  modelOf: (ticket: Ticket, phase: string) => ModelChoice;
  /** What is left under the ticket's cost cap (MAX_TICKET_USD) covers one full run in the build's session (MAX_BUILD_BUDGET_USD); true with no cap. */
  buildRunFits: (ticketId: string) => boolean;
  milestone: (ticketId: string, name: string) => void;
  /** Run the after-build steps from the one after `from` (a step that passed later, like the review). */
  continueAfter: (from: string, ctx: Omit<StepContext, "next">) => Promise<void>;
  /** Run the after-build steps starting at the step named `step`. */
  continueAt: (step: string, ctx: Omit<StepContext, "next">) => Promise<void>;
  /** Every feature's files of the audit trail (Feature.artifacts), in feature order. */
  sections: () => NonNullable<Feature["artifacts"]>[];
  /** Every feature's plan output (Feature.planOutput), in feature order. */
  planOutputs: () => PlanOutputDef[];
  /** Every feature's part of the ticket's PR description (Feature.prBody), in feature order. */
  prParts: (ticket: Ticket) => PrPart[];
  /** What the reviewers are told (Feature.reviewContext): each part from the first feature that gives it. */
  reviewContext: (ticket: Ticket) => ReviewContext;
  /** Another feature's api (undefined when it isn't installed), typed by FeatureApis. */
  feature: <N extends keyof FeatureApis>(name: N) => FeatureApis[N] | undefined;
  /** The calling feature's own counts on the job (empty when it has none yet). */
  counters: <T extends Counts = Counts>(job: Pick<Job, "counters">) => Partial<T>;
  /**
   * The job's counters with the calling feature's slice set to `mine`, for the run it queues next. The slices of the
   * after-build steps before it start over (a new round of them follows: a review fix gets fresh check rounds);
   * its own and the later steps' are kept.
   */
  withCounters: (job: Pick<Job, "counters">, mine: Counts) => Job["counters"];
  /** For a model call outside a ticket's run (no tools): a run's guards, the env without secrets, no MCP servers, the per-run budget. */
  callOptions: () => Pick<Options, "env" | "settingSources" | "strictMcpConfig" | "mcpServers" | "maxBudgetUsd">;
}

export type NewItem = { kind: string; text: string; meta: Record<string, unknown> };

export type FixKind = "checks" | "review" | "security" | "ci" | "revision";

export interface JobOptions {
  resume?: boolean;
  /** Its own phase; otherwise the ticket's. */
  phase?: string;
  /** How the Debug tab names the run; otherwise the phase. */
  label?: string;
  /** Run with another phase's model (the last fix round gets the plan's). */
  modelOf?: string;
  /** Run on this model instead of the phase's (a review fix escalated to the strong tier). Wins over modelOf. */
  model?: ModelChoice;
  /** A run fixing what a check or a review found: changing a test asks you. */
  fix?: boolean;
  /** The files a merge of the base branch conflicted in, for the run that resolves them: it may edit these even when they are tests. */
  conflicts?: string[];
  /** A counted fix round, for the Report's first-pass and fix-round numbers. Unset: not one (PR comments, conflicts, your follow-ups). */
  fixKind?: FixKind;
  /** You started it (a reply, an approval, Continue): it runs over the cost cap, with the phase's full budget. */
  byYou?: boolean;
  /** Each feature's counts (by feature name), from core.withCounters. Reset when you start a run. */
  counters?: Record<string, Counts>;
}

export interface Job extends JobOptions {
  ticketId: string;
  prompt: string;
  counters: Record<string, Counts>;
}

export interface PhaseDef {
  name: string;
  /** What the page calls it on the steps track, when that isn't its name capitalised ("Plan check"). */
  label?: string;
  /** Where it comes in a ticket's flow (spec 10, plan 20, build 30, review 40): the order of the model pickers. */
  order: number;
  tools: string[];
  /** Its default tier and effort (TIER_<NAME> overrides them). */
  model: { tier: string; effort: string };
  /** For tickets from before the phase existed: use this phase's model. */
  modelFallback?: string;
  /** Its turn limit, when lower than MAX_TURNS: a reader that needs more is lost, not thorough. */
  maxTurns?: number;
  /** Ends in structured output (a document, findings). */
  schema?: Record<string, unknown> | (() => Record<string, unknown>);
  /** A session of its own on the side: the ticket's session (which fix runs resume) stays the build's. */
  ownSession?: boolean;
  /** Its status while it runs (default running) and when it fails (default failed). */
  running?: string;
  failed?: string;
  /** A success ends in this instead of "Completed." and done (gates, review). */
  onSuccess?: (run: Run, msg: SDKResultSuccess) => void | Promise<void>;
}

/** One agent run, as hooks and phases see it. */
export interface Run {
  ticket: Ticket;
  job: Job;
  phase: PhaseDef;
  /** A new session, not a resumed one. */
  fresh: boolean;
  model: { tier: string; effort: string; model: string };
  /** What the session had cost before this run (total_cost_usd counts the whole session). */
  sessionCostBefore: number;
  signal: AbortSignal;
  /** Stops the run at once. The cost so far still counts, the run ends at Decision needed with `why.text` as its card, and nothing that follows a success runs. Accepted once per run, and ignored after a cancel. */
  stop: (why: RunStop) => void;
  /** What the session was given (Debug), set just before it starts. */
  loaded?: Loaded;
}

/** What one run loaded: instruction files, the lab's prompt, and each feature's added instructions (sizes in characters). */
export type Loaded = {
  files: { path: string; chars: number }[];
  promptChars: number;
  added: { feature: string; chars: number }[];
};

export interface StepContext {
  ticket: Ticket;
  job: Job;
  signal: AbortSignal;
  /** Pass on to the next step; after the last one the ticket is done. */
  next: () => Promise<void>;
}

export interface ToolCall {
  tool: string;
  input: Record<string, unknown>;
  ticket: Ticket;
  job: Job;
}

/**
 * Ask you, with why (shown on the request; "" for none). `how` names it in the Debug tab. A feature can't allow:
 * allowing before the core's rule would skip it (.git, paths outside the worktree).
 */
export type Decision = { ask: string; how: string } | { deny: string; how: string };

export type { PermissionResult };

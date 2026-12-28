import type { ZodType } from "zod";
import type { NewItem } from "./feature.ts";
import type { AgentSandbox } from "./sandbox.ts";

// What the lab asks of a coding agent, in the lab's own words. Each agent has an adapter (src/agents/<name>) that turns
// this into its vendor's calls and back; nothing else knows a vendor's SDK, tool names or messages.

/** What a phase lets its agent do. The adapter offers its agent's own tools for these, and no others. */
export type Ability = "read" | "change" | "run" | "question";

/**
 * One thing an agent wants to do. Rules judge `type` and its fields. `tool` and `input` are the agent's own words for it:
 * shown to you and kept on record, never judged. A path is absolute or relative to the worktree; none means the adapter
 * couldn't tell, so the lab asks. `other` is whatever the adapter can't classify: that always asks.
 */
export type Action = { tool: string; input: Record<string, unknown> } & (
  | { type: "read"; how: "file" | "search" | "names"; path?: string }
  /** edit: `from` becomes `to` (everywhere with `all`); write: the whole file becomes `content`; other: a change it can't show. */
  | { type: "change"; how: "edit" | "write" | "other"; path?: string; from?: unknown; to?: unknown; all?: boolean; content?: unknown }
  /** sandboxed: it runs in the session's sandbox, when it has one; false: it asks to leave it. */
  | { type: "run"; command: string; sandboxed: boolean }
  /** `input.questions`: a list of { question, header, options: { label, description }[], multiSelect }. */
  | { type: "question" }
  | { type: "other" }
);

/** The lab's answer to an action. answers: to a question, by the question's text. */
export type Ruling = { allow: true; answers?: Record<string, string> } | { allow: false; message: string };

export type Usage = { input: number; output: number; cacheRead: number; cacheWrite: number };

/** How a run ended. */
export interface AgentResult {
  type: "result";
  stop: "finished" | "turns" | "budget" | "cancelled" | "failed";
  /** The agent's last words. */
  text: string;
  /** The answer in the phase's schema, when it has one. */
  output?: unknown;
  /** This run's own cost, never the session's: an adapter whose agent reports session totals takes off `resume.costUsd`. */
  costUsd: number;
  turns: number;
  usage: Usage;
  /** The agent's own word for how it ended, and its errors. */
  detail: string;
  errors: string[];
  ms?: number;
  apiMs?: number;
}

/** What an agent does, as it does it. parent: the action whose subagent did this. */
export type AgentEvent =
  /** The session's id, when it's first known and whenever it changes. */
  | { type: "session"; id: string }
  /** What the session can use, once (Debug). */
  | { type: "started"; session: string; model?: string; tools: string[]; skills?: string[]; commands?: string[]; servers: string[] }
  /** Streamed text, for the live view only: the whole text follows as `text`. */
  | { type: "delta"; kind: "assistant" | "thinking"; text: string }
  | { type: "text"; kind: "assistant" | "thinking"; text: string; parent: string | null }
  | { type: "action"; id: string; action: Action; parent: string | null }
  | { type: "actionResult"; id: string; text: string; isError: boolean; parent: string | null; agent?: { durationMs?: number; tokens?: number; toolCalls?: number } }
  /** The plan's 7-day window: share used (0-1) and when it resets (epoch ms). */
  | { type: "quota"; used: number; resetsAt: number | null }
  | AgentResult;

type Block = { type: "text"; text: string } | { type: "image"; data: string; mimeType: string };

/** A tool of the lab's own that a feature gives a session. It runs in the lab's process, without asking. */
export interface LabTool {
  name: string;
  description: string;
  input: Record<string, ZodType>;
  run: (args: any) => Promise<{ content: Block[] }>;
}

export interface AgentRequest {
  prompt: string;
  model: string;
  effort: string;
  abilities: Ability[];
  maxTurns: number;
  maxBudgetUsd: number;
  signal: AbortSignal;
  /** The worktree. None: a call outside a ticket, with no abilities. */
  cwd?: string;
  /** Go on in this session, and what it has cost so far. */
  resume?: { session: string; costUsd: number };
  /** The system prompt. */
  instructions?: string;
  /** Skills by name, and the folders they are in. */
  skills?: { names: string[]; folders: string[] };
  /** The lab's own tools, by server name. */
  labTools?: Record<string, LabTool[]>;
  /** Where commands run. None: every command asks. */
  sandbox?: AgentSandbox;
  /** Added to the agent's environment, which never has the lab's secrets (see withoutSecrets). */
  env?: Record<string, string>;
  /** The answer's JSON schema. */
  schema?: Record<string, unknown>;
  /** When `model` is overloaded. */
  fallbackModel?: string;
  /** The lab's rules and you. The action happens only on `allow`; without `rule`, none does. note: why the agent's own check flagged it. */
  rule?: (action: Action, call: { id: string; signal: AbortSignal; note?: string }) => Promise<Ruling>;
}

/** A run's events; the last is its result. Leaving the loop ends the agent. interrupt: end soon, with a result that has the cost so far. */
export type AgentRun = AsyncIterable<AgentEvent> & { interrupt?: () => Promise<void> };

/** What an adapter can promise. A phase that needs one it lacks doesn't run on it. */
export const CAPABILITIES = {
  asks: "ask the lab before each change and command",
  readonly: "be kept from changing files",
  sandbox: "run its commands in the lab's sandbox",
  question: "ask you questions",
  typed: "answer in a set format",
  resume: "go on with an earlier session",
};
export type Capability = keyof typeof CAPABILITIES;

export interface Agent {
  /** Its name in settings and on a ticket's session. */
  name: string;
  /** Its name in messages. */
  label: string;
  can: Capability[];
  /** The only phases it is for, by name; none: any it can be held to. */
  phases?: string[];
  /** Why it can't run now (not installed, not signed in), and what to do about it; null: it can. */
  ready?: () => string | null;
  /** The model it runs on, when the ticket's choice (a tier's model) isn't one of its own. */
  model?: () => string;
  start: (request: AgentRequest) => AgentRun;
}

/** What a phase needs that the agent can't promise, in words; empty when it can run it. */
export function lacks(agent: Pick<Agent, "can">, phase: { abilities: Ability[]; schema?: unknown; ownSession?: boolean }): string[] {
  const has = (a: Ability) => phase.abilities.includes(a);
  const acts = has("change") || has("run");
  const needs: Capability[] = [
    acts ? "asks" : "readonly",
    ...(has("run") ? ["sandbox" as const] : []),
    ...(has("question") ? ["question" as const] : []),
    ...(phase.schema ? ["typed" as const] : []),
    ...(phase.ownSession ? [] : ["resume" as const]),
  ];
  return needs.filter((n) => !agent.can.includes(n)).map((n) => CAPABILITIES[n]);
}

/** Why a phase can't run on the agent, in words; null: it can. */
export function refusal(agent: Agent, phase: { name: string } & Parameters<typeof lacks>[1]): string | null {
  const missing = lacks(agent, phase);
  if (missing.length) return `it can't ${missing.join(", or ")}`;
  return agent.phases && !agent.phases.includes(phase.name) ? `the lab uses it for ${agent.phases.join(" and ")} only` : null;
}

/** The setting that chooses a phase's agent. */
export const agentSetting = (phase: string): string => `AGENT_${phase.toUpperCase()}`;

/** The phase's agent: the one AGENT_<PHASE> names, else the first. Throws when there is none by that name, or it can't be held to what the phase needs. */
export function agentFor(agents: Agent[], env: Record<string, string | undefined>, phase: { name: string } & Parameters<typeof lacks>[1]): Agent {
  const chosen = env[agentSetting(phase.name)]?.trim();
  const agent = chosen ? agents.find((a) => a.name === chosen) : agents[0];
  const where = chosen ? `${agentSetting(phase.name)}: ` : "";
  if (!agent) throw new Error(`${where}there is no agent "${chosen}"; choose one of ${agents.map((a) => a.name).join(", ")}`);
  const why = refusal(agent, phase);
  if (why) throw new Error(`${where}${agent.label} can't run the ${phase.name} phase: ${why}.`);
  return agent;
}

/** One answer from the model, outside a ticket's run: no abilities. Throws without one. */
export async function askModel(agent: Agent, request: Omit<AgentRequest, "abilities" | "signal">): Promise<{ output: unknown; costUsd: number }> {
  for await (const ev of agent.start({ ...request, abilities: [], signal: new AbortController().signal })) {
    if (ev.type !== "result") continue;
    if (ev.stop !== "finished") throw new Error(`the model ended with ${ev.detail}`); // now: reading on, the agent throws its own error
    return { output: ev.output, costUsd: ev.costUsd };
  }
  throw new Error("the model returned no result");
}

/**
 * The server's environment without what looks like someone's secret (GH_TOKEN, cloud keys, passwords): the agent's
 * commands inherit the session's env, and a sandboxed command runs without asking. keep: what the adapter's own agent
 * signs in with.
 * shortcut: names only; a secret in a variable named like a setting (DATABASE_URL) still passes. Allowlist if that matters.
 */
export function withoutSecrets(env: NodeJS.ProcessEnv, keep: (name: string) => boolean = () => false): NodeJS.ProcessEnv {
  const secret = /TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIAL|PRIVATE|_KEY$|API_?KEY|^AWS_|^AZURE_|^GOOGLE_APPLICATION/i;
  return Object.fromEntries(Object.entries(env).filter(([k]) => keep(k) || !secret.test(k)));
}

/** Dollars without the noise of adding and subtracting them (0.03 - 0.01 is 0.019999999999999997). */
export const usd = (n: number): number => Math.round(n * 1e9) / 1e9;

/** The stored item an event becomes, if any. sessionCostUsd: a result's card shows what its session has cost. */
export function toItem(ev: AgentEvent, sessionCostUsd = 0): NewItem | null {
  switch (ev.type) {
    case "text":
      return { kind: ev.kind, text: ev.text, meta: {} };
    case "action": // a question shows up as a request item instead
      return ev.action.type === "question" ? null : { kind: "tool", text: describe(ev.action), meta: { tool: ev.action.tool, input: ev.action.input, toolUseId: ev.id, parentToolUseId: ev.parent } };
    case "actionResult": // for the Debug tab, cut: a read of a big file would fill the database
      return {
        kind: "tool_result",
        text: ev.text.length > 8000 ? `${ev.text.slice(0, 8000)}\n[cut: ${ev.text.length} characters in all]` : ev.text,
        meta: { toolUseId: ev.id, isError: ev.isError, parentToolUseId: ev.parent, ...(ev.agent && { agent: ev.agent }) },
      };
    case "result": {
      const meta = { costUsd: sessionCostUsd, turns: ev.turns };
      return ev.stop === "finished"
        ? { kind: "result", text: "Completed.", meta } // its text repeats the last assistant text, which is already shown
        : { kind: "error", text: `${ev.detail}: ${ev.errors.join("; ") || "no details"}`, meta };
    }
    default:
      return null;
  }
}

/** An action in a line, for a request or the conversation. */
export function describe({ type, tool, input }: Action): string {
  if (type === "question") {
    const qs = Array.isArray(input.questions) ? input.questions : [];
    return qs.map((q: any) => q?.question).filter(Boolean).join(" / ") || "The agent has a question";
  }
  const detail = input.command ?? input.file_path ?? input.pattern ?? input.path ?? "";
  return detail ? `${tool}: ${String(detail).slice(0, 200)}` : tool;
}

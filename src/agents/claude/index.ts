import path from "node:path";
import { createSdkMcpServer, query as sdkQuery, tool, type Options, type SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { type Ability, type Action, type Agent, type AgentEvent, type AgentRequest, type AgentResult, type AgentRun, usd, withoutSecrets } from "../../core/agent.ts";
import type { AgentSandbox } from "../../core/sandbox.ts";

// Claude Code, through its own SDK. The only place that knows the SDK, its messages and Claude's tool names.

/** Same shape as the SDK's query(); tests pass a fake. */
export type QueryFn = (args: { prompt: string; options: Options }) => AsyncIterable<SDKMessage>;

/** Claude's tools for each ability. Anything else does not exist for the session (the SDK `tools` option). */
const TOOLS: Record<Ability, string[]> = { read: ["Read", "Glob", "Grep"], change: ["Edit", "Write"], run: ["Bash"], question: ["AskUserQuestion"] };
export const claudeTools = (abilities: Ability[]): string[] => abilities.flatMap((a) => TOOLS[a]);

/** Claude Code as the lab's agent. query: a fake's, in tests. */
export function claude(query: QueryFn = sdkQuery): Agent {
  return {
    name: "claude",
    label: "Claude",
    can: ["asks", "readonly", "sandbox", "question", "typed", "resume"],
    start(request) {
      const messages = query({ prompt: request.prompt, options: claudeOptions(request) });
      let interrupted = false;
      const run: AgentRun = { [Symbol.asyncIterator]: () => events(messages, request.resume?.costUsd ?? 0, () => interrupted) };
      const interrupt = (messages as { interrupt?: () => Promise<void> }).interrupt;
      if (interrupt) run.interrupt = () => ((interrupted = true), interrupt.call(messages));
      return run;
    },
  };
}

export function claudeOptions(r: AgentRequest): Options {
  const abortController = new AbortController();
  if (r.signal.aborted) abortController.abort();
  else r.signal.addEventListener("abort", () => abortController.abort(), { once: true });
  const labTools = Object.entries(r.labTools ?? {});
  return {
    cwd: r.cwd,
    model: r.model,
    effort: r.effort as Options["effort"],
    resume: r.resume?.session,
    tools: [...claudeTools(r.abilities), ...(r.skills ? ["Skill"] : [])],
    ...(r.instructions && { systemPrompt: r.instructions }),
    ...(r.skills && { skills: r.skills.names, plugins: r.skills.folders.map((p) => ({ type: "local" as const, path: p })) }),
    // Bash in a sandbox: what it may do runs without asking; a command that leaves it still asks you.
    ...(r.sandbox && { sandbox: claudeSandbox(r.sandbox) }),
    // The SDK's env replaces the process's whole environment, so ours goes on top of it. No background tasks:
    // the session ends with the agent's turn, so a backgrounded check never reports back and the run is lost.
    env: { ...agentEnv(process.env), ...r.env, CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: "1" },
    permissionMode: "default",
    // No user/project settings: their allow-rules would be checked before canUseTool and skip our gate.
    settingSources: [],
    // No Co-Authored-By trailer or PR footer: many repos forbid them, and a review that catches one costs a history rewrite.
    settings: { attribution: { commit: "", pr: "" } },
    // Only the MCP servers we pass (none). Without this the session also gets the account's claude.ai
    // connectors (mail, drive...): more tools to approve by mistake, and ~60k extra tokens of context.
    strictMcpConfig: true,
    mcpServers: Object.fromEntries(labTools.map(([name, tools]) => [name, createSdkMcpServer({ name, tools: tools.map((t) => tool(t.name, t.description, t.input as any, t.run)) })])),
    ...(labTools.length && { allowedTools: labTools.flatMap(([name, tools]) => tools.map((t) => `mcp__${name}__${t.name}`)) }),
    outputFormat: r.schema && { type: "json_schema", schema: r.schema },
    canUseTool: async (name, input, { signal, toolUseID, decisionReason }) => {
      const ruling = await (r.rule?.(toAction(name, input), { id: toolUseID, signal, note: decisionReason }) ?? { allow: false as const, message: "This call has no tools." });
      if (!ruling.allow) return { behavior: "deny", message: ruling.message };
      // The question tool expects its answers added to its input, by the exact question text.
      return ruling.answers ? { behavior: "allow", updatedInput: { ...input, answers: ruling.answers } } : { behavior: "allow" };
    },
    includePartialMessages: true,
    maxTurns: r.maxTurns,
    ...(r.fallbackModel && { fallbackModel: r.fallbackModel }),
    maxBudgetUsd: r.maxBudgetUsd,
    abortController,
  };
}

/** What Claude Code signs in with stays: ANTHROPIC_*, CLAUDE_*; AWS_* with Bedrock, Google's with Vertex. */
export const agentEnv = (env: NodeJS.ProcessEnv): NodeJS.ProcessEnv =>
  withoutSecrets(env, (k) =>
    /^(ANTHROPIC|CLAUDE)_/.test(k) ||
    (!!env.CLAUDE_CODE_USE_BEDROCK && /^AWS_/.test(k)) ||
    (!!env.CLAUDE_CODE_USE_VERTEX && /^(GOOGLE|GCLOUD|CLOUD_ML|VERTEX)_/.test(k)));

/** The lab's sandbox policy as the SDK's own sandbox settings. */
export function claudeSandbox(p: AgentSandbox): NonNullable<Options["sandbox"]> {
  return {
    enabled: true,
    failIfUnavailable: true, // no sandbox on this machine: the run fails instead of running commands unsandboxed
    autoAllowBashIfSandboxed: true,
    allowUnsandboxedCommands: p.unsandboxed,
    // allowLocalBinding, as the checks have it: Gradle's file locks and test servers listen on localhost.
    network: { strictAllowlist: true, allowedDomains: p.allowedDomains, allowLocalBinding: true },
    filesystem: { denyRead: p.denyRead, allowRead: p.allowRead, ...(p.allowWrite.length && { allowWrite: p.allowWrite }), denyWrite: p.denyWrite },
    credentials: { preset: "standard" },
  };
}

/** A tool call in the lab's words. A tool not listed here is `other`, which asks. */
export function toAction(name: string, input: Record<string, unknown>): Action {
  const call = { tool: name, input };
  const file = (field: string) => (typeof input[field] === "string" ? { path: input[field] } : {});
  switch (name) {
    case "Read": return { ...call, type: "read", how: "file", ...file("file_path") };
    case "Grep": return { ...call, type: "read", how: "search", ...(input.path === undefined ? { path: "." } : file("path")) }; // the default is cwd, the worktree
    case "Glob": return { ...call, type: "read", how: "names", ...(input.path === undefined ? { path: globRoot(input.pattern) } : file("path")) };
    case "Edit": return { ...call, type: "change", how: "edit", ...file("file_path"), from: input.old_string, to: input.new_string, all: !!input.replace_all };
    case "Write": return { ...call, type: "change", how: "write", ...file("file_path"), content: input.content };
    case "NotebookEdit": return { ...call, type: "change", how: "other", ...file("notebook_path") };
    case "Bash": return { ...call, type: "run", command: String(input.command), sandboxed: input.dangerouslyDisableSandbox !== true };
    case "AskUserQuestion": return { ...call, type: "question" };
    default: return { ...call, type: "other" };
  }
}

/** Where a Glob without a path searches: cwd, or for an absolute pattern the folders it starts with. */
function globRoot(pattern: unknown): string {
  if (typeof pattern !== "string" || !path.isAbsolute(pattern)) return ".";
  const fixed = pattern.split(/[*?[{]/)[0];
  return fixed.endsWith(path.sep) ? fixed : path.dirname(fixed);
}

async function* events(messages: AsyncIterable<SDKMessage>, costBefore: number, interrupted: () => boolean): AsyncGenerator<AgentEvent> {
  let session = "";
  for await (const msg of messages) {
    if ("session_id" in msg && msg.session_id && msg.session_id !== session) yield { type: "session", id: (session = msg.session_id) };
    for (const ev of toEvents(msg, costBefore)) yield ev.type === "result" && ev.stop === "failed" && interrupted() ? { ...ev, stop: "cancelled" } : ev;
  }
}

const STOPS: Record<string, AgentResult["stop"]> = { success: "finished", error_max_turns: "turns", error_max_budget_usd: "budget" };

/** What one SDK message says, in the lab's events. costBefore: total_cost_usd counts the whole session; the run's own is what it added. */
export function toEvents(msg: SDKMessage, costBefore = 0): AgentEvent[] {
  const parent: string | null = (msg as any).parent_tool_use_id ?? null;
  if (msg.type === "system" && msg.subtype === "init")
    return [{ type: "started", session: msg.session_id, model: msg.model, tools: msg.tools, skills: msg.skills, commands: msg.slash_commands, servers: (msg.mcp_servers ?? []).map((s) => s.name) }];
  if (msg.type === "stream_event") {
    const { type, delta } = msg.event as any;
    if (type !== "content_block_delta") return [];
    if (delta?.type === "text_delta") return [{ type: "delta", kind: "assistant", text: delta.text }];
    return delta?.type === "thinking_delta" ? [{ type: "delta", kind: "thinking", text: delta.thinking }] : [];
  }
  if (msg.type === "assistant")
    return (msg.message.content as any[]).flatMap((b): AgentEvent[] => {
      if (b.type === "text" && b.text) return [{ type: "text", kind: "assistant", text: b.text, parent }];
      if (b.type === "thinking" && b.thinking) return [{ type: "text", kind: "thinking", text: b.thinking, parent }];
      // StructuredOutput is the result's output, not something the agent does.
      return b.type === "tool_use" && b.name !== "StructuredOutput" ? [{ type: "action", id: b.id, action: toAction(b.name, b.input ?? {}), parent }] : [];
    });
  if (msg.type === "user" && Array.isArray(msg.message.content)) {
    const stats = (msg as any).tool_use_result;
    const agent = stats && typeof stats === "object" && ("totalDurationMs" in stats || "totalTokens" in stats || "totalToolUseCount" in stats)
      ? { durationMs: stats.totalDurationMs, tokens: stats.totalTokens, toolCalls: stats.totalToolUseCount }
      : undefined;
    return (msg.message.content as any[]).filter((b) => b.type === "tool_result").map((b) => ({
      type: "actionResult",
      id: b.tool_use_id,
      text: typeof b.content === "string" ? b.content : Array.isArray(b.content) ? b.content.map((c: any) => (c.type === "text" ? c.text : `[${c.type}]`)).join("\n") : "",
      isError: !!b.is_error,
      parent,
      ...(agent && { agent }),
    }));
  }
  if (msg.type === "rate_limit_event") {
    // The 7-day window sits in `unifiedWindows`, which the SDK's type doesn't list.
    const w = (msg as { rate_limit_info?: { unifiedWindows?: { seven_day?: { utilization?: number; resetsAt?: number } } } }).rate_limit_info?.unifiedWindows?.seven_day;
    return typeof w?.utilization === "number" ? [{ type: "quota", used: w.utilization, resetsAt: typeof w.resetsAt === "number" ? w.resetsAt * 1000 : null }] : [];
  }
  if (msg.type === "result") {
    const u = msg.usage as any;
    return [{
      type: "result",
      stop: STOPS[msg.subtype] ?? "failed",
      text: msg.subtype === "success" ? msg.result : "",
      ...(msg.subtype === "success" && { output: msg.structured_output }),
      // Never below zero: a failed resume reports $0 for the session.
      costUsd: usd(Math.max(0, (msg.total_cost_usd ?? 0) - costBefore)),
      turns: msg.num_turns,
      usage: { input: u?.input_tokens ?? 0, output: u?.output_tokens ?? 0, cacheRead: u?.cache_read_input_tokens ?? 0, cacheWrite: u?.cache_creation_input_tokens ?? 0 },
      detail: msg.subtype,
      errors: "errors" in msg ? msg.errors ?? [] : [],
      ms: msg.duration_ms,
      apiMs: msg.duration_api_ms,
    }];
  }
  return [];
}

import type { ChildProcess } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import type { Ability, Action, Agent, AgentEvent, AgentRequest, AgentResult, AgentRun, Usage } from "../../core/agent.ts";
import { usd } from "../../core/agent.ts";
import { rpc, RpcError } from "./rpc.ts";
import { answerSchema, SERVER, SUBMIT, type ToolsConfig } from "./tools.ts";

// Any agent that speaks the Agent Client Protocol (agentclientprotocol.com), for phases that only read. ACP agents may
// ask before they act but don't have to, so what holds one is around it: the vendor's `launch` puts the whole process in
// a sandbox that can't write the worktree. The lab's own tools read the repository and take the typed answer.

/** Dollars per million tokens. */
export interface Price { input: number; cached: number; cacheWrite: number; output: number }

/** What one vendor adds to the protocol. */
export interface Vendor {
  name: string;
  label: string;
  phases: string[];
  /** Why it can't run now, and what to do about it; null: it can. */
  ready: () => string | null;
  /** The model it runs on now. */
  model: () => string;
  /** None: the lab can't hold a run to its budget, so it doesn't start one. */
  price: (model: string) => Price | undefined;
  /** What to do when it says it isn't signed in. */
  signIn: () => string;
  /** Starts the agent, in the lab's sandbox. dir: the run's own folder, the only one of the lab's it may write; worktree: read only. */
  launch: (run: { dir: string; cwd: string; worktree: string }) => ChildProcess;
}

/** How often one run is asked again: after a refused action ended its turn, or without a valid answer. */
const MAX_NUDGES = 3;
/** How long a cancelled agent has to end its turn, with what it spent, before it is killed. */
const GRACE_MS = 5_000;
/** How long its process has to go before it is killed outright; the jail's own grace is 2 seconds. */
const EXIT_MS = 5_000;
const MAX_ANSWER = 5_000_000;
const AUTH_REQUIRED = -32000;

export function acp(v: Vendor): Agent {
  return {
    name: v.name,
    label: v.label,
    can: ["readonly", "typed"],
    phases: v.phases,
    ready: () => v.ready() ?? (v.price(v.model()) ? null : `The lab has no price for ${v.model()}, so it can't hold ${v.label} to a budget.`),
    model: v.model,
    start(request) {
      const out = new PassThrough({ objectMode: true });
      const s = session(v, request, (ev) => void (out.destroyed || out.write(ev)));
      void s.done.then((result) => out.destroyed || out.end(result));
      const run: AgentRun = {
        // Leaving the loop ends the agent, whatever it was doing.
        [Symbol.asyncIterator]: async function* () { try { yield* out as AsyncIterable<AgentEvent>; } finally { s.kill(); } },
        interrupt: async () => s.stop("cancelled"),
      };
      return run;
    },
  };
}

function session(v: Vendor, r: AgentRequest, emit: (ev: AgentEvent) => void) {
  const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "lab-agent-")));
  // An empty folder of its own, not the worktree: an agent reads instructions and settings from where it runs, and the
  // worktree's are part of the change under review.
  const cwd = path.join(dir, "cwd");
  const out = path.join(dir, "answer.json");
  const started = Date.now();
  let child: ChildProcess | undefined;
  let gone = false;
  let id = "";
  let peer: ReturnType<typeof rpc> | undefined;
  let why: "budget" | "turns" | "cancelled" | null = null; // the lab ended it
  let lastText = "";
  let turns = 0;
  let grace: ReturnType<typeof setTimeout> | undefined;

  const price = v.price(r.model);
  const usage: Usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  let spent = 0; // the finished prompts, as the agent counted them
  let guess = 0; // the prompt under way, see `spend`
  let context = 0;

  let hard: ReturnType<typeof setTimeout> | undefined;
  const kill = () => {
    if (!child?.pid || gone) return;
    child.kill("SIGTERM");
    hard ??= setTimeout(() => child!.kill("SIGKILL"), EXIT_MS);
  };
  function stop(reason: NonNullable<typeof why>): void {
    if (why) return;
    why = reason;
    if (id) peer?.notify("session/cancel", { sessionId: id });
    else kill();
    grace = setTimeout(kill, GRACE_MS);
  }
  const abort = () => ((why ??= "cancelled"), kill());

  /**
   * One model call's tokens in all, the only count there is before the turn ends. What the call before had is priced as
   * cached, the rest as new input.
   * shortcut: its output is priced as input until the turn's own count comes, so a run can pass its budget by that
   * difference; if it matters, have the agent report output per call.
   */
  function spend(tokens: number): void {
    guess += (Math.min(context, tokens) * price!.cached + Math.max(0, tokens - context) * price!.input) / 1e6;
    context = tokens;
    turns++;
    if (spent + guess > r.maxBudgetUsd) stop("budget");
    else if (turns >= r.maxTurns) stop("turns");
  }
  /** A prompt ended: its real count replaces the guess. A cancelled one may not have all of it, so never less than guessed. */
  function settle(u: any): void {
    if (!why && !guess && typeof u?.inputTokens !== "number") throw new Error(`${v.label} didn't say how many tokens it used, so the lab can't hold it to a budget.`);
    const n = (x: unknown) => (typeof x === "number" ? x : 0);
    const t = { input: n(u?.inputTokens), cacheRead: n(u?.cachedReadTokens), cacheWrite: n(u?.cachedWriteTokens), output: n(u?.outputTokens) };
    for (const k of Object.keys(t) as (keyof Usage)[]) usage[k] += t[k];
    const cost = (t.input * price!.input + t.cacheRead * price!.cached + t.cacheWrite * price!.cacheWrite + t.output * price!.output) / 1e6;
    spent += why ? Math.max(cost, guess) : cost || guess;
    guess = 0;
  }

  // Streamed words are shown as they come; the whole text follows when something else does.
  let words: { kind: "assistant" | "thinking"; text: string } | null = null;
  function flush(): void {
    if (words?.text.trim()) {
      emit({ type: "text", ...words, parent: null });
      if (words.kind === "assistant") lastText = words.text;
    }
    words = null;
  }
  const hidden = new Set<string>(); // submit_result: the result's answer, not something the agent does
  const shown = new Map<string, Action>();
  let refused: string[] = [];

  function show(call: any): Action {
    const known = shown.get(call.toolCallId);
    if (known) return known;
    const action = toAction(call);
    shown.set(call.toolCallId, action);
    emit({ type: "action", id: call.toolCallId, action, parent: null });
    return action;
  }
  function finish(callId: string, text: string, isError: boolean): void {
    if (!shown.has(callId) || hidden.has(callId)) return;
    hidden.add(callId); // once
    emit({ type: "actionResult", id: callId, text, isError, parent: null });
  }

  function update(u: any): void {
    const kind = { agent_message_chunk: "assistant", agent_thought_chunk: "thinking" }[u.sessionUpdate as string] as "assistant" | "thinking" | undefined;
    if (kind) {
      if (typeof u.content?.text !== "string") return;
      if (words?.kind !== kind) flush();
      words = { kind, text: (words?.text ?? "") + u.content.text };
      return emit({ type: "delta", kind, text: u.content.text });
    }
    if (u.sessionUpdate === "usage_update") return void (typeof u.used === "number" && spend(u.used));
    if (u.sessionUpdate !== "tool_call" && u.sessionUpdate !== "tool_call_update") return;
    flush();
    if (u.rawInput?.server === SERVER && u.rawInput.tool === SUBMIT) hidden.add(u.toolCallId);
    if (hidden.has(u.toolCallId)) return;
    if (u.sessionUpdate === "tool_call") show(u);
    if (u.status === "completed" || u.status === "failed") finish(u.toolCallId, output(u), u.status === "failed" || !!u.rawOutput?.result?.isError);
  }

  /** The agent asks first. What the phase has no ability for is refused here, whatever a rule would say. */
  async function permission({ toolCall, options }: any) {
    flush();
    const action = show(toolCall);
    const needs: Record<Action["type"], Ability | null> = { read: "read", change: "change", run: "run", question: "question", other: null };
    const need = needs[action.type];
    const ruling = why || (need && !r.abilities.includes(need))
      ? { allow: false as const, message: "This run can only read: it can't change files or run commands." }
      : await (r.rule?.(action, { id: toolCall.toolCallId, signal: r.signal }) ?? { allow: false as const, message: "Not allowed." });
    // Once, never "always": every action is judged on its own.
    const pick = options.find((o: any) => o.kind === (ruling.allow ? "allow_once" : "reject_once"));
    if (!ruling.allow) {
      refused.push(ruling.message);
      finish(toolCall.toolCallId, ruling.message, true);
    }
    return { outcome: pick ? { outcome: "selected", optionId: pick.optionId } : { outcome: "cancelled" } };
  }

  async function drive(): Promise<Pick<AgentResult, "stop" | "detail"> & { errors?: string[]; output?: unknown }> {
    if (!price) throw new Error(`The lab has no price for ${r.model}.`);
    fs.mkdirSync(cwd);
    const config = path.join(dir, "tools.json");
    fs.writeFileSync(config, JSON.stringify({ root: r.cwd!, schema: r.schema, out } satisfies ToolsConfig));
    const c = (child = v.launch({ dir, cwd, worktree: r.cwd! }));
    c.on("exit", () => ((gone = true), clearTimeout(hard)));
    let stderr = "";
    child.stderr!.on("data", (d) => (stderr = (stderr + d).slice(-2000)));
    peer = rpc(child.stdout!, child.stdin!, (method, params) => {
      if (method === "session/update") return update(params.update);
      if (method === "session/request_permission") return permission(params);
      throw new RpcError(`The lab has no ${method}`, -32601); // no files, no terminals: we said so in initialize
    });
    child.on("error", (e) => peer!.close(e));
    // exit, not close: a program it left behind can hold its output open for ever. A moment for its last words.
    c.on("exit", (code) => setTimeout(() => {
      peer!.close(new Error(`${v.label} ended by itself (exit ${code})${stderr.trim() ? `: ${stderr.trim()}` : ""}`));
      c.stdout!.destroy();
      c.stderr!.destroy();
    }, 200));

    const init = await peer.request("initialize", { protocolVersion: 1, clientInfo: { name: "lab", version: "1" }, clientCapabilities: {} });
    if (init.protocolVersion !== 1) throw new Error(`${v.label} speaks version ${init.protocolVersion} of the Agent Client Protocol; the lab knows version 1.`);
    const tools = path.join(import.meta.dirname, "tools.ts");
    const s = await peer.request("session/new", { cwd, mcpServers: [{ name: SERVER, command: process.execPath, args: [tools, config], env: [] }] });
    id = s.sessionId;
    emit({ type: "session", id });
    emit({ type: "started", session: id, model: r.model, tools: ["list_files", "read_file", "search", ...(r.schema ? [SUBMIT] : [])], servers: [SERVER] });
    // By category, the protocol's own names; the ids are the vendor's.
    for (const [category, value] of [["model", r.model], ["thought_level", r.effort]]) {
      const option = s.configOptions?.find((o: any) => o.category === category);
      const has = (option?.options ?? []).flatMap((o: any) => (o.options ?? [o]).map((x: any) => x.value));
      if (!has.includes(value)) throw new Error(`${v.label} doesn't offer ${category === "model" ? "the model" : "the effort"} "${value}" on your account. It offers: ${has.join(", ") || "none"}.`);
      const now = await peer.request("session/set_config_option", { sessionId: id, configId: option.id, value });
      s.configOptions = now?.configOptions ?? s.configOptions; // the efforts can differ per model
    }

    let prompt = [r.instructions, r.prompt, note(r)].filter(Boolean).join("\n\n");
    for (let nudges = 0; ; nudges++) {
      if (why) return { stop: why, detail: why };
      refused = [];
      const end = await peer.request("session/prompt", { sessionId: id, prompt: [{ type: "text", text: prompt }] });
      flush();
      settle(end.usage);
      const answer = r.schema && readAnswer(out, r.schema);
      if (answer !== undefined && why !== "cancelled") return { stop: "finished", detail: end.stopReason, output: answer };
      if (why) return { stop: why, detail: why };
      if (spent > r.maxBudgetUsd) return { stop: "budget", detail: "budget" };
      if (end.stopReason === "refusal") return { stop: "failed", detail: "refusal", errors: [`${v.label} refused the task.`] };
      if (end.stopReason === "end_turn" && !r.schema) return { stop: "finished", detail: end.stopReason };
      if (nudges === MAX_NUDGES) return { stop: "failed", detail: end.stopReason, errors: [r.schema ? `${v.label} gave no valid answer after ${MAX_NUDGES + 1} tries.` : `${v.label} didn't finish.`] };
      // A refused action can end the agent's whole turn, before it hears why.
      prompt = [
        ...(refused.length ? [`The lab refused what you just tried: ${[...new Set(refused)].join(" ")} Do without it and go on with your task.`] : ["Go on with your task."]),
        ...(r.schema ? [`Then call ${SUBMIT} with your answer: without a valid one, your work is lost.`] : []),
      ].join(" ");
    }
  }

  if (r.signal.aborted) abort();
  r.signal.addEventListener("abort", abort, { once: true });
  const done = (why ? Promise.resolve({ stop: why, detail: why }) : drive())
    .catch((e: Error) => {
      if (why) return { stop: why, detail: why };
      const signIn = e instanceof RpcError && e.code === AUTH_REQUIRED;
      return { stop: "failed" as const, detail: signIn ? "not signed in" : "failed", errors: [signIn ? v.signIn() : e.message] };
    })
    .then(async (end): Promise<AgentResult> => {
      flush();
      clearTimeout(grace);
      r.signal.removeEventListener("abort", abort);
      // Its process first: the ticket doesn't go on beside it, and it could still write to the folder.
      if (child?.pid && !gone) {
        await new Promise((ended) => (child!.once("exit", ended), kill()));
      }
      try {
        fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
      } catch (e) {
        console.error(`Could not remove ${dir}: ${(e as Error).message}`); // in the system's temp folder: not worth the run
      }
      return { type: "result", text: lastText, errors: [], ...end, costUsd: usd(spent + guess), turns, usage, ms: Date.now() - started };
    });
  return { done, stop, kill };
}

/** The answer in the run's file, if it is one. The agent can write there, so it is checked as if it came from outside. */
function readAnswer(file: string, schema: Record<string, unknown>): unknown {
  let fd: number | undefined;
  try {
    // No link to follow, no pipe to wait on.
    fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
    const s = fs.fstatSync(fd);
    return s.isFile() && s.size <= MAX_ANSWER ? answerSchema(schema).safeParse(JSON.parse(fs.readFileSync(fd, "utf8"))).data : undefined;
  } catch {
    return undefined;
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

/** What the agent has to know about the lab, after its task. */
function note(r: AgentRequest): string {
  const missing = Object.keys(r.labTools ?? {});
  return [
    `## How you work here`,
    `The repository isn't in your current folder. Read it with the ${SERVER} server's tools, list_files, read_file and search; paths are relative to its root. You can't change files or run commands, and nobody can answer questions.`,
    ...(missing.length ? [`You don't have these tools, whatever the task says: ${missing.join(", ")}. Don't judge what you couldn't look at, and say in your summary that you didn't.`] : []),
    ...(r.schema ? [`When you are done, call ${SUBMIT} once with your whole answer. That is the only answer the lab reads.`] : []),
  ].join("\n\n");
}

/** A tool call in the lab's words. Its kind is the agent's own claim: good for refusing, never the only guard. */
export function toAction(call: any): Action {
  const input = call.rawInput && typeof call.rawInput === "object" ? call.rawInput : {};
  const args = input.arguments ?? {};
  const said = { tool: String(call.title ?? call.kind ?? "tool"), input };
  if (input.server === SERVER) {
    const tool = String(input.tool);
    const at = { tool, input: args, type: "read" as const, path: args.path ?? "." };
    if (tool === "read_file") return { ...at, how: "file" };
    if (tool === "search") return { ...at, how: "search" };
    if (tool === "list_files") return { ...at, how: "names" };
  }
  const file = call.locations?.length === 1 ? { path: String(call.locations[0].path) } : {};
  if (call.kind === "edit") {
    const diffs = (call.content ?? []).filter((c: any) => c.type === "diff");
    const d = diffs.length === 1 ? diffs[0] : null;
    if (!d) return { ...said, type: "change", how: "other", ...file };
    return d.oldText == null
      ? { ...said, type: "change", how: "write", path: d.path, content: d.newText }
      : { ...said, type: "change", how: "edit", path: d.path, from: d.oldText, to: d.newText };
  }
  if (call.kind === "delete" || call.kind === "move") return { ...said, type: "change", how: "other", ...file };
  if (call.kind === "execute" && input.command !== undefined) return { ...said, type: "run", command: [input.command].flat().join(" "), sandboxed: false };
  if (call.kind === "read") return { ...said, type: "read", how: "file", ...file };
  return { ...said, type: "other" };
}

/** What a finished tool call returned, as text. */
function output(u: any): string {
  const parts = u.rawOutput?.result?.content ?? (u.content ?? []).map((c: any) => c.content ?? c);
  const text = parts.map((c: any) => (c.type === "text" ? c.text : `[${c.type}]`)).join("\n");
  return text || String(u.rawOutput?.error?.message ?? u.rawOutput?.error ?? "");
}

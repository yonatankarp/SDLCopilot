import { randomUUID } from "node:crypto";
import type { AgentEvent } from "../../core/agent.ts";
import type { Core, NewItem, Run, RunStop } from "../../core/feature.ts";

/**
 * The Debug tab's record of one run: one `run` item, written when the session starts (what the run could use)
 * and overwritten at its result (what it took), and how each tool call was allowed (tools the SDK allows itself,
 * like Read, never ask).
 */
export function startRecording(core: Core, run: Run) {
  const decisions = new Map<string, string>();
  const runId = randomUUID();
  const ticketId = run.ticket.id;
  const meta: Record<string, unknown> = { phase: run.phase.name, run: run.job.label ?? run.phase.name, fresh: run.fresh, fixKind: run.job.fixKind ?? null, ...run.model, startedAt: Date.now() };
  const save = () => core.addItem(ticketId, { kind: "run", text: String(meta.run), meta }, runId);
  return {
    decided: (toolUseId: string, how: string) => decisions.set(toolUseId, how),

    /** What the agent does, before its item is stored. */
    onEvent(ev: AgentEvent): void {
      if (ev.type === "started") {
        Object.assign(meta, { sessionId: ev.session, tools: ev.tools, skills: ev.skills, slashCommands: ev.commands, mcpServers: ev.servers, sdkModel: ev.model, loaded: run.loaded ?? null });
        save();
      }
      if (ev.type === "result") {
        Object.assign(meta, { endedAt: Date.now(), errors: ev.errors, subtype: ev.detail, turns: ev.turns, durationMs: ev.ms, apiMs: ev.apiMs, costUsd: ev.costUsd, tokens: ev.usage });
        save();
      }
    },

    /** A feature stopped the run: the Debug record says why. */
    stopped(why: RunStop): void {
      meta.stop = why.meta;
      save();
    },

    /** A tool's result learns how its call was allowed. */
    label(item: NewItem): void {
      if (item.kind === "tool" || item.kind === "tool_result") item.meta.runId = runId;
      if (item.kind === "tool_result") item.meta.decision = decisions.get(String(item.meta.toolUseId)) ?? "not asked (the SDK allows it)";
    },
  };
}

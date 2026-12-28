// The Debug tab's data: pure functions from stored items and the status log to what the tab shows. No DOM: the
// server's report (report.js) is built on them too.

export const LAB_WORKING = new Set(["checking", "shipping", "blocked_by", "blockers_checking"]);

const ROWS = [["agent", "Agent working"], ["lab", "SDLCopilot working"], ["you", "Waiting for you"], ["ci", "Waiting for CI"], ["queued", "Queued"]];
const KEY_OF_COLUMN = { "Needs you": "you", "In review": "ci", Queued: "queued" };

/** Where the ticket's time went, from its status log. The last status counts up to `now`. Done and Stopped don't count. */
export function timeSplit(timeline, statuses, now) {
  const ms = { agent: 0, lab: 0, you: 0, ci: 0, queued: 0 };
  timeline.forEach((s, i) => {
    const column = statuses[s.status]?.column;
    const key = column === "Running" ? (LAB_WORKING.has(s.status) ? "lab" : "agent") : KEY_OF_COLUMN[column];
    if (!key) return;
    ms[key] += Math.max(0, (timeline[i + 1]?.ts ?? now) - s.ts);
  });
  const rows = ROWS.map(([key, label]) => ({ key, label, ms: ms[key] })).filter((r) => r.key !== "queued" || r.ms > 0);
  return { total: rows.reduce((s, r) => s + r.ms, 0), rows };
}

const startOf = (it) => it.meta.startedAt ?? it.ts - (it.meta.durationMs ?? 0);

/** Each run's window [start, end): from its start to the next run's start. */
export function runWindows(runs) {
  const sorted = [...runs].sort((a, b) => startOf(a) - startOf(b));
  return sorted.map((run, i) => ({ run, start: startOf(run), end: i + 1 < sorted.length ? startOf(sorted[i + 1]) : Infinity }));
}

/** A permission decision as an ask (why the user was asked), or null when nobody was asked. */
export function askOf(decision) {
  if (!decision || decision === "allowed by rule" || decision === "not asked (the SDK allows it)") return null;
  const sandboxed = /^sandboxed \(the SDK's check: (.*)\)(: denied)?$/s.exec(decision);
  if (sandboxed) return { reason: "Sandboxed Bash the SDK flagged", detail: sandboxed[1] };
  if (decision === "asked you" || decision === "asked you: denied") return { reason: "Not covered by SDLCopilot's rules" };
  const reason = decision.replace(/: denied$/, "").trim();
  return { reason: reason || "No reason recorded" };
}

const firstLine = (t) => String(t ?? "").split("\n")[0];
export const isFailed = (run) => !!run.meta.subtype && run.meta.subtype !== "success";
export const isRunning = (run) => run.meta.turns == null && !run.meta.subtype;
const walk = (nodes, fn) => nodes.forEach((n) => (fn(n), walk(n.children, fn)));
export const flat = (nodes) => { const out = []; walk(nodes, (n) => out.push(n)); return out; };

function nodesOf(items) {
  const results = new Map(items.filter((i) => i.kind === "tool_result").map((i) => [i.meta.toolUseId, i]));
  const nodes = [];
  for (const it of items) {
    if (it.kind === "tool") {
      const result = results.get(it.meta.toolUseId);
      const decision = result?.meta.decision;
      const input = it.meta.input;
      const isAgent = it.meta.tool === "Agent" || it.meta.tool === "Task";
      nodes.push({
        id: it.meta.toolUseId || it.id, tool: it.meta.tool, text: it.meta.tool === "Bash" && input?.command ? String(input.command) : it.text, input, ts: it.ts,
        result, decision, ask: askOf(decision), error: result?.meta.isError ? firstLine(result.text) || "error" : null,
        agent: isAgent ? {} : null, linked: "parentToolUseId" in it.meta, children: [], runId: it.meta.runId, parent: it.meta.parentToolUseId,
      });
    } else if (it.kind === "request" && it.meta.tool === "AskUserQuestion") {
      nodes.push({
        id: it.id, tool: "AskUserQuestion", text: it.text, input: it.meta.input, ts: it.ts, result: undefined, decision: it.meta.state,
        ask: { reason: "The agent asked a question" }, error: null, agent: null, linked: true, children: [], runId: it.meta.runId, parent: null,
      });
    }
  }
  return nodes;
}

/** Runs, check passes (in the order they started), and every tool call under the run it belongs to. */
export function buildTree(items) {
  const nodes = nodesOf(items);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const top = [];
  for (const n of nodes) {
    const parent = n.parent && n.parent !== n.id ? byId.get(n.parent) : undefined;
    if (parent) parent.children.push(n);
    else top.push(n);
  }
  for (const n of nodes) {
    if (!n.agent) continue;
    const stats = n.result?.meta.agent;
    n.agent = { recorded: n.linked, description: n.input?.description ?? "", calls: flat(n.children).length, ms: stats?.durationMs ?? (n.result ? n.result.ts - n.ts : null), tokens: stats?.tokens ?? null };
  }

  const windows = runWindows(items.filter((i) => i.kind === "run"));
  const runs = windows.map(({ run, start, end }) => ({
    id: run.id, kind: "run", start, end, meta: run.meta, calls: [], outcome: "", verdict: null,
    window: [start, run.meta.endedAt ?? end],
    _verdictItem: items.find((i) => (i.kind === "review" || i.kind === "plancheck") && i.ts >= start && i.ts < end && i.meta.approved == null),
  }));
  const unattributed = [];
  for (const n of top) {
    const run = runs.find((r) => r.id === n.runId) ?? runs.find((r) => n.ts >= r.window[0] && n.ts < r.window[1]);
    (run ? run.calls : unattributed).push(n);
  }
  for (const r of runs) {
    const v = r._verdictItem;
    r.verdict = !v ? null : v.kind === "review" ? `${v.meta.blocking ?? 0} blocking` : v.meta.passed ? "passed" : "failed";
    delete r._verdictItem;
    r.outcome = outcome(r);
  }

  // Each pass of the lab's checks: consecutive checks with no run starting between them.
  const passes = [];
  let last = null;
  const events = [...runs.map((r) => ({ at: r.start, run: r })), ...items.filter((i) => i.kind === "check").map((c) => ({ at: c.ts, check: c }))].sort((a, b) => a.at - b.at);
  for (const e of events) {
    if (e.run) last = null;
    else if (last) last.checks.push(e.check);
    else passes.push((last = { id: `checks-${e.check.id}`, kind: "checks", start: e.at, checks: [e.check] }));
  }
  for (const p of passes) p.passed = p.checks.every((c) => c.meta.passed);

  const entries = [...runs, ...passes].sort((a, b) => a.start - b.start);
  return { runs, checkPasses: passes, entries, unattributed, all: flat(top), checks: passes.flatMap((p) => p.checks) };
}

/** A few words on what the run is notable for: its error, its phase's verdict, its asks, its skills (the first two). */
export function outcome(run) {
  if (run.meta.stop) return `stopped: ${run.meta.stop.reason}`;
  if (isFailed(run)) return [run.meta.subtype, run.meta.errors?.[0]].filter(Boolean).join(": ");
  const all = flat(run.calls);
  const asks = all.filter((n) => n.ask).length;
  const skills = [...new Set(all.filter((n) => n.tool === "Skill").map((n) => n.input?.skill ?? n.text))];
  const parts = [run.verdict, asks > 0 && `asked you ${asks}×`, skills.length && skills.join(", ")].filter(Boolean).slice(0, 2);
  return parts.length ? parts.join(" · ") : isRunning(run) ? "running" : "done";
}

/** "strong (high), claude-opus", leaving out what was not recorded. */
export const modelOf = (m) => [m.tier && `${m.tier}${m.effort ? ` (${m.effort})` : ""}`, m.model].filter(Boolean).join(", ") || "model not recorded";

/** One row per phase that ran, in the order its first run started. */
export function costByPhase(runs) {
  const rows = [];
  for (const r of runs) {
    const m = r.meta;
    let row = rows.find((x) => x.phase === m.phase);
    if (!row) rows.push((row = { phase: m.phase, models: [], cost: 0, runs: 0, failed: 0, running: false }));
    const label = modelOf(m);
    if (!row.models.includes(label)) row.models.push(label);
    row.cost += m.costUsd ?? 0;
    row.runs++;
    if (isFailed(r)) row.failed++;
    row.running ||= isRunning(r);
  }
  return { rows, total: rows.reduce((s, r) => s + r.cost, 0) };
}

/** Why the user was asked, most common first. `nodes`: top-level calls; children are counted too. */
export function askGroups(nodes) {
  const counts = new Map();
  for (const n of flat(nodes)) if (n.ask) counts.set(n.ask.reason, (counts.get(n.ask.reason) ?? 0) + 1);
  return [...counts].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count);
}

export const FILTERS = [["all", "All"], ["asks", "Asks"], ["errors", "Errors"], ["bash", "Bash"], ["skills", "Skills & agents"]];

export function matches(filter, node) {
  switch (filter) {
    case "asks": return !!node.ask;
    case "errors": return !!node.error;
    case "bash": return node.tool === "Bash";
    case "skills": return node.tool === "Skill" || node.tool === "Agent" || node.tool === "Task";
    default: return true;
  }
}

export function filterCounts(tree) {
  const nodes = flat([...tree.runs.flatMap((r) => r.calls), ...tree.unattributed]);
  const n = (f) => nodes.filter((x) => matches(f, x)).length;
  return { all: nodes.length + tree.checks.length, asks: n("asks"), errors: n("errors") + tree.runs.filter(isFailed).length, bash: n("bash") + tree.checks.length, skills: n("skills") };
}

/** Does the entry have a match? A run that ended in an error matches Errors too. */
export const entryMatches = (filter, entry) =>
  filter === "all" || (entry.kind === "checks" ? filter === "bash" : flat(entry.calls).some((n) => matches(filter, n)) || (filter === "errors" && isFailed(entry)));

/** The calls of a list that match, each with its matching or ancestor-of-match children. */
export function filterCalls(filter, nodes) {
  if (filter === "all") return nodes;
  return nodes.flatMap((n) => {
    const children = filterCalls(filter, n.children);
    return matches(filter, n) || children.length ? [{ ...n, children }] : [];
  });
}

export const EMPTY = { asks: "No asks in this ticket", errors: "No errors in this ticket", bash: "No Bash commands in this ticket", skills: "No skills or agents in this ticket" };

/** The first line of a call; a multi-line one says how many lines it hides, a long line is cut. */
export function oneLine(text, max = 160) {
  const lines = String(text ?? "").replace(/\s+$/, "").split("\n");
  const cut = (s) => (s.length > max ? `${s.slice(0, max)}…` : s);
  return lines.length > 1 ? `${cut(lines[0])} … ${lines.length - 1} lines` : cut(lines[0]);
}

const countBy = (names) => { const m = new Map(); for (const n of names) m.set(n, (m.get(n) ?? 0) + 1); return m; };

/** The context box of a run: what it could use and what it did use. */
export function contextOf(run) {
  const m = run.meta;
  const calls = flat(run.calls);
  const toolCounts = countBy(calls.map((c) => c.tool));
  const skillNames = calls.filter((c) => c.tool === "Skill").map((c) => String(c.input?.skill ?? c.text));
  const skillCounts = countBy(skillNames);
  const available = m.skills ?? [];
  const isUsed = (s) => skillCounts.has(s) || [...skillCounts.keys()].some((k) => s.endsWith(`:${k}`) || k.endsWith(`:${s}`));
  return {
    usedTools: [...toolCounts].map(([name, count]) => ({ name, count })),
    unusedTools: (m.tools ?? []).filter((t) => !toolCounts.has(t)),
    usedSkills: [...skillCounts].map(([name, count]) => ({ name, count })),
    unusedSkills: available.filter((s) => !isUsed(s)),
    mcpServers: m.mcpServers ?? [],
    session: { fresh: m.fresh, id: m.sessionId, turns: m.turns, tokens: m.tokens },
    loaded: m.loaded ?? null,
  };
}

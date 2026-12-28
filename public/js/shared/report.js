// The report's data (kept with the Debug tab's functions it is built on, runs.js, so the two can't disagree): one
// calculation for the server's report.md and (through runs.js) the Debug tab. No DOM: the server imports it.
import { askGroups, buildTree, costByPhase, isFailed, timeSplit } from "./runs.js";
import { duration, money } from "../core/format.js";

export const NOT_COUNTED = new Set(["Done", "Stopped"]);
export const TOOL_ASK_STATUS = "needs_input";

export const OUTCOME_PHASES = new Set(["spec", "plan", "build"]);
export const PHASE_ORDER = ["spec", "plan", "plancheck", "tests", "build", "review", "security", "retro"];
export const PHASE_LABELS = { spec: "Spec", plan: "Plan", plancheck: "Plan check", tests: "Tests first", build: "Build", review: "Review", security: "Security review", retro: "Retro" };
export const TIER_ORDER = ["strong", "balanced", "fast"];

const phaseLabel = (phase) => (phase == null ? "no phase recorded" : (PHASE_LABELS[phase] ?? phase));
const tierLabel = (tier) => (tier === "" ? "tier not recorded" : tier);
const uniq = (list) => [...new Set(list.filter(Boolean))];

/** Sorts by a known order, then unknown names in the order first seen; `last` always at the end. */
function orderBy(entries, key, order, last) {
  const seen = [];
  for (const e of entries) if (!seen.includes(key(e))) seen.push(key(e));
  const rank = (k) => (k === last ? 1e9 : order.includes(k) ? order.indexOf(k) : order.length + seen.indexOf(k));
  return [...entries].sort((a, b) => rank(key(a)) - rank(key(b)));
}

/** One entry per phase and tier for a ticket: runs, first pass, fix rounds and cost. */
export function phaseOutcomes({ runs, items, ticket, statuses }) {
  const phases = new Map();
  for (const r of runs) {
    const phase = r.meta.phase ?? null;
    if (!phases.has(phase)) phases.set(phase, []);
    phases.get(phase).push(r);
  }
  const out = [];
  for (const [phase, list] of phases) {
    const first = list[0];
    const tracked = OUTCOME_PHASES.has(phase);
    const known = tracked && "fixKind" in first.meta;
    let firstPass = "n/a";
    if (tracked) {
      if (!known) firstPass = "unknown";
      else if (list.some((r) => r.meta.fixKind)) firstPass = "no";
      else if ((phase === "spec" || phase === "plan") && items.some((i) => i.kind === phase && i.meta.state === "approved")) firstPass = "yes";
      else if (phase === "build" && statuses[ticket.status]?.column === "Done") firstPass = "yes";
      else firstPass = "undecided";
    }
    const tiers = new Map();
    for (const r of list) {
      const tier = r.meta.tier ?? "";
      if (!tiers.has(tier)) tiers.set(tier, []);
      tiers.get(tier).push(r);
    }
    const firstTier = first.meta.tier ?? "";
    for (const [tier, rs] of tiers) {
      const own = tier === firstTier;
      out.push({
        phase, tier, effort: rs[0].meta.effort ?? null, model: rs[0].meta.model ?? null,
        efforts: uniq(rs.map((r) => r.meta.effort)), models: uniq(rs.map((r) => r.meta.model)),
        runs: tracked ? (own ? 1 : 0) : rs.length,
        firstPass: tracked ? (own ? firstPass : null) : "n/a",
        fixRounds: known ? rs.filter((r) => r.meta.fixKind).length : null,
        cost: rs.reduce((t, r) => t + (r.meta.costUsd ?? 0), 0),
      });
    }
  }
  return orderBy(orderBy(out, (e) => e.tier, TIER_ORDER, ""), (e) => e.phase, PHASE_ORDER, undefined);
}

/** Every report's outcomes merged: one group per phase, one row per tier. */
export function tierTable(reports) {
  const groups = new Map();
  for (const rep of reports) {
    for (const o of rep.outcomes ?? []) {
      const tracked = OUTCOME_PHASES.has(o.phase);
      if (!groups.has(o.phase)) groups.set(o.phase, { phase: o.phase, label: phaseLabel(o.phase), tracked, rows: new Map() });
      const g = groups.get(o.phase);
      if (!g.rows.has(o.tier)) g.rows.set(o.tier, { tier: o.tier, tierLabel: tierLabel(o.tier), tracked, runs: 0, passed: 0, failed: 0, open: 0, unknown: 0, withData: 0, fixRounds: 0, cost: 0, efforts: [], models: [] });
      const row = g.rows.get(o.tier);
      row.runs += o.runs;
      row.cost += o.cost;
      for (const e of o.efforts) if (!row.efforts.includes(e)) row.efforts.push(e);
      for (const m of o.models) if (!row.models.includes(m)) row.models.push(m);
      if (!tracked) continue;
      if (o.firstPass === "yes") row.passed++;
      else if (o.firstPass === "no") row.failed++;
      else if (o.firstPass === "undecided") row.open++;
      else if (o.firstPass === "unknown") row.unknown++;
      if (o.fixRounds != null) row.fixRounds += o.fixRounds;
      if (o.runs === 1 && o.fixRounds != null) row.withData++;
    }
  }
  const list = orderBy([...groups.values()], (g) => g.phase, PHASE_ORDER, undefined);
  return list.map((g) => ({
    phase: g.phase, label: g.label, tracked: g.tracked,
    rows: orderBy([...g.rows.values()], (r) => r.tier, TIER_ORDER, "").map((r) => ({
      ...r,
      firstPassRate: r.passed + r.failed ? r.passed / (r.passed + r.failed) : null,
      avgFixRounds: r.withData ? r.fixRounds / r.withData : null,
      costPerRun: r.runs ? r.cost / r.runs : null,
    })),
  }));
}

/** The display text of one tier row. */
export function tierCells(row) {
  const notes = [];
  if (row.open > 0) notes.push(`${row.open} still open`);
  if (row.unknown > 0) notes.push(`${row.unknown} not recorded`);
  let fixRounds = "unknown";
  if (!row.tracked) fixRounds = "not applicable";
  else if (row.withData) fixRounds = row.avgFixRounds.toFixed(1) + (row.fixRounds > 0 ? ` (${row.fixRounds} in all)` : "");
  else if (row.fixRounds) fixRounds = `— (${row.fixRounds} in all)`;
  return {
    firstPass: !row.tracked ? "not applicable" : row.firstPassRate == null ? "unknown" : `${Math.round(row.firstPassRate * 100)}%`,
    notes: row.tracked ? notes : [],
    fixRounds,
    cost: money(row.cost),
    perRun: row.costPerRun == null ? "—" : money(row.costPerRun),
    detail: [row.efforts.join(", "), row.models.join(", ")].filter(Boolean).join(" · ") || "model not recorded",
  };
}


/** One row per status the ticket passed through, in the order it first entered it. */
export function statusRows(timeline, statuses, now) {
  const rows = new Map();
  timeline.forEach((s, i) => {
    let row = rows.get(s.status);
    if (!row) {
      rows.set(s.status, (row = { status: s.status, label: statuses[s.status]?.label ?? s.status, ms: 0, entries: 0, counted: !NOT_COUNTED.has(statuses[s.status]?.column) }));
    }
    row.entries++;
    row.ms += Math.max(0, (timeline[i + 1]?.ts ?? now) - s.ts);
  });
  return [...rows.values()];
}

/** Each entry into a Needs-you status other than "Answer needed", grouped by label, most common first. */
export function gateAsks(timeline, statuses) {
  const counts = new Map();
  for (const s of timeline) {
    if (s.status === TOOL_ASK_STATUS || statuses[s.status]?.column !== "Needs you") continue;
    const label = statuses[s.status]?.label ?? s.status;
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count);
}

const sum = (groups) => groups.reduce((s, g) => s + g.count, 0);

export function ticketReport({ ticket, items, timeline, statuses, now }) {
  const tree = buildTree(items);
  const toolGroups = askGroups([...tree.runs.flatMap((r) => r.calls), ...tree.unattributed]);
  const gateGroups = gateAsks(timeline, statuses);
  const cost = costByPhase(tree.runs);
  // The retro after a merge adds its model call's cost to the ticket, on a `retro` item (never a run): known, not missing.
  const retroCost = items.filter((i) => i.kind === "retro").reduce((t, i) => t + Number(i.meta.costUsd ?? 0), 0);
  const tool = { total: sum(toolGroups), groups: toolGroups };
  const gates = { total: sum(gateGroups), groups: gateGroups };
  return {
    asOf: now,
    ticket: { id: ticket.id, title: ticket.title, repo: ticket.repo, status: ticket.status, statusLabel: statuses[ticket.status]?.label ?? ticket.status, createdAt: ticket.createdAt },
    active: !NOT_COUNTED.has(statuses[ticket.status]?.column),
    timeline,
    statusRows: statusRows(timeline, statuses, now),
    split: timeSplit(timeline, statuses, now),
    asks: { tool, gates, total: tool.total + gates.total },
    phases: cost.rows,
    outcomes: phaseOutcomes({ runs: tree.runs, items, ticket, statuses }),
    runs: tree.runs.length,
    failedRuns: tree.runs.filter(isFailed).length,
    cost: cost.total,
    // costUsd is the ticket's running total across sessions (the runner sets it to prior cost + the session's).
    recordedCost: ticket.costUsd ?? 0,
    retroCost,
    partial: { timing: timeline.length === 0 || timeline[0].ts > ticket.createdAt, runs: (ticket.costUsd ?? 0) - cost.total - retroCost > 0.01 },
  };
}

const cell = (s) => String(s).replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\n/g, " ");
const table = (head, rows) => [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`, ...rows.map((r) => `| ${r.map(cell).join(" | ")} |`)];

/** The text of report.md. `when` formats a timestamp. */
export function renderReportMarkdown(report, when) {
  const out = [`# Report: ${report.ticket.title}`, "", `As of ${when(report.asOf)}${report.active ? " (in progress)" : ""}`, ""];
  const first = report.timeline[0];
  const timingNote = `Timing data is incomplete: this ticket was created before the status log recorded every status, so time before ${first ? when(first.ts) : "now"} (or all of it, if the log is empty) is missing.`;

  out.push("## Time in each status", "");
  if (report.partial.timing) out.push(`> ${timingNote}`, "");
  if (!report.statusRows.length) out.push("No status history recorded.", "");
  else out.push(...table(["Status", "Time", "Entries"], report.statusRows.map((r) => [r.label, r.counted ? duration(r.ms) : "not counted (finished)", r.entries])), "");

  out.push("## Where the time went", "");
  if (report.partial.timing) out.push(`> ${timingNote}`, "");
  const total = report.split.total;
  const share = (ms) => (total > 0 ? `${Math.round((ms / total) * 100)}%` : "—");
  if (!report.timeline.length) out.push("No status history recorded.", "");
  else out.push(...table(["", "Time", "Share"], [...report.split.rows.map((r) => [r.label, duration(r.ms), share(r.ms)]), ["Total", duration(total), share(total)]]), "");

  out.push("## Asks", "");
  const { tool, gates } = report.asks;
  const partialGates = report.partial.timing;
  if (report.asks.total === 0 && !partialGates) out.push("The ticket never needed you.", "");
  else {
    // Gates are counted from the status log: where that is missing, the count is a minimum, never a confident zero.
    if (partialGates) out.push("> Gate counts are incomplete: gates are counted from the status log, which is missing for part of this ticket (see above). Tool asks are counted from the run records.", "");
    out.push(`Needed you ${partialGates ? "at least " : ""}${report.asks.total} times: ${tool.total} tool asks, ${gates.total}${partialGates ? " or more" : ""} gates.`, "");
    out.push("### Tool asks", "", ...(tool.total ? table(["Reason", "Count"], tool.groups.map((g) => [g.reason, g.count])) : ["No tool asks."]), "");
    out.push("### Gates", "", ...(gates.total ? table(["Reason", "Count"], gates.groups.map((g) => [g.reason, g.count])) : [partialGates ? "No gates could be counted: the status history is missing." : "No gates."]), "");
  }

  out.push("## Runs and cost per phase", "");
  if (!report.runs) out.push("No agent runs recorded.", "");
  else out.push(...table(["Phase", "Runs", "Failed", "Models", "Cost"], report.phases.map((p) => [p.phase, p.runs, p.failed, p.models.join("; "), money(p.cost)])), "", `Total: ${report.runs} runs, ${money(report.cost)}`, "");
  if (report.retroCost > 0) out.push(`Retro after the merge: ${money(report.retroCost)} (not in the total above, like the Debug tab).`, "");
  if (report.partial.runs) out.push(`> Run records are incomplete: the ticket's recorded cost (${money(report.recordedCost)}) is more than its runs account for (${money(report.cost)}).`, "");
  return out.join("\n");
}

const KEYS = ["agent", "lab", "you", "ci", "queued"];
const msOf = (report, key) => report.split.rows.find((r) => r.key === key)?.ms ?? 0;
const LABELS = { agent: "Agent working", lab: "SDLCopilot working", you: "Waiting for you", ci: "Waiting for CI", queued: "Queued" };

function merge(lists) {
  const counts = new Map();
  for (const l of lists) for (const g of l) counts.set(g.reason, (counts.get(g.reason) ?? 0) + g.count);
  return [...counts].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count);
}

/** The same measures across tickets. */
export function aggregate(reports) {
  if (!reports.length) return { count: 0 };
  const totals = { agent: 0, lab: 0, you: 0, ci: 0, queued: 0, asks: 0, runs: 0, cost: 0 };
  for (const r of reports) {
    for (const k of KEYS) totals[k] += msOf(r, k);
    totals.asks += r.asks.total;
    totals.runs += r.runs;
    totals.cost += r.cost;
  }
  const rows = KEYS.filter((k) => k !== "queued" || totals.queued > 0).map((key) => ({ key, label: LABELS[key], ms: totals[key] }));
  const total = rows.reduce((s, r) => s + r.ms, 0);
  const phases = [];
  for (const r of [...reports].sort((a, b) => a.ticket.createdAt - b.ticket.createdAt))
    for (const p of r.phases) {
      let row = phases.find((x) => x.phase === p.phase);
      if (!row) phases.push((row = { phase: p.phase, runs: 0, failed: 0, models: [], cost: 0 }));
      row.runs += p.runs;
      row.failed += p.failed;
      row.cost += p.cost;
      for (const m of p.models) if (!row.models.includes(m)) row.models.push(m);
    }
  return {
    count: reports.length,
    active: reports.filter((r) => r.active).length,
    partial: reports.filter((r) => r.partial.timing || r.partial.runs).length,
    totals,
    split: { total, rows: rows.map((r) => ({ ...r, share: total > 0 ? r.ms / total : 0 })) },
    asks: { tool: merge(reports.map((r) => r.asks.tool.groups)), gates: merge(reports.map((r) => r.asks.gates.groups)), total: totals.asks },
    phases,
    tiers: tierTable(reports),
  };
}

export const rowOf = (r) => ({
  id: r.ticket.id, title: r.ticket.title, repo: r.ticket.repo, status: r.ticket.status, statusLabel: r.ticket.statusLabel, createdAt: r.ticket.createdAt,
  active: r.active, partial: r.partial.timing || r.partial.runs,
  agent: msOf(r, "agent"), lab: msOf(r, "lab"), you: msOf(r, "you"), ci: msOf(r, "ci"), queued: msOf(r, "queued"),
  asks: r.asks.total, runs: r.runs, cost: r.cost,
});

/** repo: exact (empty: any). from/to: YYYY-MM-DD, inclusive, by the UTC day the ticket was created. */
export function matchesFilter(ticket, { repo, from, to } = {}) {
  if (repo && ticket.repo !== repo) return false;
  const day = new Date(ticket.createdAt).toISOString().slice(0, 10);
  return !(from && day < from) && !(to && day > to);
}

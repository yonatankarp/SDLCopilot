import { $, duration as secs, el, money, stylesheet } from "../core/dom.js";
import { detailPlaceholder, registerItem } from "../core/conversation.js";
import { registerTab } from "../core/drawer.js";
import { state } from "../core/state.js";
import { hbars, lanes, legend, stack } from "../core/charts.js";
import { askGroups, buildTree, contextOf, costByPhase, EMPTY, entryMatches, filterCalls, filterCounts, FILTERS, flat, isFailed, isRunning, modelOf, oneLine, timeSplit } from "../shared/runs.js";

// The Debug tab: where the time went, what it cost, why you were asked, and the runs with their tool calls.
stylesheet("/css/features/debug.css");

// Recorded for this tab only, not shown in the conversation.
registerItem("tool_result", null);
registerItem("run", null);

// The detail's timeline grows as statuses arrive live.
$("drawer").addEventListener("ticket", ({ detail: t }) => {
  const timeline = state.detail?.timeline;
  if (timeline && timeline.at(-1)?.status !== t.status) timeline.push({ status: t.status, ts: Date.now() });
});

const kilo = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n ?? 0));
const chars = (n) => `${kilo(n)} chars`;
const clock = (ts) => new Date(ts).toLocaleTimeString();
const span = (cls, ...c) => el("span", { className: cls }, ...c);
const div = (cls, ...c) => el("div", { className: cls }, ...c);
const chips = (values) => (values?.length ? span("chips", ...values.map((v) => span("", v))) : span("muted", "none"));

// What the user has expanded survives a re-render (live updates rebuild the tab): keys like run:<id>, call:<id>.
const open = new Set();
let filter = "all";
let lastSig = "";

/** A <details> that is open when its key was opened (or `force`), and remembers what the user does to it. */
function details(key, force, className, summary, ...body) {
  const d = el("details", { className }, el("summary", {}, ...summary), ...body);
  d.open = open.has(key) || force;
  d._known = d.open;
  d.addEventListener("toggle", () => {
    if (d.open === d._known) return; // our own setting it, not the user
    d._known = d.open;
    if (d.open) open.add(key);
    else open.delete(key);
  });
  return d;
}

const timeCard = () => {
  const timeline = state.detail?.timeline ?? [];
  const { total, rows } = timeSplit(timeline, state.statuses, Date.now());
  const fmt = (ms) => secs(ms) || "0s";
  return div("card time-card", el("h3", {}, "Where the time went"), div("big", fmt(total)), stack(rows, fmt, total), legend(rows, fmt, total),
    details("timeline", false, "sub", ["Timeline"], el("table", {}, el("thead", {}, el("tr", {}, el("th", {}, "Status"), el("th", {}, "At"), el("th", {}, "For"))),
      el("tbody", {}, ...timeline.map((s, i) => el("tr", {}, el("td", {}, state.statuses[s.status]?.label ?? s.status), el("td", {}, clock(s.ts)), el("td", {}, i < timeline.length - 1 ? secs(timeline[i + 1].ts - s.ts) : "now")))))));
};

const costCard = (runs) => {
  const { rows, total } = costByPhase(runs);
  return div("card", el("h3", {}, "Cost by phase"), div("big", money(total)),
    rows.length ? hbars(rows.map((r) => ({ label: r.phase ?? "no phase recorded", sub: r.models.join(" · "), value: r.cost, text: `${money(r.cost)} · ${r.runs}${r.running ? " · running" : ""}` })))
      : div("muted", "No agent runs recorded"));
};

/** Each phase's runs on the ticket's clock: when they ran, how long, which failed. */
const runsCard = (runs) => {
  if (!runs.length) return null;
  const now = Date.now();
  const endOf = (r) => (isRunning(r) ? now : r.start + (r.meta.durationMs ?? r.end - r.start));
  const from = Math.min(state.detail?.timeline?.[0]?.ts ?? Infinity, ...runs.map((r) => r.start));
  const to = Math.max(...runs.map(endOf));
  const phases = [];
  for (const r of runs) {
    const name = r.meta.run ?? "run";
    let lane = phases.find((p) => p.label === name);
    if (!lane) phases.push((lane = { label: name, spans: [] }));
    const tone = isFailed(r) ? "failed" : isRunning(r) ? "running" : "";
    lane.spans.push({ start: r.start, end: endOf(r), tone, title: `${name} at ${clock(r.start)}: ${secs(endOf(r) - r.start)}${r.meta.costUsd == null ? "" : `, ${money(r.meta.costUsd)}`}${tone ? `, ${tone}` : ""}` });
  }
  const failed = runs.filter(isFailed).length;
  return div("card runs-card", el("h3", {}, `Runs over time (${runs.length}${failed ? `, ${failed} failed` : ""})`), lanes(phases, from, to, secs),
    div("muted", "Hover a bar for its run. Red: failed. Faded: still running."));
};

// The retro after a merge (the server's retro feature): that it ran, what it concluded or why it failed, and its cost.
const retroCard = (items) => {
  const rows = items.filter((i) => i.kind === "retro" || (i.kind === "error" && i.meta.retro));
  if (!rows.length) return null;
  const cost = rows.reduce((n, i) => n + Number(i.meta.costUsd ?? 0), 0);
  return div("card", el("h3", {}, "Retro"),
    ...rows.map((i) => div("line", span("grow", i.kind === "error" ? span("", i.text) : span("", i.text), i.kind === "retro" ? div("muted", `${i.meta.proposed ?? 0} proposed · ${i.meta.signals ?? 0} friction signal${i.meta.signals === 1 ? "" : "s"}`) : ""), span("", i.kind === "error" ? "failed" : money(Number(i.meta.costUsd ?? 0))))),
    ...(cost ? [div("line total", span("grow", "Retro cost"), span("", money(cost)))] : []));
};

const asksCard = (tree) => {
  const groups = askGroups([...tree.runs.flatMap((r) => r.calls), ...tree.unattributed]);
  const n = groups.reduce((s, g) => s + g.count, 0);
  return div("card", el("h3", {}, "Asked you"), div("big", n ? `${n} time${n === 1 ? "" : "s"}` : "Never"),
    ...(n ? [hbars(groups.map((g) => ({ label: g.reason, value: g.count, text: String(g.count) })))] : [div("muted", "The agent never stopped to ask you")]));
};

// The full call and its result, once each.
const callBody = (n) => [
  div("label", "Input"), el("pre", {}, n.input?.command ?? JSON.stringify(n.input, null, 2) ?? ""),
  div("label", "Result"), n.result ? el("pre", {}, n.result.text || "(empty)") : div("muted", n.tool === "AskUserQuestion" ? String(n.decision ?? "pending") : "no result yet"),
];

function callRow(n, force, looped = new Set()) {
  const hit = looped.has(n.id);
  const kind = n.error ? "err" : n.ask ? "ask" : n.tool === "Skill" ? "skill" : n.agent ? "agent" : "";
  const note = n.error ? n.error : n.ask ? [n.ask.reason, n.ask.detail].filter(Boolean).join(": ") : n.tool === "Skill" ? String(n.input?.skill ?? "") : n.agent
    ? [n.agent.description, n.agent.recorded ? `${n.agent.calls} calls` : "subagent calls not recorded", secs(n.agent.ms), n.agent.tokens != null && `${kilo(n.agent.tokens)} tokens`].filter(Boolean).join(" · ") : "";
  const shownNote = [hit && "counted by the loop breaker", note].filter(Boolean).join(" · ");
  return details(`call:${n.id}`, force, `call ${kind}${hit ? " looped" : ""}`,
    [span("at", clock(n.ts)), span("tool", n.tool), span("text", oneLine(n.text)), span("how", n.decision ?? ""), span("took", n.result ? secs(n.result.ts - n.ts) : ""), shownNote && span("note", shownNote)],
    ...callBody(n), ...(n.children.length ? [div("label", `Subagent calls (${n.children.length})`), callList(n.children, force, looped)] : []));
}
const callList = (nodes, force, looped = new Set()) => div("calls", ...nodes.map((n) => callRow(n, force, looped)));

/** Why the loop breaker stopped the run: what looped, on what, how many times. */
function stopBox(s) {
  const command = s.loop === "command";
  return div("stop-box",
    el("h4", {}, "Stopped by the loop breaker"),
    div("muted", "The run repeated itself, so the lab stopped it before it spent more."),
    div("line", span("grow", "What"), span("", command ? "The same failing command" : "The same edit undone")),
    ...(command
      ? [div("line", span("grow", "Command"), el("code", {}, oneLine(s.command))),
         div("line", span("grow", "Exit code"), span("", String(s.exitCode ?? "unknown")))]
      : [div("line", span("grow", "File"), el("code", {}, s.file))]),
    div("line", span("grow", "Times"), span("", `${s.count} (limit ${s.limit})`)));
}

function ctxBox(run) {
  const c = contextOf(run);
  const l = c.loaded;
  const counted = (xs) => xs.map((x) => `${x.name} × ${x.count}`);
  const t = c.session.tokens;
  return details(`ctx:${run.id}`, false, "ctx", ["Context"],
    div("label", "Instructions loaded"),
    l ? div("", ...l.files.map((f) => div("line", span("grow", el("code", {}, f.path)), span("", chars(f.chars)))),
        div("line", span("grow", "SDLCopilot prompt"), span("", chars(l.promptChars))), ...l.added.map((a) => div("line", span("grow", `Added by ${a.feature}`), span("", chars(a.chars)))),
        l.files.length ? "" : div("muted", "No CLAUDE.md files"))
      : div("muted", "not recorded"),
    div("label", "Skills"), div("", "Used: ", chips(counted(c.usedSkills))), div("", "Available, unused: ", chips(c.unusedSkills)),
    div("label", "Tools"), div("", "Used: ", chips(counted(c.usedTools))), div("", "Available, unused: ", chips(c.unusedTools)),
    div("label", "MCP servers"), chips(c.mcpServers),
    div("label", "Session"), div("", c.session.fresh == null ? "not recorded" : c.session.fresh ? "new" : "resumed", " · ", el("code", {}, c.session.id ?? "?"), ` · ${c.session.turns ?? "?"} turns`,
      t ? ` · tokens ${kilo(t.input)} in, ${kilo(t.output)} out, ${kilo(t.cacheRead)} cache read, ${kilo(t.cacheWrite)} cache write` : ""));
}

function runRow(run, force) {
  const m = run.meta;
  const running = m.turns == null && !m.subtype;
  const shown = filterCalls(filter, run.calls);
  const looped = new Set(m.stop?.toolUseIds ?? []);
  return details(`run:${run.id}`, force, "run",
    [span("name", m.run), span("outcome", run.outcome), span("model", modelOf(m)), span("n", `${flat(run.calls).length} calls`),
      span("n", running ? secs(Date.now() - run.start) : secs(m.durationMs)), span("n", running ? "running" : m.costUsd == null ? "" : money(m.costUsd))],
    ...(m.stop ? [stopBox(m.stop)] : []), ctxBox(run), shown.length ? callList(shown, force, looped) : div("muted", "No tool calls"));
}

function checksRow(p, force) {
  return details(`checks:${p.id}`, force, "run",
    [span("name", "Checks"), span("outcome", p.passed ? "passed" : "failed"), span("model", ""), span("n", `${p.checks.length} commands`), span("n", secs(p.checks.reduce((s, c) => s + (c.meta.durationMs ?? 0), 0))), span("n", "")],
    ...p.checks.map((c) => div("line", span("grow", el("code", {}, oneLine(c.meta.command))), span("", `exit ${c.meta.exitCode ?? "?"}`), span("", secs(c.meta.durationMs)))));
}

/** The nearest ancestor that scrolls: its position is kept across a rebuild. */
function scroller(node) {
  for (let n = node; n; n = n.parentElement) if (/auto|scroll/.test(getComputedStyle(n).overflowY)) return n;
  return null;
}

/** The ticket's branch and the model tier each phase runs with (they left the drawer's header). */
function ticketBlock(t) {
  return div("ticket-info", el("h3", {}, "Ticket"), div("line", span("grow", "Branch"), el("code", {}, t.branch ?? "none")),
    ...Object.entries(t.models ?? {}).map(([phase, m]) => div("line", span("grow", `${phase}`), span("", modelOf(m)))));
}

function renderDebug() {
  if (!state.detail) return void ((lastSig = ""), $("debug").replaceChildren(detailPlaceholder("the runs")));
  const { items } = state;
  const timeline = state.detail?.timeline ?? [];
  const sig = [state.detail?.ticket?.id, state.detailRev, state.itemsRev, timeline.length, filter].join(":"); // the store counts every change
  if (sig === lastSig) return;
  lastSig = sig;
  const box = scroller($("debug"));
  const top = box?.scrollTop ?? 0;

  const tree = buildTree(items);
  const counts = filterCounts(tree);
  const force = filter !== "all";
  const entries = tree.entries.filter((e) => entryMatches(filter, e));
  const loose = filterCalls(filter, tree.unattributed);
  const segmented = el("div", { className: "segmented", role: "radiogroup" }, ...FILTERS.map(([key, label]) =>
    el("button", { type: "button", role: "radio", className: key === filter ? "on" : "", ariaChecked: String(key === filter), onclick: () => { filter = key; lastSig = ""; renderDebug(); } }, `${label} ${counts[key]}`)));

  const t = state.tickets.get(state.selectedId);
  $("debug").replaceChildren(
    ...(t ? [ticketBlock(t)] : []),
    div("cards", timeCard(), costCard(tree.runs), asksCard(tree), ...[retroCard(items), runsCard(tree.runs)].filter(Boolean)),
    segmented,
    div("runs", ...(entries.length || loose.length
      ? [...entries.map((e) => (e.kind === "checks" ? checksRow(e, force) : runRow(e, force))),
         ...(loose.length ? [details("unattributed", force, "run", [span("name", "Unattributed calls"), span("outcome", "outside any run"), span("n", `${flat(loose).length} calls`)], callList(loose, force))] : [])]
      : [div("muted empty", EMPTY[filter] ?? (items.length ? "Nothing recorded" : "No agent runs recorded (tickets from before step 06 have none)."))])));
  if (box) box.scrollTop = top;
}

// The time card counts up while the ticket is live: only its own contents are rebuilt.
setInterval(() => {
  const box = $("debug");
  const last = state.detail?.timeline?.at(-1);
  const old = box.querySelector(".time-card");
  const column = last && state.statuses[last.status]?.column;
  if (!box.offsetParent || !old || !column || column === "Done" || column === "Stopped") return;
  old.replaceWith(timeCard());
}, 1000);

registerTab("debug", "Debug", renderDebug);

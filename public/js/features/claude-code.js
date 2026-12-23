import { $, api, el, stylesheet } from "../core/dom.js";
import { onRedraw } from "../core/state.js";
import { ago, toneIcon } from "../core/ui.js";

stylesheet("/css/features/claude-code.css");

// The board's Claude Code section: the Claude Code sessions running on this machine, read-only, by what they need
// from you. Each row: the session's name, its repo, its current step, and its task list as a track (click to see the
// steps). Idle sessions are folded into one line until you open them.
const GROUPS = [
  ["waiting", "Needs you", "attention", "Waiting for your answer or approval"],
  ["busy", "Working", "active", "Running a turn now"],
];
const POLL_MS = 10_000;

let data = null; // { sessions, hidden } once loaded
let showIdle = false;
const open = new Set(); // sessions whose steps are shown
const root = el("section", { className: "inbox-section claude-code", ariaLabel: "Claude Code", hidden: true });

function stepText(tasks) {
  const n = tasks.length;
  if (!n) return "No task list";
  const cur = tasks.findIndex(([, s]) => s === "in_progress");
  if (cur >= 0) return [`Step ${cur + 1} of ${n} · `, el("b", {}, tasks[cur][0])];
  const done = tasks.filter(([, s]) => s === "completed").length;
  const next = tasks.find(([, s]) => s === "pending");
  return done === n || !next ? `All ${n} steps done` : [`${done} of ${n} done · next `, el("b", {}, next[0])];
}

function sessionRow(s, tone) {
  const shown = open.has(s.id);
  const steps = s.tasks.length > 0;
  const title = el("button", { type: "button", className: "row-title", ariaExpanded: String(shown), disabled: !steps }, s.name);
  title.onclick = () => {
    if (shown) open.delete(s.id);
    else open.add(s.id);
    draw();
  };
  const cur = s.tasks.findIndex(([, st]) => st === "in_progress");
  const done = s.tasks.filter(([, st]) => st === "completed").length;
  const track = el("ol", { className: "phase-track", ariaLabel: `${done} of ${s.tasks.length} steps done` },
    ...s.tasks.map(([t, st], k) => el("li", { className: st === "completed" ? "done" : k === cur ? "now" : "", ariaHidden: "true" }, t)));
  const r = el("div", { className: "row" }, toneIcon(tone), title,
    el("span", { className: "line" }, el("span", { className: "repo-tag" }, s.repo), " ", ...[stepText(s.tasks)].flat()),
    el("span", { className: "when" }, ago(s.since)),
    ...(steps ? [el("div", { className: "phase" }, track)] : []),
    ...(steps && shown ? [el("ol", { className: "cc-steps" }, ...s.tasks.map(([t, st]) => el("li", { className: st }, t)))] : []));
  if (steps) r.onclick = (e) => !e.target.closest("button") && title.click();
  return r;
}

function draw() {
  if (!data?.sessions.length) return (root.hidden = true);
  const { sessions, hidden } = data;
  const known = new Set(GROUPS.map(([k]) => k));
  const idle = sessions.filter((s) => !known.has(s.status));
  const groups = GROUPS.map(([k, name, tone, note]) => [name, tone, note, sessions.filter((s) => s.status === k)]).filter(([, , , ss]) => ss.length);
  const toggle = el("button", { type: "button", className: "link", ariaExpanded: String(showIdle) }, `${idle.length} idle`);
  toggle.onclick = () => ((showIdle = !showIdle), draw());
  root.hidden = false;
  root.replaceChildren(
    el("h2", {}, "Claude Code", el("span", { className: "count" }, sessions.length)),
    el("p", { className: "cc-note" }, `Claude Code sessions running on this computer, read only.${hidden ? ` ${hidden} hidden: started through the Agent SDK (SDLCopilot's own agents and background helpers).` : ""}`),
    ...groups.map(([name, tone, note, ss]) => el("div", { className: `group tone-${tone === "attention" ? "active" : tone}` },
      el("h3", {}, name, el("span", { className: "group-count" }, `${ss.length} · ${note}`)), ...ss.map((s) => sessionRow(s, tone)))),
    ...(idle.length ? [el("div", { className: "group tone-neutral" }, el("h3", {}, toggle, el("span", { className: "group-count" }, "Turn finished; nothing running")), ...(showIdle ? idle.map((s) => sessionRow(s, "neutral")) : []))] : []),
  );
}

let loading = false; // one poll at a time: a slow answer is not overtaken by the next
async function load() {
  if (loading) return;
  loading = true;
  try {
    data = await api("GET", "/api/claude-code");
  } catch (err) {
    console.error(err);
    data = null; // the section hides; the next poll tries again
  } finally {
    loading = false;
  }
  draw();
}

// The board redraws by replacing its sections: put the section back each time, after what is live and before
// what is finished (Done, Stopped), so a session waiting for you is not under the week's history.
onRedraw("board", () => {
  const finished = $("board").querySelector(':scope > [aria-label="Done this week"], :scope > [aria-label="Stopped this week"]');
  $("board").insertBefore(root, finished);
  draw();
});
load();
setInterval(() => document.visibilityState === "visible" && load(), POLL_MS);

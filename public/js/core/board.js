import { $, api, costSpan, el, icon, money, report, say } from "./dom.js";
import { tiles } from "./charts.js";
import { select } from "./drawer.js";
import { updateTitle } from "./notify.js";
import { current as currentScreen, registerScreen, renderNav } from "./screens.js";
import { repoName, state, status } from "./state.js";

/** The status table's label, in its colour. */
export const pill = (t) => el("span", { className: `pill tone-${status(t).tone ?? "neutral"}` }, status(t).label ?? t.status);

// spec → plan → build → review → ship: the phases, then the steps statuses add after them (ship), as the server lists them.
const allSteps = () => [...new Set([...state.phases, ...Object.values(state.statuses).map((s) => s.step).filter((s) => s && s !== "finished")])];
const stepOf = (t, all) => (status(t).step === "finished" ? all.length : all.indexOf(status(t).step ?? t.phase));
export const STEP_NAMES = { spec: "Spec", plan: "Plan", plancheck: "Plan check", build: "Build", review: "Review", security: "Security", retro: "Retro", ship: "Ship" };

/** The phases as a track: done, the current one, to come. Its words are for the eye; the label says where it is. */
export function stepper(t) {
  const all = allSteps();
  const i = stepOf(t, all);
  const failed = status(t).tone === "danger";
  return el("ol", { className: "phase-track", ariaLabel: i < 0 ? "Not started" : i >= all.length ? "All steps done" : `Step ${i + 1} of ${all.length}: ${STEP_NAMES[all[i]] ?? all[i]}` },
    ...all.map((s, k) => el("li", { className: k < i ? "done" : k === i ? (failed ? "now failed" : "now") : "", ariaHidden: "true" }, STEP_NAMES[s] ?? s)));
}

/** Each tone's icon, on a tile of its colour. */
const ICONS = {
  danger: ["M10 3.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13z", "M10 6.8v3.7", "M10 13.2v.1"],
  attention: ["M4 4.5h12v8.5H9.5L6 16v-3H4z", "M7.5 8.75h5"],
  success: ["M4.5 10.5l3.5 3.5 7.5-8"],
  active: ["M6.5 4.5v11l9-5.5z"],
  neutral: ["M10 3.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13z", "M10 6.5V10l2.5 1.5"],
  merged: ["M6 3.4a1.6 1.6 0 1 0 0 3.2a1.6 1.6 0 0 0 0-3.2z", "M6 13.4a1.6 1.6 0 1 0 0 3.2a1.6 1.6 0 0 0 0-3.2z", "M14 13.4a1.6 1.6 0 1 0 0 3.2a1.6 1.6 0 0 0 0-3.2z", "M6 6.6v6.8", "M14 13.4V8.5A2.5 2.5 0 0 0 11.5 6H9", "M10.5 4.5L9 6l1.5 1.5"],
};
// Waiting for you is not a failure: the attention icon in the accent, so red and orange only ever mean something failed.
const COLOUR = { attention: "active" };
export const toneIcon = (tone) => el("span", { className: `tone-icon tone-${COLOUR[tone] ?? tone}`, ariaHidden: "true" }, icon(ICONS[tone] ?? ICONS.neutral));

/** How long ago, in plain words. */
export const ago = (ts) => {
  const m = Math.floor((Date.now() - ts) / 60_000);
  return m < 1 ? "just now" : m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h` : `${Math.floor(m / 1440)} d`;
};

// The home screen's four sections: every status column belongs to one.
const SECTIONS = { "Needs you": "needs", Queued: "working", Running: "working", "In review": "github", Done: "done", Stopped: "stopped" };
const sectionOf = (t) => SECTIONS[status(t).column];

// What a feature redraws with the board (issues: the backlog screen): render({ only }), only: the repo filter's repo.
const renders = [];
export const onRender = (render) => renders.push(render);

registerScreen({
  id: "tickets", section: "board", label: "Tickets", paths: ["M4 5.5h12", "M4 10h12", "M4 14.5h8"], tone: "attention",
  count: (repo) => [...state.tickets.values()].filter((t) => (!repo || t.repo === repo) && sectionOf(t) === "needs").length,
});

let showAll = false;
let showStopped = false;

/** The repo the filter shows: "" for all, also when the remembered one has no tickets any more. */
function filterRepo() {
  const saved = localStorage.getItem("repo-filter") ?? "";
  return [...state.tickets.values()].some((t) => t.repo === saved) ? saved : "";
}

/** Local Monday 00:00. */
function weekStart() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}
const midnight = () => new Date().setHours(0, 0, 0, 0);

function renderHeader() {
  const all = [...state.tickets.values()];
  const current = filterRepo();
  const repos = [...new Set(all.map((t) => t.repo))].sort((a, b) => repoName(a).localeCompare(repoName(b)));
  // Each repo's number for the screen on show (Tickets: waiting on you; Backlog: open issues), so a filter can't hide work.
  const screen = currentScreen();
  const segment = (repo, label) => {
    const n = screen.count(repo);
    // The number is the tooltip's too (a description, not part of the button's name).
    const b = el("button", { type: "button", title: `${repo || "All repositories"}${n ? ` · ${n} ${screen.label}` : ""}`, ariaPressed: String(repo === current) },
      label, ...(n ? [el("span", { className: "filter-count", ariaHidden: "true" }, String(n))] : []));
    b.onclick = () => {
      localStorage.setItem("repo-filter", repo);
      renderBoard();
    };
    return b;
  };
  $("repo-filter").replaceChildren(segment("", "All"), ...repos.map((r) => segment(r, repoName(r))));
}

/** Four numbers over the board: what waits for you, what runs, what's on GitHub, and what today cost. */
function stats(needs, working, github) {
  const by = (tone) => needs.filter((t) => (status(t).tone ?? "attention") === tone).length;
  const needSub = [[by("danger"), "failed"], [by("attention"), "to answer"], [by("success"), "to merge"]].filter(([n]) => n).map(([n, w]) => `${n} ${w}`).join(" · ");
  const queued = working.filter((t) => status(t).column === "Queued").length;
  const w = state.weekly;
  const heard = w && ago(w.at);
  const resets = w?.resetsAt && new Date(w.resetsAt).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" });
  const box = tiles([
    { label: "Needs you", value: String(needs.length), tone: needs.length ? (by("danger") ? "danger" : "active") : "neutral", sub: needSub || "nothing waiting" },
    { label: "Running", value: String(working.length - queued), tone: "active", sub: queued ? `${queued} queued` : "none queued" },
    { label: "On GitHub", value: String(github.length), tone: "merged", sub: github.length === 1 ? "pull request open" : "pull requests open" },
    {
      label: "Spent today", tone: "success",
      value: state.spentToday === null ? "…" : state.spentToday === undefined ? "unavailable" : money(state.spentToday),
      sub: w ? `${Math.max(0, Math.round((1 - w.used) * 100))}% of weekly plan left` : "all repositories",
      title: w ? `As of the last run (${heard === "just now" ? heard : `${heard} ago`})${resets ? `; resets ${resets}` : ""}` : "",
    },
  ]);
  box.classList.add("stats");
  box.setAttribute("role", "group");
  box.ariaLabel = "Summary";
  return box;
}

/** A ticket's row: title (the keyboard target), its line, and extras. The row itself opens the ticket on click. */
function row(t, ...parts) {
  const r = el("div", { className: `row${t.id === state.selectedId ? " selected" : ""}` }, ...parts);
  r.onclick = () => select(t.id);
  return r;
}
const title = (t) => el("button", { type: "button", className: "row-title" }, t.title);
const line = (...parts) => el("div", { className: "line" }, ...parts);

/** "item 3 of 7: title" while an item-by-item build runs, "stopped at item 3 of 7" when it stops; null otherwise. */
function taskText(t) {
  const p = t.taskProgress;
  if (!p) return null;
  return p.stopped ? `stopped at item ${p.n} of ${p.total}` : `item ${p.n} of ${p.total}: ${p.title}`;
}

// Only the oldest-waiting row's button is filled: one clear next thing to do, the others stay quiet.
const repoTag = (t) => el("span", { className: "repo-tag", title: t.repo }, repoName(t.repo));

// Only the oldest-waiting row's button is filled: one clear next thing to do, the others stay quiet.
function needsRow(t, primary) {
  const parts = [t.issue ? `#${t.issue.number}` : null, t.summary?.line ?? status(t).label, taskText(t)];
  const act = el("button", { type: "button", className: primary ? "primary action" : "action" }, t.summary?.action ?? "Open");
  act.onclick = (e) => {
    e.stopPropagation();
    select(t.id, { decision: true, tab: t.summary?.tab });
  };
  return row(t, toneIcon(status(t).tone ?? "attention"), title(t), line(repoTag(t), " ", parts.filter(Boolean).join(" · ")),
    el("span", { className: "when" }, `waiting ${ago(t.statusSince)}`), act);
}

function workingRow(t) {
  const queued = status(t).column === "Queued";
  const phase = queued ? "Waiting for a free slot" : t.summary?.phase ?? status(t).label;
  // A queued ticket has no track: an empty one reads as stuck.
  return row(t, toneIcon(queued ? "neutral" : "active"), title(t), line(repoTag(t), " ", [phase, taskText(t)].filter(Boolean).join(" · ")),
    el("span", { className: "when" }, ago(t.statusSince)), ...(queued ? [] : [el("div", { className: "phase" }, stepper(t))]));
}

function githubRow(t) {
  const pr = /\/pull\/(\d+)/.exec(t.prUrl ?? "");
  return row(t, toneIcon(status(t).tone === "danger" ? "danger" : "merged"), title(t), line(repoTag(t), " ", [pr ? `#${pr[1]}` : null, t.summary?.line ?? status(t).label].filter(Boolean).join(" · ")),
    el("span", { className: "when" }, `opened ${ago(t.prOpenedAt ?? t.statusSince)}`));
}

function chip(t) {
  const c = el("button", { type: "button", className: `chip${sectionOf(t) === "stopped" ? " stopped" : ""}${t.id === state.selectedId ? " selected" : ""}` },
    t.title, ...(taskText(t) ? [el("span", { className: "cost" }, taskText(t))] : []), costSpan(t));
  c.onclick = () => select(t.id);
  return c;
}

/**
 * The filtered repo's folder is gone (renamed or moved on disk): move its tickets to the folder it is now.
 * The same note across redraws (a running ticket redraws the board often), so a choice in its menu stays.
 */
let moved = null; // { repo, note, text }
function movedNote(repo) {
  const n = [...state.tickets.values()].filter((t) => t.repo === repo).length;
  const words = `${repo} isn't there any more. If you renamed or moved it, move its ${n} ticket${n === 1 ? "" : "s"} to where it is now:`;
  if (moved?.repo === repo && moved.repos === state.repos) return (moved.text.textContent = words), moved.note;
  const pick = el("select", { ariaLabel: "Its folder now" }, el("option", { value: "" }, "Choose its folder now"),
    ...state.repos.map((r) => el("option", { value: r.path, title: r.path }, r.name)));
  const move = el("button", { type: "button", disabled: true }, "Move tickets");
  pick.onchange = () => (move.disabled = !pick.value);
  move.onclick = async () => {
    move.disabled = true;
    try {
      const { repaired } = await api("POST", "/api/repos/moved", { from: repo, to: pick.value });
      localStorage.setItem("repo-filter", pick.value);
      if (!repaired) say("The tickets moved, but git could not relink their worktrees: run git worktree repair in the new folder.", null, "attention");
      await loadTickets();
    } catch (err) {
      report(err);
      move.disabled = false;
    }
  };
  const text = el("span", {}, words);
  moved = { repo, repos: state.repos, text, note: el("p", { className: "moved-note", role: "note" }, text, pick, move) };
  return moved.note;
}

const section = (name, heading, ...body) => el("section", { className: "inbox-section", ariaLabel: name }, el("h2", {}, name, ...heading), ...body);

// What waits for you, by what it asks of you: failures first, then answers, then merges.
const GROUPS = [["danger", "Something failed"], ["attention", "Waiting for your answer"], ["success", "Ready to merge"]];
function needsSection(needs) {
  const groups = GROUPS.map(([tone, name]) => [tone, name, needs.filter((t) => (status(t).tone ?? "attention") === tone || (tone === "attention" && !GROUPS.some(([g]) => g === (status(t).tone ?? "attention"))))]).filter(([, , ts]) => ts.length);
  const first = needs[0]?.id;
  return section("Needs you", [],
    ...groups.map(([g, name, ts]) => el("div", { className: `group tone-${COLOUR[g] ?? g}` }, el("h3", {}, name, el("span", { className: "group-count" }, ts.length)), ...ts.map((t) => needsRow(t, t.id === first)))));
}

function doneSection(done) {
  const body = [el("div", { className: "chips" }, ...(showAll ? done : done.slice(0, 8)).map(chip))];
  if (done.length > 8) {
    const t = el("button", { type: "button", className: "link" }, showAll ? "Show less" : "Show all");
    t.onclick = () => {
      showAll = !showAll;
      renderBoard();
    };
    body.push(t);
  }
  return section("Done this week", [el("span", { className: "count" }, done.length)], ...body);
}

/** Cancelled, PR closed: apart from done. A failed or interrupted ticket is your turn (Needs you), not here. */
function stoppedSection(stopped) {
  const b = el("button", { type: "button", className: "link", ariaExpanded: String(showStopped) }, `${stopped.length} stopped`);
  b.onclick = () => {
    showStopped = !showStopped;
    renderBoard();
  };
  return el("section", { className: "inbox-section", ariaLabel: "Stopped this week" }, el("h2", {}, b), ...(showStopped ? [el("div", { className: "chips" }, ...stopped.map(chip))] : []));
}

/** One column: Needs you, Working on it, On GitHub, Done this week. */
export function renderBoard() {
  if (!state.ticketsLoaded) return; // the page's "Loading tickets…" (or the no-key notice) stays
  renderHeader();
  const only = filterRepo();
  const mine = [...state.tickets.values()].filter((t) => !only || t.repo === only);
  const of = (name) => mine.filter((t) => sectionOf(t) === name).sort((a, b) => a.statusSince - b.statusSince);
  const needs = of("needs");
  const working = of("working");
  const github = of("github");
  const since = weekStart();
  const finished = mine.filter((t) => ["done", "stopped"].includes(sectionOf(t)) && t.statusSince >= since).sort((a, b) => b.statusSince - a.statusSince);
  const sections = [];
  if (only && state.missingRepos.includes(only)) sections.push(movedNote(only));
  if (!state.tickets.size) {
    sections.push(el("p", { className: "calm" }, "No tickets yet. Start one with New ticket."));
  } else {
    sections.push(stats(needs, working, github));
    sections.push(needs.length ? needsSection(needs) : section("Needs you", [], el("p", { className: "calm" }, "Nothing needs you")));
    const cols = [];
    if (working.length) cols.push(section("Working on it", [el("span", { className: "count" }, working.length)], ...working.map(workingRow)));
    if (github.length) cols.push(section("On GitHub", [el("span", { className: "count" }, github.length)], ...github.map(githubRow)));
    if (cols.length) sections.push(el("div", { className: "board-cols" }, ...cols));
    const done = finished.filter((t) => sectionOf(t) === "done");
    const stopped = finished.filter((t) => sectionOf(t) === "stopped");
    if (done.length) sections.push(doneSection(done));
    if (stopped.length) sections.push(stoppedSection(stopped));
  }
  $("board").replaceChildren(...sections);
  for (const render of renders) render({ only });
  renderNav();
  updateTitle(); // all repos, whatever the filter shows
}

let spendLoading = false;
/** What the agent cost since local midnight, across every ticket. */
export async function loadSpend() {
  if (spendLoading) return;
  spendLoading = true;
  try {
    state.spentToday = (await api("GET", `/api/spend?since=${midnight()}`)).usd;
    state.weekly = (await api("GET", "/api/plan")).weekly;
    renderBoard();
  } catch (err) {
    console.error(err);
    if (state.spentToday === null) (state.spentToday = undefined), renderBoard(); // a later minute tries again
  } finally {
    spendLoading = false;
  }
}

export async function loadTickets() {
  const data = await api("GET", "/api/tickets");
  state.tickets.clear();
  for (const t of data.tickets) state.tickets.set(t.id, t);
  state.missingRepos = data.missingRepos ?? [];
  state.ticketsLoaded = true;
  renderBoard();
  loadSpend();
}

// Waiting and running times move on: redraw at least once a minute.
setInterval(() => {
  renderBoard();
  loadSpend();
}, 60_000);

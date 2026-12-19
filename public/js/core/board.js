import { $, api, costSpan, el, money, report } from "./dom.js";
import { select } from "./drawer.js";
import { updateTitle } from "./notify.js";
import { current as currentScreen, registerScreen, renderNav } from "./screens.js";
import { repoName, state, status } from "./state.js";

/** The status table's label, in its colour. */
export const pill = (t) => el("span", { className: `pill tone-${status(t).tone ?? "neutral"}` }, status(t).label ?? t.status);

// spec → plan → build → review → ship: the phases, then the steps statuses add after them (ship), as the server lists them.
const allSteps = () => [...new Set([...state.phases, ...Object.values(state.statuses).map((s) => s.step).filter((s) => s && s !== "finished")])];
const stepOf = (t, all) => (status(t).step === "finished" ? all.length : all.indexOf(status(t).step ?? t.phase));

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
  const running = all.filter((t) => status(t).column === "Running").length;
  const spent = state.spentToday === null ? "loading today's cost…" : state.spentToday === undefined ? "today's cost unavailable" : `${money(state.spentToday)} today`;
  const w = state.weekly;
  const week = w ? ` · ${Math.max(0, Math.round((1 - w.used) * 100))}% of weekly plan left` : "";
  $("today").textContent = `${running} running · ${spent}${week}`;
  const heard = w && ago(w.at);
  const resets = w?.resetsAt && new Date(w.resetsAt).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" });
  $("today").title = w ? `As of the last run (${heard === "just now" ? heard : `${heard} ago`})${resets ? `; resets ${resets}` : ""}` : "";
}

/** A ticket's row: title (the keyboard target), its line, and extras. The row itself opens the ticket on click. */
function row(t, ...parts) {
  const r = el("div", { className: `row${t.id === state.selectedId ? " selected" : ""}` }, ...parts);
  r.onclick = () => select(t.id);
  return r;
}
const title = (t) => el("button", { type: "button", className: "row-title" }, t.title);
const line = (text) => el("div", { className: "line" }, text);

/** "item 3 of 7: title" while an item-by-item build runs, "stopped at item 3 of 7" when it stops; null otherwise. */
function taskText(t) {
  const p = t.taskProgress;
  if (!p) return null;
  return p.stopped ? `stopped at item ${p.n} of ${p.total}` : `item ${p.n} of ${p.total}: ${p.title}`;
}

// Only the oldest-waiting row's button is filled: one clear next thing to do, the others stay quiet.
function needsRow(t, i) {
  const parts = [repoName(t.repo), t.issue ? `#${t.issue.number}` : null, t.summary?.line ?? status(t).label, taskText(t), `waiting ${ago(t.statusSince)}`];
  const act = el("button", { type: "button", className: i === 0 ? "primary action" : "action" }, t.summary?.action ?? "Open");
  act.onclick = (e) => {
    e.stopPropagation();
    select(t.id, { decision: true, tab: t.summary?.tab });
  };
  return row(t, el("span", { className: `dot tone-${status(t).tone ?? "neutral"}`, ariaHidden: "true" }), title(t), line(parts.filter(Boolean).join(" · ")), act);
}

function workingRow(t) {
  const all = allSteps();
  const i = stepOf(t, all);
  const queued = status(t).column === "Queued";
  const phase = (t.summary?.phase ?? status(t).label) + (!queued && i >= 0 ? ` · step ${i + 1} of ${all.length}` : "");
  // A queued ticket has no bar: an empty one reads as stuck.
  const bar = queued || i < 0 ? [] : [el("div", { className: "phase" }, el("progress", { className: "thin", max: all.length, value: i + 1, ariaHidden: "true" }))];
  return row(t, title(t), line([repoName(t.repo), phase, taskText(t)].filter(Boolean).join(" · ")), ...bar, el("span", { className: "when" }, ago(t.statusSince)));
}

function githubRow(t) {
  const pr = /\/pull\/(\d+)/.exec(t.prUrl ?? "");
  return row(t, title(t), line([pr ? `#${pr[1]}` : null, t.summary?.line ?? status(t).label].filter(Boolean).join(" · ")),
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
      if (!repaired) alert("The tickets moved, but git could not relink their worktrees: run git worktree repair in the new folder.");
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

/** Failed, interrupted, cancelled, PR closed: apart from done, so a failure never reads as finished. */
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
    const tone = needs.some((t) => status(t).tone === "danger") ? "danger" : "attention";
    sections.push(needs.length
      ? section("Needs you", [el("span", { className: `count tone-${tone}` }, needs.length)], ...needs.map((t, i) => needsRow(t, i)))
      : section("Needs you", [], el("p", { className: "calm" }, "Nothing needs you")));
    if (working.length) sections.push(section("Working on it", [], ...working.map(workingRow)));
    if (github.length) sections.push(section("On GitHub", [], ...github.map(githubRow)));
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
    renderHeader();
  } catch (err) {
    console.error(err);
    if (state.spentToday === null) (state.spentToday = undefined), renderHeader(); // a later minute tries again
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

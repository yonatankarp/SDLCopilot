import { $, api, el, githubLink, loadFailed, loading, money, report, stylesheet } from "../core/dom.js";
import { current, registerScreen } from "../core/screens.js";
import { registerHead } from "../core/drawer.js";
import { openNewTicket, prefillTicket, registerTicketPart } from "../core/new-ticket.js";
import { onRedraw, redraw, repoName, shownRepo, state } from "../core/state.js";
import { claimText, orderBacklog } from "./issues/deps.js";
import { dependencyGraph } from "./issues/graph.js";

// Issues: for a repo on GitHub, the new-ticket dialog offers its open issues. Picking one fills the request with
// the issue as the server renders it (you can still edit it), and the ticket is linked: the server comments on
// the issue and the PR closes it.

stylesheet("/css/features/issues.css");
const link = el("button", { type: "button", className: "link-button" }, "Start from an issue");
const label = el("span");
const unlinkButton = el("button", { type: "button", ariaLabel: "Unlink the issue" }, "✕");
const chip = el("span", { className: "issue-chip", hidden: true }, label, unlinkButton);
const list = el("div", { id: "issue-list", ariaLabel: "Open issues", hidden: true });
list.setAttribute("role", "group");
const issue = el("input", { type: "hidden", name: "issue" }); // the linked issue's number, sent with the ticket
const note = el("span"); // loading, or what failed
const row = el("div", { id: "issue-row", hidden: true }, link, chip, note, issue, list);
let repo = ""; // the dialog's repo
let issues = [];
let pick = 0; // the latest issue pick; one that isn't, when its issue arrives, was taken back (another form, repo, reset, issue)

function unlink() {
  pick++;
  issue.value = "";
  chip.hidden = true;
  link.hidden = false;
  list.hidden = true;
  note.replaceChildren(); // what it was loading or failing on is no longer asked for
}

async function load() {
  const asked = repo;
  list.hidden = true;
  list.replaceChildren(); // another repo's issue number must not go with the ticket, even while this one loads
  issues = [];
  if (!asked) return (row.hidden = true), unlink();
  link.hidden = true;
  note.replaceChildren(loading("Looking for open issues…"));
  row.hidden = false;
  try {
    const { github, issues: open } = await api("GET", `/api/issues?repo=${encodeURIComponent(asked)}`);
    if (repo !== asked) return; // the repo changed meanwhile: that change unlinked and reloads
    note.replaceChildren();
    if (!github) return (row.hidden = true), unlink(); // not on GitHub: no row, so no hidden link either
    issues = open;
    list.replaceChildren(...issues.map((i) => {
      const b = el("button", { type: "button" }, `#${i.number} ${i.title}`);
      b.dataset.number = String(i.number);
      // Open blockers only (the server dropped the closed ones); the issue can still be picked.
      const by = i.blockedBy ?? [];
      const links = by.flatMap((k, n) => {
        const [r, num] = k.split("#");
        const a = el("a", { href: `https://github.com/${r}/issues/${num}`, target: "_blank", rel: "noopener noreferrer" }, r.toLowerCase() === github?.toLowerCase() ? `#${num}` : k);
        return n ? [", ", a] : [a];
      });
      return el("div", { className: "issue-option" }, b, i.claim ? claimBadge(i) : "", ...(links.length ? [el("span", { className: "blocked-by" }, "blocked by ", ...links)] : []));
    }));
    link.disabled = !issues.length;
    link.textContent = issues.length ? "Start from an issue" : "No open issues";
    link.hidden = !!issue.value;
    chip.hidden = !issue.value;
    row.hidden = false;
  } catch (err) {
    if (repo !== asked) return;
    unlink(); // a link from before must not go with the ticket
    link.hidden = true;
    note.replaceChildren(loadFailed("the issues", err));
  }
}

/** Who is on it already; a pull request is a link. */
function claimBadge(i) {
  const { pr } = i.claim;
  const text = claimText(i);
  return pr ? el("a", { className: "claimed", href: pr.url, target: "_blank", rel: "noopener noreferrer" }, text) : el("span", { className: "claimed" }, text);
}

link.onclick = () => {
  list.hidden = false;
  list.querySelector("button")?.focus();
};

list.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  e.preventDefault(); // keeps the dialog open
  e.stopPropagation();
  list.hidden = true;
  link.focus();
});

list.addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  list.hidden = true; // the link stays: another issue can still be picked while this one loads
  pickIssue(button.dataset.number);
});

/** Links issue n of the dialog's repo and fills the dialog from it. */
async function pickIssue(n) {
  const mine = ++pick;
  note.replaceChildren(loading(`Loading #${n}…`));
  try {
    const found = await api("GET", `/api/issues/${n}?repo=${encodeURIComponent(repo)}`);
    if (mine !== pick) return; // taken back meanwhile
    note.replaceChildren();
    issue.value = n;
    label.textContent = `From #${n} ${found.title}`;
    chip.hidden = false;
    link.hidden = true;
    // Filed through an issue form: the server's match, filled in. Otherwise free text in Blank.
    prefillTicket({ title: found.title, prompt: found.request, form: found.prefill?.form, answers: found.prefill?.answers, appendix: found.appendix });
  } catch (err) {
    if (mine !== pick) return;
    unlink();
    note.replaceChildren(loadFailed(`#${n}`, err));
  }
}

unlinkButton.onclick = () => {
  unlink();
  link.focus();
};

registerTicketPart({
  node: row, place: "repo",
  value: () => (issue.value ? { issue: issue.value } : {}),
  onRepo: (r) => {
    repo = r;
    unlink();
    load();
  },
  onOpen: (r) => {
    repo = r;
    load();
  },
  // Picking another form yourself is another request: the ticket is no longer that issue's (no comment, no Closes).
  onForm: unlink,
  onReset: unlink,
});

// The drawer links the ticket's issue.
registerHead((t) => [t.issue && githubLink(t.issue.url, `${t.issue.repo}#${t.issue.number} ↗`, { title: "The issue this ticket came from" })].filter(Boolean));

// The backlog: the open issues of the repos you have tickets in, less those a ticket came from, each after the issues
// it waits for (deps.js). Read from GitHub when those repos change and each time you open it; nothing is stored or
// posted until you press Start.
let backlog = { key: null, loading: false, issues: [] };
let showGraph = false; // the backlog as a dependency graph instead of a list

async function loadBacklog(force = false) {
  const repos = [...new Set([...state.tickets.values()].map((t) => t.repo))].sort();
  const key = repos.join("\n");
  if (backlog.loading || (!force && key === backlog.key)) return;
  backlog.loading = true;
  const answers = await Promise.all(repos.map((repo) =>
    api("GET", `/api/issues?repo=${encodeURIComponent(repo)}`).then((d) => ({ repo, ...d }), (err) => (console.error(err), null))));
  const seen = new Set();
  const found = [];
  for (const a of answers) {
    if (!a?.github || seen.has(a.github)) continue; // not on GitHub; or a second checkout of one GitHub repo: its issues once
    seen.add(a.github);
    found.push(...a.issues.map((i) => ({ ...i, repo: a.repo, github: a.github, key: `${a.github}#${i.number}` })));
  }
  // An issue a ticket came from still blocks what waits for it, so it's ordered with the rest and hidden after.
  backlog = { key, loading: false, issues: orderBacklog(found) };
  redraw("board");
}

// Suggested dependencies: the agent reads the backlog and proposes links it doesn't state; each waits for Accept or
// Dismiss. An accepted one orders the backlog in this lab (GitHub's issue isn't changed).
let suggested = { available: false, links: [], busy: false, note: "" };

async function loadSuggestions() {
  try {
    const { links, available } = await api("GET", "/api/issues/suggestions");
    suggested = { ...suggested, links, available };
  } catch (err) {
    console.error(err);
  }
  redraw("board");
}

/** Suggests links among the open issues of the tab on show: its repo, or ("") every repo. */
async function suggest(only) {
  suggested = { ...suggested, busy: true, note: "" };
  redraw("board");
  try {
    const repos = only ? [only] : [...new Set(backlog.issues.map((i) => i.repo))];
    const { links, costUsd } = await api("POST", "/api/issues/suggestions", { repos });
    const n = links.filter((l) => !only || backlog.issues.some((i) => i.key === l.issue && i.repo === only)).length;
    suggested = { ...suggested, links, note: `${n ? `${n} suggestion${n === 1 ? "" : "s"}` : "No new dependencies found"}${costUsd ? ` · ${money(costUsd)}` : " · nothing changed since the last run"}` };
  } catch (err) {
    suggested = { ...suggested, note: `Couldn't suggest: ${err.message}` };
  }
  suggested.busy = false;
  redraw("board");
}

async function decide(link, accept) {
  try {
    const { links } = await api("POST", "/api/issues/suggestions/decide", { ...link, accept });
    suggested = { ...suggested, links, note: `${accept ? "Accepted" : "Dismissed"}: ${linkText(link)}` };
    if (accept) await loadBacklog(true); // it orders the backlog now
    redraw("board");
  } catch (err) {
    report(err);
  }
}

/** Accepts every suggestion shown, one after another, then orders the backlog once. */
async function acceptAll(links) {
  let done = 0;
  try {
    for (const link of links) {
      const { links: left } = await api("POST", "/api/issues/suggestions/decide", { ...link, accept: true });
      suggested = { ...suggested, links: left };
      done++;
    }
  } catch (err) {
    report(err);
  }
  suggested.note = `Accepted ${done} suggestion${done === 1 ? "" : "s"}`;
  await loadBacklog(true);
  redraw("board");
}

function acceptAllBar(links) {
  const all = el("button", { type: "button", className: "action" }, `Accept all ${links.length}`);
  all.onclick = () => ((all.disabled = true), acceptAll(links));
  return el("div", { className: "accept-all" }, all);
}

/** "#5 waits on #6", each in its issue's own words (refText). */
function linkText(link) {
  const issue = backlog.issues.find((i) => i.key === link.issue);
  const ref = (key) => (issue ? refText(issue, key) : key);
  return `${ref(link.issue)} waits on ${ref(link.blockedBy)}`;
}

function suggestionRow(link) {
  const accept = el("button", { type: "button", className: "action" }, "Accept");
  accept.onclick = () => decide(link, true);
  const dismiss = el("button", { type: "button", className: "link-button" }, "Dismiss");
  dismiss.onclick = () => decide(link, false);
  return el("div", { className: "row backlog suggestion" },
    el("div", { className: "row-title" }, linkText(link)),
    el("div", { className: "line" }, link.reason),
    el("div", { className: "action" }, dismiss, accept));
}

/** Opens the new-ticket dialog on the issue's repo, with the issue picked: you still read it before Create ticket. */
async function startFrom(i) {
  if (!state.repos.some((r) => r.path === i.repo)) return report(new Error(`${repoName(i.repo)} isn't one of the repos you can pick`));
  await openNewTicket({ repo: i.repo }); // the repo's forms first: arriving after the issue, they would replace what it filled in
  await pickIssue(String(i.number));
}

/** "#12" in the issue's own repo, "name#12" in another. */
const refText = (i, key) => (key.startsWith(`${i.github.toLowerCase()}#`) ? key.slice(i.github.length) : key.slice(key.indexOf("/") + 1));

function backlogRow(i, anyBlocked) {
  const start = el("button", { type: "button", className: "action" }, "Start");
  start.onclick = () => startFrom(i);
  const name = el("a", { className: "row-title", href: `https://github.com/${i.github}/issues/${i.number}`, target: "_blank", rel: "noopener noreferrer" }, `#${i.number} ${i.title}`);
  const deps = i.cycle ? [el("span", { className: "dep cycle", title: "These issues wait on each other, so they can't be ordered" }, "In a dependency cycle")] : [];
  if (i.claim) deps.unshift(claimBadge(i));
  if (i.ready && anyBlocked && !i.claim) deps.push(el("span", { className: "dep ready" }, "Ready"));
  for (const b of i.blockers) {
    const [repo, n] = b.split("#");
    deps.push(el("a", { className: "dep blocked", href: `https://github.com/${repo}/issues/${n}`, target: "_blank", rel: "noopener noreferrer" }, `Blocked by ${refText(i, b)}`));
  }
  return el("div", { className: "row backlog" }, name, el("div", { className: "line" }, ...deps, [repoName(i.repo), ...i.labels].join(" · ")), start);
}

// The Backlog screen: Suggest dependencies, the suggestions, then the issues as a list (each with Start) or a graph.
// Its count: the open issues without a ticket, in one repo or ("") all of them.
const takenIssues = () => new Set([...state.tickets.values()].filter((t) => t.issue).map((t) => `${t.issue.repo}#${t.issue.number}`));
function openIssues(only, taken = takenIssues()) {
  return backlog.issues.filter((i) => (!only || i.repo === only) && !taken.has(`${i.github}#${i.number}`));
}
let suggestionsAsked = false;
registerScreen({
  id: "backlog", label: "Backlog", paths: ["M3.5 6.5h13v9.5h-13z", "M5.5 4h9", "M8 10h4"],
  count: (repo) => openIssues(repo).length,
  onShow: () => {
    drawBacklog(); // what it had; issues closed on GitHub since are gone when it answers
    void loadBacklog(true);
  },
});

// With the board: the issues are read again when the repos you have tickets in change (the menu counts them), and
// the screen is drawn only while it is shown.
onRedraw("board", () => {
  void loadBacklog();
  if (!suggestionsAsked) (suggestionsAsked = true), void loadSuggestions();
  if (current().id === "backlog") drawBacklog();
});

/** The list: what you can start, then what someone is on already. */
function backlogGroups(open) {
  const anyBlocked = open.some((o) => o.blockers.length);
  const rows = (issues) => el("div", { className: "backlog-list" }, ...issues.map((i) => backlogRow(i, anyBlocked)));
  const claimed = open.filter((i) => i.claim);
  const free = open.filter((i) => !i.claim);
  return [
    ...(free.length ? [rows(free)] : []),
    ...(claimed.length ? [el("section", { className: "claimed-issues", ariaLabel: "Someone is on these" }, el("h3", {}, "Someone is on these"),
      el("p", { className: "muted" }, "Auto-start leaves them alone. You can still start one yourself."), rows(claimed))] : []),
  ];
}

function drawBacklog() {
  const only = shownRepo();
  const taken = takenIssues();
  const open = openIssues(only, taken);
  const root = $("backlog");
  if (backlog.key === null) return root.replaceChildren(loading("Loading issues…"));
  if (!open.length) return root.replaceChildren(el("p", { className: "calm" }, `No open issues without a ticket in ${only ? repoName(only) : "the repos you have tickets in"}.`));
  // Suggestions between issues still in the backlog (one closed since drops out), for the repo on show.
  const byKey = new Map(backlog.issues.map((i) => [i.key, i]));
  const links = suggested.links.filter((l) => byKey.has(l.blockedBy) && byKey.has(l.issue) && (!only || byKey.get(l.issue).repo === only));
  const tools = [];
  // The graph keeps an issue a ticket came from: what waits on it still waits.
  const multi = new Set(backlog.issues.map((i) => i.github)).size > 1;
  const label = (i) => (multi ? `${i.github.split("/")[1]}#${i.number}` : `#${i.number}`);
  const graph = showGraph && dependencyGraph(backlog.issues.filter((i) => !only || i.repo === only), { label, taken: (i) => taken.has(`${i.github}#${i.number}`), start: startFrom });
  const view = (asGraph, text) => {
    const b = el("button", { type: "button", ariaPressed: String(showGraph === asGraph) }, text);
    b.onclick = () => ((showGraph = asGraph), redraw("board"));
    return b;
  };
  tools.push(el("div", { className: "segmented", role: "group", ariaLabel: "Show the backlog as" }, view(false, "List"), view(true, "Graph")));
  if (suggested.available && backlog.issues.filter((i) => !only || i.repo === only).length > 1) {
    const button = el("button", { type: "button", disabled: suggested.busy }, suggested.busy ? "Suggesting…" : "Suggest dependencies");
    button.onclick = () => suggest(only);
    tools.push(button);
  }
  if (suggested.note) tools.push(el("span", { className: "suggest-note", role: "status" }, suggested.note));
  root.replaceChildren(
    el("div", { className: "suggest-bar" }, el("h2", {}, `${open.length} open issue${open.length === 1 ? "" : "s"}`), ...tools),
    ...(links.length ? [el("div", { role: "group", ariaLabel: "Suggested dependencies", className: "backlog-list" }, ...links.map(suggestionRow), acceptAllBar(links))] : []),
    ...(graph ? [graph] : backlogGroups(open)));
}

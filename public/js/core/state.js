// What the modules share. One object: a module can't reassign another module's exported variable, only change
// an object's fields.
export const state = {
  tickets: new Map(),
  ticketsLoaded: false, // until then the board keeps saying "Loading tickets…", not "No tickets yet"
  /** From GET /api/statuses: the board's columns, and what each status allows (statuses.ts on the server). */
  columns: [],
  statuses: {},
  /** The steps' labels where a step isn't its name capitalised (GET /api/statuses: plancheck → Plan check). */
  steps: {},
  /** The phases, in order (from GET /api/models): the model pickers and the steps on a card. */
  phases: [],
  /** The repos you can pick (GET /api/repos). */
  repos: [],
  missingRepos: [], // folders tickets point to that are gone
  /** What the agent cost since local midnight (GET /api/spend). */
  spentToday: null, // null: not loaded yet; undefined: it failed
  /** The plan's 7-day window as the last run saw it (GET /api/plan): { used: 0-1, resetsAt, at }, or null: not known. */
  weekly: null,
  selectedId: null,
  /** The selected ticket's GET /api/tickets/:id answer: ticket, items, and what features add (github, timeline…). */
  detail: null,
  items: [],
  detailRev: 0, // counts setDetail calls
  itemsRev: 0, // counts changes to items
  detailError: null, // the open ticket's detail didn't load
  live: null, // { kind, text } streaming text for the selected ticket
};

export const status = (t) => state.statuses[t.status] ?? {};

/** What the page calls a phase or step: the server's label, else its name capitalised. */
export const stepLabel = (s) => state.steps[s] ?? s[0].toUpperCase() + s.slice(1);

/** A repo's short name: from the picker's list (GitHub clones are owner/name), else the folder's name. */
export const repoName = (p) => state.repos.find((r) => r.path === p)?.name ?? p.split(/[\\/]/).pop();

/** The repo the board's filter shows: "" for all, also when the remembered one has no tickets any more. */
export function shownRepo() {
  const saved = localStorage.getItem("repo-filter") ?? "";
  return [...state.tickets.values()].some((t) => t.repo === saved) ? saved : "";
}

// One redraw path. Modules change tickets, items and the detail through the setters below, never by hand, and say
// which part of the page they touched: "board" (the screens under the header), "ticket" (the open ticket's head and
// Now) or "items" (its open tab). What draws a part registers with onRedraw; it runs once a frame, however many
// changes came in. A hidden tab gets no frames, so it redraws on a timer instead (the tab title still counts).
const PARTS = ["board", "ticket", "items"];
const draws = Object.fromEntries(PARTS.map((p) => [p, []]));
const dirty = new Set();
let pending = false;

/** draw() runs when `part` changed, after the parts before it (board, then ticket, then items). */
export const onRedraw = (part, draw) => draws[part].push(draw);

export function redraw(...parts) {
  for (const p of parts) dirty.add(p);
  if (pending) return;
  pending = true;
  (document.hidden ? (f) => setTimeout(f, 50) : requestAnimationFrame)(flush);
}

function flush() {
  pending = false;
  const parts = PARTS.filter((p) => dirty.has(p));
  dirty.clear();
  for (const p of parts) for (const draw of draws[p]) draw();
}

const open = (id) => id === state.selectedId;
/** All tickets, from the server's list. */
export function setTickets(list, missingRepos = []) {
  state.tickets.clear();
  for (const t of list) state.tickets.set(t.id, t);
  state.missingRepos = missingRepos;
  state.ticketsLoaded = true;
  redraw("board", ...(state.tickets.has(state.selectedId) ? ["ticket", "items"] : []));
}
/** One ticket, new or changed. */
export function setTicket(t) {
  state.tickets.set(t.id, t);
  redraw("board", ...(open(t.id) ? ["ticket", "items"] : []));
}
/**
 * The open ticket's detail (GET /api/tickets/:id). `detailRev` and `itemsRev` count the changes, so a screen can
 * tell whether anything it reads changed without comparing the detail itself.
 */
export function setDetail(detail, { items = detail?.items ?? [] } = {}) {
  state.detail = detail;
  state.items = items;
  state.detailRev++;
  state.itemsRev++;
  redraw("ticket", "items");
}
/** An item of the open ticket, new or changed in place. */
export function setItem(it) {
  if (!open(it.ticketId)) return;
  const i = state.items.findIndex((x) => x.id === it.id);
  if (i >= 0) state.items[i] = it;
  else state.items.push(it);
  state.itemsRev++;
  redraw("items");
}

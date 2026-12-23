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
  live: null, // { kind, text } streaming text for the selected ticket
};

export const status = (t) => state.statuses[t.status] ?? {};

/** What the page calls a phase or step: the server's label, else its name capitalised. */
export const stepLabel = (s) => state.steps[s] ?? s[0].toUpperCase() + s.slice(1);

/** A repo's short name: from the picker's list (GitHub clones are owner/name), else the folder's name. */
export const repoName = (p) => state.repos.find((r) => r.path === p)?.name ?? p.split(/[\\/]/).pop();

import { loadTickets } from "./core/board.js";
import { $, api, loadFailed, report } from "./core/dom.js";
import { connect } from "./core/events.js";
import { loadModels } from "./core/models.js";
import { loadRepos } from "./features/tickets/repos.js";
import { redraw, state } from "./core/state.js";
// Features that plug into the drawer (item cards, tabs, head actions). Add a feature: one line here.
import "./core/statuses.js";
import "./core/requests.js";
import "./features/gates.js";
import "./features/retro.js";
import "./features/checks.js";
import "./features/testsfirst.js";
import "./features/visual.js";
import "./features/review.js";
import "./features/security.js";
import "./features/ship.js";
import "./features/issues.js";
import "./features/debug.js";
import "./features/report.js";
import "./features/claude-code.js";
import "./core/settings.js";
import { showScreen } from "./core/screens.js";

// Nothing waits for anything: each part draws now and fills in when its data arrives.
// The board's columns and what each status allows come from the server (statuses.ts): one table, not two.
showScreen(); // every feature has added its screen
connect();
const statuses = api("GET", "/api/statuses").then(({ columns, statuses, steps }) => Object.assign(state, { columns, statuses, steps }), report);
statuses
  .then(loadTickets) // a ticket's section comes from its status
  .catch((err) => $("board").querySelector(".no-key") || $("board").replaceChildren(loadFailed("the tickets", err)));
statuses.then(loadModels).then(() => redraw("board")); // the phases, by their labels: the steps on a card
loadRepos();

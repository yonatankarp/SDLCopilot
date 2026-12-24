import { $, api, ask, duration, el, money, report } from "./dom.js";
import { placeEarlier, renderConversation, resetPages } from "./conversation.js";
import { keepOne } from "./keep.js";
import { onRedraw, redraw, repoName, setDetail, setTicket, state, status } from "./state.js";
import { ago, roveTabs, stepper, toneIcon } from "./ui.js";

// The ticket drawer. Features plug in through small registries instead of editing this file: tabs next to the
// conversation (registerTab), parts of the head (registerHead), a Now screen per status (registerNow); item cards
// are the conversation's (conversation.js). One tab, read like a chat: the conversation in time order, then the
// Now screen (what waits for you), last.

const tabs = [{ id: "now", render: () => (renderNow(), renderConversation(nowItem)) }];
const heads = []; // (ticket) → nodes, shown in the muted line of Now
const nows = new Map(); // status → { render(ticket) → { turn, say, next, body, bar, banner }, reads, keeps }
let tab = "now";
let lastStatus = null;
let kept = null; // the screen waiting for you, kept across redraws (keep.js)
let opener = null; // what had the focus when the drawer opened: it gets it back on close
const syncTabs = roveTabs($("tabs"));
function forgetDrafts() {
  kept = null;
  $("drawer-head").querySelector(".ask")?.remove(); // a Cancel asked on another ticket
}

export const registerHead = (render) => heads.push(render);
/**
 * The Now screen of a status (or several): render(ticket) → { turn: "you" | "lab", say, next, body: Node[], bar?: Node,
 * banner?: Node[], item? }. `item`: the conversation's item the screen shows (the spec waiting, the question): the
 * conversation leaves it out. `banner`: buttons in the turn banner.
 * reads: the item kinds it shows, so it is drawn again when one changes in place (a new item always redraws it).
 * keeps: the item kinds it waits on; while that item is pending and unchanged, the screen keeps its nodes, so what
 * you chose or typed, and the focus, survive the redraw.
 */
export const registerNow = (statuses, render, { reads = [], keeps = [] } = {}) =>
  [statuses].flat().forEach((s) => nows.set(s, { render, reads, keeps }));

/** A tab and its panel, after the conversation. */
export function registerTab(id, label, render) {
  tabs.push({ id, render });
  $("tabs").append(el("button", { type: "button", role: "tab", id: `tab-${id}`, ariaSelected: "false", onclick: () => show(id) }, label));
  $("now").after(el("div", { id, role: "tabpanel", hidden: true }));
  $(id).setAttribute("aria-labelledby", `tab-${id}`);
  $(`tab-${id}`).setAttribute("aria-controls", id);
  syncTabs();
}

function show(id) {
  tab = id;
  for (const t of tabs) {
    $(`tab-${t.id}`).ariaSelected = String(t.id === id);
    $(t.id).hidden = t.id !== id;
  }
  syncTabs();
  if (id === "now") {
    $("tab-now").classList.remove("unseen");
    $("tab-now").removeAttribute("aria-label");
  }
  placeReply();
  redraw("items");
}
$("tab-now").onclick = () => show("now");

/** Opens a ticket, always on the conversation, scrolled to its end. `decision`: the cursor goes to what waits for you. */
export async function select(id, { decision = false } = {}) {
  if (id !== state.selectedId) forgetDrafts();
  const reopen = id === state.selectedId && state.detail?.ticket?.id === id; // a reload of the open ticket: keep what shows
  if (!reopen && !$("drawer").contains(document.activeElement)) opener = document.activeElement;
  state.selectedId = id;
  state.live = null;
  // Open at once from the board's copy; the conversation fills in when the detail arrives.
  state.detailError = null; // set when the detail doesn't load: the conversation says so instead of loading forever
  const early = !reopen && state.tickets.has(id);
  if (early) {
    setDetail(null);
    open(id);
    if (!decision && !$("drawer").contains(document.activeElement)) $("d-title").focus({ preventScroll: true });
  }
  let data;
  try {
    data = await api("GET", `/api/tickets/${id}`);
  } catch (err) {
    // Open on the board's copy: the conversation says it failed, in place. Otherwise the caller hears of it.
    if (state.selectedId === id && !state.detail && !$("drawer").hidden) return void ((state.detailError = err), redraw("items"));
    throw err;
  }
  if (state.selectedId !== id) return; // another ticket was opened meanwhile
  setTicket(data.ticket);
  setDetail(data);
  if (!early) open(id); // opened already from the board's copy: a tab you picked meanwhile stays
  // After the redraw these changes asked for (it is the frame's first callback).
  requestAnimationFrame(() => {
    toEnd();
    // Opened from the home screen's action button: put the cursor on the decision: the screen's main button, else the
    // reply box (a failure is answered there), else the first control.
    const reply = $("followup").hidden ? null : $("followup").prompt;
    // Otherwise the focus goes into the drawer, on its title, so the keyboard and a screen reader start there.
    if (!decision) return void (reopen || $("drawer").contains(document.activeElement) || $("d-title").focus({ preventScroll: true }));
    ($("now-bar").querySelector("textarea, button.primary") ?? reply ?? $("now-bar").querySelector("button, input") ?? $("now-body").querySelector("input, button, textarea"))?.focus({ preventScroll: true });
  });
}

function open(id) {
  lastStatus = state.tickets.get(id).status;
  nowSig = ""; // another ticket, or a reload: build the screen again
  $("drawer").hidden = false;
  $("drawer").dispatchEvent(new Event("select")); // features reset their parts
  resetPages();
  show("now"); // a ticket always opens on the conversation
  redraw("board", "ticket", "items");
}

/** The end of the chat: the bottom, or the top of what waits for you when that is taller than the view (a long spec reads from its start). */
function toEnd() {
  const chat = $("chat");
  const body = $("now-body");
  const bottom = chat.scrollHeight - chat.clientHeight;
  const top = $("earlier").hidden ? body : $("earlier"); // the "earlier messages" line stays in view above it
  chat.scrollTop = body.childElementCount ? Math.min(bottom, top.offsetTop - 16) : bottom;
}

const turnOf = (t) => (status(t).column === "Needs you" ? "you" : "lab");

export function renderHead() {
  const t = state.tickets.get(state.selectedId);
  if (!t) return;
  $("d-menu").hidden = !status(t).cancellable;
  if (lastStatus && lastStatus !== t.status) {
    // Its status changed while open: the tab stays; Now says so when it has become your turn.
    if (turnOf(t) === "you" && tab !== "now") {
      $("tab-now").classList.add("unseen");
      $("tab-now").setAttribute("aria-label", "Conversation (your turn)");
    }
  }
  if (lastStatus !== t.status) void refreshDetail(t.id, t.status); // what the screens read (changes, CI, held) moved with it
  lastStatus = t.status;
  renderNow();
}

/** The ticket's detail again, after its status changed: the PR, its CI and its changes are read from the server. */
async function refreshDetail(id, status) {
  try {
    const data = await api("GET", `/api/tickets/${id}`);
    if (state.selectedId !== id || state.tickets.get(id)?.status !== status) return;
    const timeline = state.detail?.timeline;
    setDetail({ ...data, ...(timeline && { timeline }) }, { items: state.items }); // the timeline grows live: keep ours; items come as events
  } catch (err) {
    console.error(err);
  }
}

/** What the lab did and what happens next, for the ticket's cost line. */
export function costLine(t) {
  const runs = state.items.filter((it) => it.kind === "run");
  const ms = runs.reduce((s, r) => s + (r.meta.durationMs ?? 0), 0);
  return el("p", { className: "muted cost-line" }, `${money(t.costUsd)} · ${runs.length} agent run${runs.length === 1 ? "" : "s"} · ${duration(ms)}`);
}

/** What the agent is doing now: streaming text, or the last tool call of the current run. */
export function activity() {
  if (state.live) return "writing…";
  const i = state.items.findLastIndex((it) => it.kind === "run");
  return state.items.slice(i + 1).findLast((it) => it.kind === "tool")?.text ?? "starting…";
}

/** How long the current status has lasted: "started just now", "running for 4 min". */
const elapsed = (t) => (ago(t.statusSince) === "just now" ? "started just now" : `running for ${ago(t.statusSince)}`);

/** The Now screen of a running status: one live line, and how long it has run. */
export const activityNow = (label) => (t) => ({
  turn: "lab", say: `${label} is running`, next: `${elapsed(t)} · it moves on when it finishes`,
  body: [el("p", { className: "activity", ariaLive: "polite" }, activity())],
});

/** Cancel, asked first in the page under `after`: what it stops, and how to get it back. */
export const askCancel = (t, after) => ask(after, {
  title: "Cancel this ticket?",
  text: `${status(t).resting ? "Nothing is running: the ticket moves to Stopped." : "The run stops now and the ticket moves to Stopped."} Its worktree and the agent's session stay: Resume, or a reply, starts it again from where it stopped.`,
  yes: "Cancel ticket", no: "Keep it",
  run: () => api("POST", `/api/tickets/${t.id}/cancel`),
});

const genericNow = { render: (t) => ({ turn: turnOf(t), say: status(t).label ?? t.status, next: "", body: [] }), reads: [], keeps: [] };

// What the Now screen was last built from: a form you are filling in (a question, a note) is not rebuilt by an
// event that changes nothing on this screen.
let nowSig = "";
let nowItem = null; // the id of the item the Now screen shows, left out of the conversation
const signature = (t, reads) => JSON.stringify([t, state.detailRev, state.items.length, state.items.filter((it) => reads.includes(it.kind)).map((it) => [it.id, it.meta.state, it.text.length, it.meta.turns ?? 0]), activity()]);

function renderNow() {
  const t = state.tickets.get(state.selectedId);
  if (!t) return;
  const screen = nows.get(t.status) ?? genericNow;
  const sig = signature(t, screen.reads);
  const same = sig === nowSig;
  nowSig = sig;
  const now = screen.render(t);
  const arrived = (now.item?.id ?? null) !== nowItem;
  if (arrived) {
    nowItem = now.item?.id ?? null;
    if (tab === "now") renderConversation(nowItem);
  }
  // Whose turn, as a banner in its tone: red only for a failure, the accent for your turn otherwise, grey for the lab's.
  const tone = now.turn === "lab" ? (status(t).tone === "active" ? "active" : "neutral") : status(t).tone === "danger" ? "danger" : "active";
  // The banner is a status region: drawn again only when it reads differently, so a screen reader hears each change once.
  const turn = [toneIcon(now.turn === "you" && tone === "active" ? "attention" : tone),
    el("div", {}, el("strong", { className: `turn ${now.turn}` }, `${now.turn === "you" ? "Your turn" : "Nothing for you"}: ${now.say}`), ...(now.next ? [el("span", { className: "turn-next" }, now.next)] : [])),
    ...(now.banner ?? [])];
  const turnKey = [tone, ...turn.map((n) => n.outerHTML)].join("");
  if ($("d-turn").dataset.key !== turnKey || !$("d-turn").childElementCount) {
    $("d-turn").className = `turn-banner tone-${tone}`;
    $("d-turn").replaceChildren(...turn);
    $("d-turn").dataset.key = turnKey;
  }
  $("d-title").textContent = t.title;
  const parts = [el("span", { className: "repo-tag", title: t.repo }, repoName(t.repo)), ...heads.flatMap((h) => h(t))];
  $("d-sub").replaceChildren(...parts.flatMap((p, i) => (i ? [" · ", p] : [p])));
  $("d-steps").replaceChildren(stepper(t));
  if (!same) {
    // A screen that waits for you (a question, a spec or plan, an approval) keeps its nodes while its item is unchanged:
    // its step, what you chose or typed, and the focus survive the redraw.
    const it = state.items.findLast((i) => screen.keeps.includes(i.kind) && ["pending", "checking"].includes(i.meta.state));
    const swapped = keepOne(kept, it && now.turn === "you" ? { status: t.status, item: it } : null, { body: now.body, bar: now.bar });
    kept = swapped.kept;
    const shown = swapped.node;
    const box = $("now-body").contains(document.activeElement) ? $("now-body") : $("now-bar").contains(document.activeElement) ? $("now-bar") : null;
    const active = box ? document.activeElement : null;
    let start, end, dir;
    if (active) {
      try {
        start = active.selectionStart;
        end = active.selectionEnd;
        dir = active.selectionDirection;
      } catch {}
    }
    // The running line is a live region: the same node takes the new text, so only that is read out.
    const old = $("now-body").querySelector(".activity");
    const body = old ? shown.body.map((n) => (n.matches?.(".activity") ? keepActivity(old, n) : (n.querySelector?.(".activity")?.replaceWith(keepActivity(old, n.querySelector(".activity"))), n))) : shown.body;
    $("now-body").replaceChildren(...body);
    $("now-bar").replaceChildren(...(shown.bar ? [shown.bar] : []));
    $("now-bar").hidden = !shown.bar;
    if (active && active.isConnected && document.activeElement !== active) {
      active.focus({ preventScroll: true });
      if (typeof start === "number") try { active.setSelectionRange(start, end, dir ?? "none"); } catch {}
    }
  }
  placeReply();
  placeEarlier();
  // Something new waits for you (a question came in while open): bring it into view.
  if (arrived && nowItem && tab === "now") requestAnimationFrame(toEnd);
}

/** `old`, with `fresh`'s text when it changed: one live region across redraws. */
function keepActivity(old, fresh) {
  if (old.className !== fresh.className) return fresh;
  if (old.textContent !== fresh.textContent) old.textContent = fresh.textContent;
  return old;
}

/** The reply box shows only where a reply is possible, under the open panel. */
function placeReply() {
  const t = state.tickets.get(state.selectedId);
  const f = $("followup");
  f.hidden = !t || !status(t).followUp || tab !== "now";
  if (f.hidden) return;
  // Only when it isn't already there: moving a node, even to its own place, takes the focus off it.
  if ($("chat").nextElementSibling !== f) $("chat").after(f);
}

/** The open tab, from state. Now is always current: it carries the head. */
export function renderItems() {
  if (tab !== "now") renderNow();
  tabs.find((t) => t.id === tab).render();
}
onRedraw("ticket", renderHead);
onRedraw("items", () => state.selectedId && renderItems());

$("followup").onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target;
  try {
    await api("POST", `/api/tickets/${state.selectedId}/messages`, { prompt: f.prompt.value });
    f.reset();
  } catch (err) {
    report(err);
  }
};
// Enter sends, Shift+Enter is a new line (not while an input method is composing a character).
$("followup").prompt.onkeydown = (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    $("followup").requestSubmit();
  }
};
$("d-cancel").onclick = () => {
  $("d-menu").open = false;
  askCancel(state.tickets.get(state.selectedId), $("d-turn")).then((ran) => ran || $("d-menu").querySelector("summary").focus());
};
// Running and waiting times move on while the drawer is open.
setInterval(() => $("drawer").hidden || redraw("ticket"), 30_000);
function close() {
  const id = state.selectedId;
  forgetDrafts();
  state.selectedId = null;
  $("drawer").hidden = true;
  // The focus goes back where it was when the drawer opened, else to the ticket's row on the board.
  const back = opener?.isConnected && !$("drawer").contains(opener) ? opener : document.querySelector(`[data-ticket="${CSS.escape(id ?? "")}"] .row-title`);
  opener = null;
  back?.focus({ preventScroll: true });
  redraw("board");
}
$("d-close").onclick = close;
// Escape closes the menu when it is open, else the drawer. A dialog or a question asked in the page takes its own Escape.
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || e.defaultPrevented || e.isComposing || $("drawer").hidden || document.querySelector("dialog[open]")) return;
  e.preventDefault();
  if ($("d-menu").open) return void (($("d-menu").open = false), $("d-menu").querySelector("summary").focus());
  close();
});

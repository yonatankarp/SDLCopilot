import { ago, renderBoard, stepper, toneIcon } from "./board.js";
import { $, api, ask, duration, el, loadFailed, loading, money, report } from "./dom.js";
import { keepDecisions } from "./keep.js";
import { md } from "./markdown.js";
import { repoName, state, status } from "./state.js";

// The ticket drawer. Features plug in through three small registries instead of editing this file:
// item cards (registerItem), tabs next to the conversation (registerTab), parts of the head (registerHead).
// One tab, read like a chat: the conversation in time order, then the Now screen (what waits for you), last.

const cards = new Map(); // item kind → render(item), or null: recorded, not shown in the conversation
const tabs = [{ id: "now", render: () => (renderNow(), renderConversation()) }];
const heads = []; // (ticket) → nodes, shown in the muted line of Now
const nows = new Map(); // status → render(ticket) → { turn, say, next, body, bar }
let tab = "now";
let lastStatus = null;
let detailError = null; // the open ticket's detail didn't load: the conversation says so instead of loading forever
let kept = new Map(); // the screen's card waiting for you, kept across redraws (keep.js)
function forgetDrafts() {
  kept = new Map();
  $("drawer-head").querySelector(".ask")?.remove(); // a Cancel asked on another ticket
}

const repeats = new Set(); // item kinds that repeat the agent's last message (a document): it is shown once
/** render(item) → node; null: recorded, not shown. `repeatsAssistant`: the item's text is the message before it. */
export const registerItem = (kind, render, { repeatsAssistant = false } = {}) => (cards.set(kind, render), repeatsAssistant && repeats.add(kind));
export const registerHead = (render) => heads.push(render);
// A run the cost cap held back: Continue runs it once.
registerHead((t) => (t.status === "cost_cap" && t.held
  ? [el("button", { type: "button", onclick: () => api("POST", `/api/tickets/${t.id}/continue`).catch(report) }, `Continue: ${t.held}`)]
  : []));
/** The Now screen of a status (or several): render(ticket) → { turn: "you" | "lab", say, next, body: Node[], bar?: Node, item? }.
 * `item`: the conversation's item the screen shows (the spec waiting, the question): the conversation leaves it out. */
export const registerNow = (statuses, render) => [statuses].flat().forEach((s) => nows.set(s, render));

/** A tab and its panel, after the conversation. */
export function registerTab(id, label, render) {
  tabs.push({ id, render });
  $("tabs").append(el("button", { type: "button", role: "tab", id: `tab-${id}`, ariaSelected: "false", onclick: () => show(id) }, label));
  $("now").after(el("div", { id, role: "tabpanel", hidden: true }));
  $(id).setAttribute("aria-labelledby", `tab-${id}`);
  $(`tab-${id}`).setAttribute("aria-controls", id);
}

function show(id) {
  tab = id;
  for (const t of tabs) {
    $(`tab-${t.id}`).ariaSelected = String(t.id === id);
    $(t.id).hidden = t.id !== id;
  }
  if (id === "now") {
    $("tab-now").classList.remove("unseen");
    $("tab-now").removeAttribute("aria-label");
  }
  placeReply();
  renderItems();
}
$("tab-now").onclick = () => show("now");

/** Opens a ticket, always on the conversation, scrolled to its end. `decision`: the cursor goes to what waits for you. */
export async function select(id, { decision = false } = {}) {
  if (id !== state.selectedId) forgetDrafts();
  const reopen = id === state.selectedId && state.detail?.ticket?.id === id; // a reload of the open ticket: keep what shows
  state.selectedId = id;
  state.live = null;
  // Open at once from the board's copy; the conversation fills in when the detail arrives.
  detailError = null;
  if (!reopen && state.tickets.has(id)) {
    state.detail = null;
    state.items = [];
    open(id);
  }
  let data;
  try {
    data = await api("GET", `/api/tickets/${id}`);
  } catch (err) {
    // Open on the board's copy: the conversation says it failed, in place. Otherwise the caller hears of it.
    if (state.selectedId === id && !state.detail && !$("drawer").hidden) return void ((detailError = err), renderItems());
    throw err;
  }
  if (state.selectedId !== id) return; // another ticket was opened meanwhile
  state.tickets.set(id, data.ticket);
  state.detail = data;
  state.items = data.items;
  open(id);
  requestAnimationFrame(() => {
    toEnd();
    // Opened from the home screen's action button: put the cursor on the decision: the screen's main button, else the
    // reply box (a failure is answered there), else the first control.
    const reply = $("followup").hidden ? null : $("followup").prompt;
    if (decision) ($("now-bar").querySelector("textarea, button.primary") ?? reply ?? $("now-bar").querySelector("button, input") ?? $("now-body").querySelector("input, button, textarea"))?.focus({ preventScroll: true });
  });
}

function open(id) {
  lastStatus = state.tickets.get(id).status;
  nowSig = ""; // another ticket, or a reload: build the screen again
  $("drawer").hidden = false;
  $("drawer").dispatchEvent(new Event("select")); // features reset their parts
  renderBoard();
  show("now"); // a ticket always opens on the conversation
  renderHead();
}

/** What shows in place of the open ticket's detail until it arrives, or that it didn't. */
export const detailPlaceholder = (what) => (detailError ? loadFailed(what, detailError) : loading(`Loading ${what}…`));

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
    state.detail = { ...data, ...(timeline && { timeline }) }; // the timeline grows live: keep ours
    renderNow();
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

/** Retry or Resume: a message on the ticket's own session (the server's follow-up path), so it goes on from where it stopped. */
function resumeButton(t, label) {
  const b = el("button", { type: "button", className: "primary" }, label);
  b.onclick = () => api("POST", `/api/tickets/${t.id}/messages`, { prompt: "Carry on from where you stopped." }).catch(report);
  return b;
}
/** A ticket that stopped: what happened, then Retry (or Resume) with what it does, the reply box below for anything else. */
function stoppedNow(t, { turn, say, heading, text, label, item }) {
  return {
    // item: the error it shows, left out of the conversation above.
    turn, say, item, next: `${label} goes on from where it stopped`,
    body: [el("section", { className: "stopped-why" }, el("h3", {}, heading), el("p", {}, text)), costLine(t)],
    bar: el("div", { className: "actions" }, resumeButton(t, label),
      el("p", { className: "muted action-note" }, `${label} picks up the same session. To change what it does, write that in the reply box instead.`)),
  };
}

const genericNow = (t) => ({ turn: turnOf(t), say: status(t).label ?? t.status, next: "", body: [] });

// What the Now screen was last built from: a form you are filling in (a question, a note) is not rebuilt by an
// event that changes nothing on this screen.
let nowSig = "";
let nowItem = null; // the id of the item the Now screen shows, left out of the conversation
const SCREEN_KINDS = ["spec", "plan", "plancheck", "request", "ship", "check", "review", "security", "error", "run"];
const signature = (t) => JSON.stringify([t, { ...state.detail, items: 0 }, state.items.length, state.items.filter((it) => SCREEN_KINDS.includes(it.kind)).map((it) => [it.id, it.meta.state, it.text.length, it.meta.turns ?? 0]), activity()]);

function renderNow() {
  const t = state.tickets.get(state.selectedId);
  if (!t) return;
  const sig = signature(t);
  const same = sig === nowSig;
  nowSig = sig;
  const now = (nows.get(t.status) ?? genericNow)(t);
  const arrived = (now.item?.id ?? null) !== nowItem;
  if (arrived) {
    nowItem = now.item?.id ?? null;
    if (tab === "now") renderConversation();
  }
  // Whose turn, as a banner in its tone: red only for a failure, the accent for your turn otherwise, grey for the lab's.
  const tone = now.turn === "lab" ? (status(t).tone === "active" ? "active" : "neutral") : status(t).tone === "danger" ? "danger" : "active";
  $("d-turn").className = `turn-banner tone-${tone}`;
  $("d-turn").replaceChildren(toneIcon(now.turn === "you" && tone === "active" ? "attention" : tone),
    el("div", {}, el("strong", { className: `turn ${now.turn}` }, `${now.turn === "you" ? "Your turn" : "Nothing for you"}: ${now.say}`), ...(now.next ? [el("span", { className: "turn-next" }, now.next)] : [])),
    // Nothing needed to change (the build changed no code): close it as done, not cancelled.
    ...(t.status === "needs_decision" ? [el("button", { type: "button", className: "mark-done", title: "Nothing needs to change: close the ticket as done", onclick: () => api("POST", `/api/tickets/${t.id}/done`).catch(report) }, "Mark done")] : []));
  $("d-title").textContent = t.title;
  const parts = [el("span", { className: "repo-tag", title: t.repo }, repoName(t.repo)), ...heads.flatMap((h) => h(t))];
  $("d-sub").replaceChildren(...parts.flatMap((p, i) => (i ? [" · ", p] : [p])));
  $("d-steps").replaceChildren(stepper(t));
  if (!same) {
    // A screen that waits for you (a question, a spec or plan, an approval) keeps its nodes while its item is unchanged:
    // its step, what you chose or typed, and the focus survive the redraw.
    const it = state.items.findLast((i) => ["request", "spec", "plan"].includes(i.kind) && ["pending", "checking"].includes(i.meta.state));
    const waiting = !!it && now.turn === "you" && (!!now.bar || now.body.some((n) => n.classList?.contains("request")));
    const unit = { classList: { contains: (c) => waiting && c === "decision" }, body: now.body, bar: now.bar };
    const swapped = keepDecisions(kept, [{ id: "now", status: t.status, item: it }], [unit]);
    kept = swapped.kept;
    const screen = swapped.nodes[0];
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
    $("now-body").replaceChildren(...screen.body);
    $("now-bar").replaceChildren(...(screen.bar ? [screen.bar] : []));
    $("now-bar").hidden = !screen.bar;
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

const PAGE = 50;
let limit = PAGE; // how many of the latest messages are drawn; back to one page when another ticket opens
let messages = 0; // how many the conversation has, drawn or not
let pagedId = null;
$("drawer").addEventListener("select", () => {
  if (state.selectedId !== pagedId) [pagedId, limit] = [state.selectedId, PAGE]; // a reload of the same ticket keeps the pages you opened
});

function renderConversation() {
  const box = $("items");
  const scroller = $("chat");
  const nearBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 80;
  const chat = state.items.filter((it) => cards.get(it.kind) !== null);
  // A document card repeats the agent's last message, so that message is not shown twice; the Now screen shows its own item.
  const shown = chat.filter((it, i) => it.id !== nowItem && !(it.kind === "assistant" && repeats.has(chat[i + 1]?.kind) && chat[i + 1].text === it.text));
  // Only the latest messages are drawn: a long ticket has hundreds, and drawing them all made it slow to open.
  const cut = Math.max(0, shown.length - limit);
  messages = shown.length;
  const more = cut ? [el("button", { type: "button", className: "link earlier-page", onclick: showEarlier }, `Show ${Math.min(PAGE, cut)} earlier of ${cut}`)] : [];
  box.replaceChildren(...(state.detail || shown.length ? [...more, ...shown.slice(cut).map((it) => (cards.get(it.kind) ?? plain)(it))] : [detailPlaceholder("the conversation")]));
  // Streamed text is hidden from screen readers: the finished item replaces it and is read once.
  if (state.live) box.append(el("div", { className: `item ${state.live.kind} live`, ariaHidden: "true" }, state.live.text));
  if (nearBottom) scroller.scrollTop = scroller.scrollHeight;
  placeEarlier();
}

/** Streamed text grows in its block, without drawing the conversation again. False: no block to grow (none drawn yet, another kind, another tab). */
export function growLive() {
  const node = $("items").querySelector(".item.live");
  if (!node || !state.live || !node.classList.contains(state.live.kind)) return false;
  const scroller = $("chat");
  const nearBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 80;
  node.textContent = state.live.text;
  if (nearBottom) scroller.scrollTop = scroller.scrollHeight;
  return true;
}

/** The next page of earlier messages, above what shows; the view stays on the message you were reading. */
function showEarlier() {
  const chat = $("chat");
  const below = chat.scrollHeight - chat.scrollTop;
  limit += PAGE;
  renderConversation();
  chat.scrollTop = chat.scrollHeight - below;
}

/** "↑ 12 earlier messages" above what waits for you: the history is there even when the decision fills the view. */
function placeEarlier() {
  const n = messages;
  const b = $("earlier");
  b.hidden = !n || !$("now-body").childElementCount;
  b.textContent = `↑ ${n} earlier message${n === 1 ? "" : "s"}`;
}
$("earlier").onclick = () => {
  $("chat").scrollTop = 0;
  $("chat").focus({ preventScroll: true }); // the keyboard scrolls on from the start
};

// The conversation's own cards: messages, results and errors. Tool calls stay in Debug.
function plain(it) {
  const ran = it.meta.model ? ` · ${it.meta.tier} (${it.meta.effort}), ${it.meta.model}` : "";
  const suffix = it.kind === "result" || it.kind === "error" ? `\n\n${money(it.meta.costUsd)} · ${it.meta.turns ?? "?"} turns${ran}` : "";
  return el("div", { className: `item ${it.kind}` }, it.text + suffix);
}
registerItem("tool", null);
for (const kind of ["user", "assistant"]) registerItem(kind, (it) => el("div", { className: `item ${it.kind}` }, md(it.text)));
registerItem("thinking", (it) => el("details", { className: "item thinking" }, el("summary", {}, "Thinking"), md(it.text)));

registerNow("running", (t) => activityNow(t.phase)(t));
registerNow("queued", () => ({ turn: "lab", say: "queued", next: "it starts when a slot is free", body: [el("p", {}, "Waiting for a free slot.")] }));
registerNow("failed", (t) => {
  const error = state.items.findLast((it) => it.kind === "error");
  return stoppedNow(t, { turn: "you", say: "it failed", heading: "What went wrong", label: "Retry", item: error, text: error?.text ?? "The run failed." });
});
registerNow("interrupted", (t) => stoppedNow(t, { turn: "you", say: "a restart stopped the run", heading: "What happened", label: "Retry",
  text: "Interrupted by a restart. Nothing is lost: the worktree and the agent's session are kept." }));
registerNow("cancelled", (t) => stoppedNow(t, { turn: "lab", say: "you cancelled it", heading: "Cancelled", label: "Resume",
  text: "Nothing runs. The worktree and the agent's session are kept, so you can pick it up again." }));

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
setInterval(() => $("drawer").hidden || renderHead(), 30_000);
$("d-close").onclick = () => {
  forgetDrafts();
  state.selectedId = null;
  $("drawer").hidden = true;
  renderBoard();
};

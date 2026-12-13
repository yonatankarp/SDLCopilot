import { renderBoard } from "./board.js";
import { $, api, duration, el, money, report } from "./dom.js";
import { keepDecisions } from "./keep.js";
import { md } from "./markdown.js";
import { repoName, state, status } from "./state.js";

// The ticket drawer. Features plug in through three small registries instead of editing this file:
// item cards (registerItem), tabs next to the conversation (registerTab), parts of the head (registerHead).
// A card that waits for your decision carries the class "decision": it comes last in the conversation.

const cards = new Map(); // item kind → render(item), or null: recorded, not shown in the conversation
const tabs = [{ id: "now", render: renderNow }, { id: "history", render: renderConversation }];
const heads = []; // (ticket) → nodes, shown in the muted line of Now
const nows = new Map(); // status → render(ticket) → { turn, say, next, body, bar }
let tab = "now";
let lastStatus = null;
let kept = new Map(); // the screen's card waiting for you, kept across redraws (keep.js)
function forgetDrafts() {
  kept = new Map();
}

const repeats = new Set(); // item kinds that repeat the agent's last message (a document): it is shown once
/** render(item) → node; null: recorded, not shown. `repeatsAssistant`: the item's text is the message before it. */
export const registerItem = (kind, render, { repeatsAssistant = false } = {}) => (cards.set(kind, render), repeatsAssistant && repeats.add(kind));
export const registerHead = (render) => heads.push(render);
// A run the cost cap held back: Continue runs it once.
registerHead((t) => (t.status === "cost_cap" && t.held
  ? [el("button", { type: "button", onclick: () => api("POST", `/api/tickets/${t.id}/continue`).catch(report) }, `Continue: ${t.held}`)]
  : []));
/** The Now screen of a status (or several): render(ticket) → { turn: "you" | "lab", say, next, body: Node[], bar?: Node }. */
export const registerNow = (statuses, render) => [statuses].flat().forEach((s) => nows.set(s, render));

/** A tab and its panel, after History. */
export function registerTab(id, label, render) {
  tabs.push({ id, render });
  $("tabs").append(el("button", { type: "button", role: "tab", id: `tab-${id}`, ariaSelected: "false", onclick: () => show(id) }, label));
  $("history").after(el("div", { id, role: "tabpanel", hidden: true }));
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
$("tab-history").onclick = () => show("history");

/** Shows Now and puts the cursor in the reply box. */
export function focusReply() {
  show("now");
  $("followup").prompt.focus();
}

/** Opens a ticket, always on Now. `decision`: the cursor goes to what waits for you (the home screen's action button). */
export async function select(id, { decision = false } = {}) {
  if (id !== state.selectedId) forgetDrafts();
  state.selectedId = id;
  state.live = null;
  const data = await api("GET", `/api/tickets/${id}`);
  state.tickets.set(id, data.ticket);
  state.detail = data;
  state.items = data.items;
  lastStatus = data.ticket.status;
  nowSig = ""; // another ticket, or a reload: build the screen again
  $("drawer").hidden = false;
  $("drawer").dispatchEvent(new Event("select")); // features reset their parts
  renderBoard();
  show("now"); // a ticket always opens on Now
  renderHead();
  // Opened from the home screen's action button: the decision is on Now, so put the cursor on it.
  if (decision) {
    requestAnimationFrame(() => {
      const target = $("now-bar").querySelector("textarea, button, input") ?? $("now-body").querySelector("input, button, textarea");
      target?.scrollIntoView({ block: "center" });
      target?.focus();
    });
  }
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
      $("tab-now").setAttribute("aria-label", "Now (your turn)");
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

/** The Now screen of a running status: one live line. */
export const activityNow = (label) => () => ({
  turn: "lab", say: `${label} is running`, next: "it moves on when it finishes",
  body: [el("p", { className: "activity", ariaLive: "polite" }, activity())],
});

const genericNow = (t) => ({ turn: turnOf(t), say: status(t).label ?? t.status, next: "", body: [] });

// What the Now screen was last built from: a form you are filling in (a question, a note) is not rebuilt by an
// event that changes nothing on this screen.
let nowSig = "";
const SCREEN_KINDS = ["spec", "plan", "plancheck", "request", "ship", "check", "review", "error", "run"];
const signature = (t) => JSON.stringify([t, { ...state.detail, items: 0 }, state.items.length, state.items.filter((it) => SCREEN_KINDS.includes(it.kind)).map((it) => [it.id, it.meta.state, it.text.length, it.meta.turns ?? 0]), activity()]);

function renderNow() {
  const t = state.tickets.get(state.selectedId);
  if (!t) return;
  const sig = signature(t);
  const same = sig === nowSig;
  nowSig = sig;
  const now = (nows.get(t.status) ?? genericNow)(t);
  $("d-turn").replaceChildren(el("strong", { className: `turn ${now.turn}` }, `${now.turn === "you" ? "Your turn" : "Nothing for you"}: ${now.say}`));
  $("d-title").textContent = t.title;
  const parts = [el("span", { title: t.repo }, repoName(t.repo)), ...heads.flatMap((h) => h(t)), ...(now.next ? [el("span", {}, now.next)] : [])];
  $("d-sub").replaceChildren(...parts.flatMap((p, i) => (i ? [" · ", p] : [p])));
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
}

/** The reply box shows only where a reply is possible, under the open panel. */
function placeReply() {
  const t = state.tickets.get(state.selectedId);
  const f = $("followup");
  f.hidden = !t || !status(t).followUp || (tab !== "now" && tab !== "history");
  if (f.hidden) return;
  // Only when it isn't already there: moving a node, even to its own place, takes the focus off it.
  const before = tab === "now" ? $("now-body") : $("items");
  if (before.nextElementSibling !== f) before.after(f);
}

/** The open tab, from state. Now is always current: it carries the head. */
export function renderItems() {
  if (tab !== "now") renderNow();
  tabs.find((t) => t.id === tab).render();
}

function renderConversation() {
  const box = $("items");
  const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  const chat = state.items.filter((it) => cards.get(it.kind) !== null);
  // A document card repeats the agent's last message, so that message is not shown twice.
  const shown = chat.filter((it, i) => !(it.kind === "assistant" && repeats.has(chat[i + 1]?.kind) && chat[i + 1].text === it.text));
  box.replaceChildren(...shown.map((it) => (cards.get(it.kind) ?? plain)(it)));
  // Streamed text is hidden from screen readers: the finished item replaces it and is read once.
  if (state.live) box.append(el("div", { className: `item ${state.live.kind} live`, ariaHidden: "true" }, state.live.text));
  if (nearBottom) box.scrollTop = box.scrollHeight;
}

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
registerNow("failed", (t) => ({ turn: "lab", say: "it failed", next: "", body: [el("p", {}, state.items.findLast((it) => it.kind === "error")?.text ?? "It failed."), costLine(t)] }));
registerNow("interrupted", (t) => ({ turn: "lab", say: "interrupted", next: "", body: [el("p", {}, "Interrupted by a restart."), costLine(t)] }));
registerNow("cancelled", (t) => ({ turn: "lab", say: "cancelled", next: "", body: [el("p", {}, "You cancelled it."), costLine(t)] }));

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
  api("POST", `/api/tickets/${state.selectedId}/cancel`).catch(report);
};
$("d-close").onclick = () => {
  forgetDrafts();
  state.selectedId = null;
  $("drawer").hidden = true;
  renderBoard();
};

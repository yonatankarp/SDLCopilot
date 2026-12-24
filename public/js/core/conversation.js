import { $, el, loadFailed, loading, money } from "./dom.js";
import { md } from "./markdown.js";
import { state } from "./state.js";

// The conversation: the open ticket's items in time order, as cards. Features add a card for their item kind
// (registerItem). Only the latest page is drawn; the text the agent is streaming grows in its own block.

const cards = new Map(); // item kind → render(item), or null: recorded, not shown in the conversation
const repeats = new Set(); // item kinds that repeat the agent's last message (a document): it is shown once
/** render(item) → node; null: recorded, not shown. `repeatsAssistant`: the item's text is the message before it. */
export const registerItem = (kind, render, { repeatsAssistant = false } = {}) => (cards.set(kind, render), repeatsAssistant && repeats.add(kind));

/** What shows in place of the open ticket's detail until it arrives, or that it didn't. */
export const detailPlaceholder = (what) => (state.detailError ? loadFailed(what, state.detailError) : loading(`Loading ${what}…`));

const PAGE = 50;
let limit = PAGE; // how many of the latest messages are drawn; back to one page when another ticket opens
let messages = 0; // how many the conversation has, drawn or not
let pagedId = null;
let hidden = null; // the item the Now screen shows: left out here
/** Another ticket opened: one page again (a reload of the same ticket keeps the pages you opened). */
export function resetPages() {
  if (state.selectedId !== pagedId) [pagedId, limit, drawn] = [state.selectedId, PAGE, new Map()];
}

// Each item's card is drawn once and kept while the item reads the same at the same place among its kind (a spec
// card folds when a newer spec comes), also across a reload of the detail. So an open Thinking or output, and the
// focus, survive a redraw, and the live region hears only the new cards.
let drawn = new Map(); // item id → { sig, node }
function cardOf(it, at, of) {
  const sig = JSON.stringify([it, at, of]);
  const prev = drawn.get(it.id);
  if (prev?.sig === sig) return prev.node;
  const node = (cards.get(it.kind) ?? plain)(it);
  drawn.set(it.id, { sig, node });
  return node;
}

/** Puts `nodes` in `box` in order, moving and removing as little as it can: nodes already there stay put. */
function patch(box, nodes) {
  const keep = new Set(nodes);
  for (const n of [...box.childNodes]) if (!keep.has(n)) n.remove();
  let at = box.firstChild;
  for (const n of nodes) {
    if (n === at) at = at.nextSibling;
    else box.insertBefore(n, at);
  }
}

const more = el("button", { type: "button", className: "link earlier-page" });
let live = null; // the streamed text's block

/** Draws the conversation, less `nowItem` (the id of the item the Now screen shows). */
export function renderConversation(nowItem = hidden) {
  hidden = nowItem;
  const box = $("items");
  const scroller = $("chat");
  const nearBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 80;
  const chat = state.items.filter((it) => cards.get(it.kind) !== null);
  // A document card repeats the agent's last message, so that message is not shown twice; the Now screen shows its own item.
  const shown = chat.filter((it, i) => it.id !== nowItem && !(it.kind === "assistant" && repeats.has(chat[i + 1]?.kind) && chat[i + 1].text === it.text));
  // Only the latest messages are drawn: a long ticket has hundreds, and drawing them all made it slow to open.
  const cut = Math.max(0, shown.length - limit);
  messages = shown.length;
  more.textContent = `Show ${Math.min(PAGE, cut)} earlier of ${cut}`;
  const of = new Map(); // how many items of each kind; at: this one's place among them
  const at = new Map(state.items.map((it) => [it, of.set(it.kind, (of.get(it.kind) ?? 0) + 1).get(it.kind) - 1]));
  const nodes = state.detail || shown.length ? [...(cut ? [more] : []), ...shown.slice(cut).map((it) => cardOf(it, at.get(it), of.get(it.kind)))] : [detailPlaceholder("the conversation")];
  // Streamed text is hidden from screen readers: the finished item replaces it and is read once.
  if (!state.live) live = null;
  else {
    if (live?.dataset.kind !== state.live.kind) (live = el("div", { className: `item ${state.live.kind} live`, ariaHidden: "true" })), (live.dataset.kind = state.live.kind);
    live.textContent = state.live.text;
    nodes.push(live);
  }
  patch(box, nodes);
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
more.onclick = showEarlier;
function showEarlier() {
  const chat = $("chat");
  const below = chat.scrollHeight - chat.scrollTop;
  limit += PAGE;
  renderConversation();
  chat.scrollTop = chat.scrollHeight - below;
}

/** "↑ 12 earlier messages" above what waits for you: the history is there even when the decision fills the view. */
export function placeEarlier() {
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
registerItem("stopped", (it) => el("div", { className: "item stopped" }, it.text));
registerItem("thinking", (it) => el("details", { className: "item thinking" }, el("summary", {}, "Thinking"), md(it.text)));

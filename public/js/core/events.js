import { loadSpend, loadTickets, renderBoard } from "./board.js";
import { $, TOKEN } from "./dom.js";
import { growLive, renderHead, renderItems, select } from "./drawer.js";
import { notifyIfWaiting } from "./notify.js";
import { state } from "./state.js";

// Live updates over server-sent events: tickets, items, and streamed text.
// A run sends many events a second (each streamed word is one): the open ticket is drawn at most once a frame, so
// clicks and typing aren't held up behind redraws.
let queued = false;
function renderSoon() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    renderItems();
  });
}

export function connect() {
  const es = new EventSource(`/api/events?token=${encodeURIComponent(TOKEN)}`);
  let reconnecting = false;
  es.onerror = () => (reconnecting = true);
  es.onopen = () => {
    if (!reconnecting) return;
    reconnecting = false; // events were missed while disconnected: reload everything
    loadTickets().then(() => state.selectedId && select(state.selectedId)).catch(console.error);
  };
  es.addEventListener("ticket", (e) => {
    const t = JSON.parse(e.data);
    const before = state.tickets.get(t.id);
    state.tickets.set(t.id, t);
    notifyIfWaiting(before, t, select);
    renderBoard();
    loadSpend();
    if (t.id !== state.selectedId) return;
    $("drawer").dispatchEvent(new CustomEvent("ticket", { detail: t })); // features follow it (debug's timeline)
    renderHead();
    renderItems();
  });
  es.addEventListener("item", (e) => {
    const it = JSON.parse(e.data);
    if (it.ticketId !== state.selectedId) return;
    const i = state.items.findIndex((x) => x.id === it.id);
    if (i >= 0) state.items[i] = it;
    else state.items.push(it);
    if (it.kind !== "user" && it.kind !== "request") state.live = null; // the completed block replaces the streamed text
    renderSoon();
  });
  es.addEventListener("delta", (e) => {
    const d = JSON.parse(e.data);
    if (d.ticketId !== state.selectedId) return;
    if (!state.live || state.live.kind !== d.kind) state.live = { kind: d.kind, text: "" };
    state.live.text += d.text;
    if (!queued && !growLive()) renderSoon(); // the streamed block grows in place; the first word draws it
  });
}

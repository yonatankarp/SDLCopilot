import { loadSpend, loadTickets } from "./board.js";
import { growLive } from "./conversation.js";
import { $, token } from "./dom.js";
import { select } from "./drawer.js";
import { notifyIfWaiting } from "./notify.js";
import { redraw, setItem, setTicket, state } from "./state.js";

// Live updates over server-sent events: tickets, items, and streamed text. A run sends many events a second (each
// streamed word is one): the setters redraw at most once a frame, so clicks and typing aren't held up behind redraws.

export function connect({ missed = false, wait = 1000 } = {}) {
  const es = new EventSource(`/api/events?token=${encodeURIComponent(token())}`);
  let reconnecting = missed;
  es.onerror = () => {
    reconnecting = true;
    // A refused answer (a 401 while the server restarts with a new key file, a 5xx) ends the stream for good: the
    // browser retries only a dropped connection. Open it again, waiting longer each time, up to half a minute.
    if (es.readyState === EventSource.CLOSED) setTimeout(() => connect({ missed: true, wait: Math.min(wait * 2, 30_000) }), wait);
  };
  es.onopen = () => {
    wait = 1000;
    if (!reconnecting) return;
    reconnecting = false; // events were missed while disconnected: reload everything
    loadTickets().then(() => state.selectedId && select(state.selectedId)).catch(console.error);
  };
  es.addEventListener("ticket", (e) => {
    const t = JSON.parse(e.data);
    const before = state.tickets.get(t.id);
    setTicket(t);
    notifyIfWaiting(before, t, select);
    loadSpend();
    if (t.id === state.selectedId) $("drawer").dispatchEvent(new CustomEvent("ticket", { detail: t })); // features follow it (debug's timeline)
  });
  es.addEventListener("item", (e) => {
    const it = JSON.parse(e.data);
    if (it.ticketId !== state.selectedId) return;
    if (it.kind !== "user" && it.kind !== "request") state.live = null; // the completed block replaces the streamed text
    setItem(it);
  });
  es.addEventListener("delta", (e) => {
    const d = JSON.parse(e.data);
    if (d.ticketId !== state.selectedId) return;
    if (!state.live || state.live.kind !== d.kind) state.live = { kind: d.kind, text: "" };
    state.live.text += d.text;
    if (!growLive()) redraw("items"); // the streamed block grows in place; the first word draws it
  });
}

import { $, el } from "./dom.js";
import { state, status } from "./state.js";

// Step 09: when a ticket starts waiting for you, say so outside the page too. The tab's title counts the tickets
// that need you; a desktop notification says which, while the tab is in the background. The browser asks for
// permission only from a click, so the header offers the button until you've answered.

const NAME = document.title;
const SETTLE_MS = 5000;
const needsYou = (t) => t && status(t).column === "Needs you";

/** The tab title: "(2) SDLCopilot" while two tickets need you. */
export function updateTitle() {
  const n = [...state.tickets.values()].filter(needsYou).length;
  document.title = n ? `(${n}) ${NAME}` : NAME;
}

/** A ticket's update arrived: notify if it just started waiting for you and you're looking elsewhere. */
export function notifyIfWaiting(before, t, open) {
  if (!needsYou(t) || needsYou(before) || !document.hidden || globalThis.Notification?.permission !== "granted") return;
  if (t.status === "done") {
    // A GitHub ticket turns done into shipping at once: wait, and only tell you if it is still waiting.
    setTimeout(() => {
      const now = state.tickets.get(t.id);
      if (needsYou(now) && document.hidden) show(now, open);
    }, SETTLE_MS);
    return;
  }
  show(t, open);
}

function show(t, open) {
  const n = new Notification(`${status(t).label}: ${t.title}`, { body: "A ticket needs you.", tag: t.id });
  n.onclick = () => (window.focus(), open(t.id), n.close());
}

// The button that asks: hidden once you've allowed or blocked notifications, or where there are none.
if (globalThis.Notification?.permission === "default") {
  const ask = el("button", { type: "button", id: "notify", title: "A desktop notification when a ticket starts waiting for you" }, "Notify me");
  ask.onclick = () => Notification.requestPermission().then(() => ask.remove());
  $("new-open").before(ask);
}

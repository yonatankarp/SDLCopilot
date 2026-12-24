import { api, el, report } from "./dom.js";
import { activityNow, costLine, registerHead, registerNow } from "./drawer.js";
import { state, status } from "./state.js";

// The core's own statuses on the Now screen (the server's CORE_STATUSES): running, queued, the ones that stopped,
// the cost cap and a decision only you can make. Features register theirs the same way.

registerNow("running", (t) => activityNow(t.phase)(t));
registerNow("queued", () => ({ turn: "lab", say: "queued", next: "it starts when a slot is free", body: [el("p", {}, "Waiting for a free slot.")] }));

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
const stopped = { reads: ["run", "error"] }; // the cost line adds up the runs
registerNow("failed", (t) => {
  const error = state.items.findLast((it) => it.kind === "error");
  return stoppedNow(t, { turn: "you", say: "it failed", heading: "What went wrong", label: "Retry", item: error, text: error?.text ?? "The run failed." });
}, stopped);
registerNow("interrupted", (t) => stoppedNow(t, { turn: "you", say: "a restart stopped the run", heading: "What happened", label: "Retry",
  text: "Interrupted by a restart. Nothing is lost: the worktree and the agent's session are kept." }), stopped);
registerNow("cancelled", (t) => stoppedNow(t, { turn: "lab", say: "you cancelled it", heading: "Cancelled", label: "Resume",
  text: "Nothing runs. The worktree and the agent's session are kept, so you can pick it up again." }), stopped);

// A run the cost cap held back: Continue runs it once.
registerHead((t) => (t.status === "cost_cap" && t.held
  ? [el("button", { type: "button", onclick: () => api("POST", `/api/tickets/${t.id}/continue`).catch(report) }, `Continue: ${t.held}`)]
  : []));

// Nothing needed to change (the build changed no code): close it as done, not cancelled.
// A run a feature stopped (the loop breaker): its card, if it came from the latest run.
const loopStop = () => {
  const s = state.items.findLast((it) => it.kind === "stopped");
  const run = state.items.findLast((it) => it.kind === "run");
  return s && (!run || s.ts >= (run.meta.startedAt ?? run.ts)) ? s : undefined;
};
registerNow("needs_decision", (t) => {
  const stop = loopStop();
  return {
    turn: "you", say: status(t).label,
    ...(stop ? { item: stop, next: "a reply sends it back to work" } : { next: "" }),
    body: stop ? [el("section", { className: "stopped-why" }, el("h3", {}, "Why it stopped"), el("p", {}, stop.text)), costLine(t)] : [],
    banner: [el("button", { type: "button", className: "mark-done", title: "Nothing needs to change: close the ticket as done", onclick: () => api("POST", `/api/tickets/${t.id}/done`).catch(report) }, "Mark done")],
  };
}, { reads: ["run", "stopped"] });

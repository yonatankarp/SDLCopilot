import { api, el, money, report, stylesheet } from "../core/dom.js";
import { registerItem } from "../core/conversation.js";
import { activityNow, registerNow } from "../core/drawer.js";
import { md } from "../core/markdown.js";
import { state } from "../core/state.js";

// An instruction proposal (the server's retro feature): approve, send back with feedback, or reject. Shown like a spec.
stylesheet("/css/features/gates.css");

// In History: always a record. Earlier versions are folded under a one-line summary.
registerItem("proposal", (it) => {
  const all = state.items.filter((i) => i.kind === "proposal");
  const box = el("div", { className: "item proposal spec" }, el("strong", {}, "Instruction proposal"), ` (${String(it.meta.state).replace("_", " ")})\n\n`, md(it.text));
  if (it.meta.feedback) box.append(`\n\nReviewer: ${it.meta.feedback}`);
  if (all.at(-1) === it) return box;
  return el("details", { className: "item old-doc" }, el("summary", {}, `Proposal v${all.indexOf(it) + 1} · ${it.meta.feedback ? `sent back: ${it.meta.feedback}` : String(it.meta.state)}`), box);
}, { repeatsAssistant: true });

// The Now screen of a proposal waiting for you: the proposal as a page, the three actions pinned below.
registerNow("proposal_review", () => {
  const it = state.items.findLast((i) => i.kind === "proposal");
  const say = "approve the instruction proposal";
  const next = "then it ships like any ticket";
  if (!it) return { turn: "you", say, next, body: [] };
  const body = [md(it.text)];
  const err = state.items.findLast((i) => i.kind === "error" && i.meta.retro);
  if (err && state.items.indexOf(err) > state.items.findLastIndex((i) => i.kind === "user")) body.unshift(el("p", { className: "muted" }, err.text));
  const note = el("textarea", { placeholder: "Feedback (required to send back)", ariaLabel: "Proposal feedback" });
  const send = (decision) => api("POST", `/api/tickets/${it.ticketId}/proposal`, { decision, feedback: note.value }).catch(report);
  const approve = el("button", { className: "primary", type: "button" }, "Approve");
  const back = el("button", { type: "button" }, "Send back");
  const reject = el("button", { type: "button" }, "Reject");
  approve.onclick = () => send("approve");
  reject.onclick = () => send("reject");
  back.onclick = () => {
    if (note.value.trim()) return send("revise");
    note.setCustomValidity("Say what to change");
    note.reportValidity();
  };
  note.oninput = () => note.setCustomValidity("");
  return { turn: "you", say, next, item: it, body, bar: el("div", { className: "actions" }, note, approve, back, reject) };
}, { reads: ["proposal", "error", "user"], keeps: ["proposal"] });
registerNow("proposing", activityNow("Revising the proposal"));

// The retro's note on the merged ticket: what it concluded, and what it cost.
registerItem("retro", (it) => {
  const cost = Number(it.meta.costUsd ?? 0);
  return el("div", { className: "item retro" }, el("strong", {}, "Retro"), `: ${it.text}`, cost ? ` (${money(cost)})` : "");
});

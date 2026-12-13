import { api, el, report, stylesheet } from "../core/dom.js";
import { registerItem } from "../core/drawer.js";
import { md } from "../core/markdown.js";
import { state } from "../core/state.js";

// An instruction proposal (the server's retro feature): approve, send back with feedback, or reject. Same card as the spec.
stylesheet("/css/features/gates.css");

registerItem("proposal", (it) => {
  const { state: s, feedback } = it.meta;
  const box = el("div", { className: "item proposal spec" }, el("strong", {}, "Instruction proposal"), ` (${String(s).replace("_", " ")})\n\n`, md(it.text));
  if (feedback) box.append(`\n\nReviewer: ${feedback}`);
  if (s !== "pending" || state.tickets.get(it.ticketId)?.status !== "proposal_review") return box;
  box.classList.add("decision");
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
  box.append(el("div", { className: "actions" }, note, approve, back, reject));
  return box;
}, { repeatsAssistant: true });

// The retro's note on the merged ticket: what it concluded, and what it cost.
registerItem("retro", (it) => {
  const cost = Number(it.meta.costUsd ?? 0);
  return el("div", { className: "item retro" }, el("strong", {}, "Retro"), `: ${it.text}`, cost ? ` ($${cost.toFixed(3)})` : "");
});

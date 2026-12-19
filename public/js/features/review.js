import { api, el, money, report, stylesheet } from "../core/dom.js";
import { activityNow, focusReply, registerItem, registerNow } from "../core/drawer.js";
import { md } from "../core/markdown.js";
import { state } from "../core/state.js";

stylesheet("/css/features/review.css");

// The reviewer's findings: blocking ones went back to the build (or, past the last round, wait for you).
registerItem("review", (it) => {
  const { round, blocking, costUsd, turns, tier, effort, model } = it.meta;
  const verdict = blocking ? `Review ${round}: ${blocking} blocking` : `Review ${round}: passed`;
  return el(
    "div",
    { className: `item review ${blocking ? "fail" : "pass"}` },
    el("strong", {}, verdict),
    md(it.text),
    `${money(costUsd)} · ${turns ?? "?"} turns · ${tier} (${effort}), ${model}`,
  );
});

registerNow("reviewing", activityNow("Review"));

registerNow("review_failed", (t) => {
  const it = state.items.findLast((i) => i.kind === "review");
  const body = [];
  if (it) {
    const open = (Array.isArray(it.meta.criteria) ? it.meta.criteria : []).filter((c) => c.status !== "met");
    if (open.length) body.push(el("h3", {}, "Criteria not met"), el("ul", { className: "criteria-open" }, ...open.map((c) => el("li", {}, el("code", {}, c.id), ` ${c.evidence ?? c.status}`))));
    body.push(el("h3", {}, "Blocking findings"), md(it.text));
  }
  const reply = el("button", { className: "primary", type: "button" }, "Reply");
  reply.onclick = focusReply;
  const cancel = el("button", { className: "danger", type: "button" }, "Cancel");
  cancel.onclick = () => api("POST", `/api/tickets/${t.id}/cancel`).catch(report);
  return { turn: "you", say: "the review failed", item: it, next: "reply to send the agent back", body, bar: el("div", { className: "actions" }, reply, cancel) };
});

import { el, stylesheet } from "../core/dom.js";
import { registerItem } from "../core/conversation.js";
import { activityNow, askCancel, registerNow } from "../core/drawer.js";
import { md } from "../core/markdown.js";
import { reviewCard } from "../core/review-card.js";
import { state } from "../core/state.js";

stylesheet("/css/features/review.css");

registerItem("review", reviewCard("Review"));

registerNow("reviewing", activityNow("Review"));

registerNow("review_failed", (t) => {
  const it = state.items.findLast((i) => i.kind === "review");
  const body = [];
  if (it) {
    const open = (Array.isArray(it.meta.criteria) ? it.meta.criteria : []).filter((c) => c.status !== "met");
    if (open.length) body.push(el("h3", {}, "Criteria not met"), el("ul", { className: "criteria-open" }, ...open.map((c) => el("li", {}, el("code", {}, c.id), ` ${c.evidence ?? c.status}`))));
    body.push(el("h3", {}, "Blocking findings"), md(it.text));
  }
  const cancel = el("button", { className: "danger", type: "button" }, "Cancel");
  cancel.onclick = () => askCancel(t, cancel.parentElement);
  return { turn: "you", say: "the review failed", item: it, next: "reply below to send the agent back", body, bar: el("div", { className: "actions" }, cancel) };
}, { reads: ["review"] });

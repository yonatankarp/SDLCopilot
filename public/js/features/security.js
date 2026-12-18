import { el, money } from "../core/dom.js";
import { activityNow, registerItem, registerNow } from "../core/drawer.js";
import { md } from "../core/markdown.js";

// The security reviewer's findings: blocking ones went back to the build (or, past the last round, wait for you).
registerItem("security", (it) => {
  const { round, blocking, costUsd, turns, tier, effort, model } = it.meta;
  const verdict = blocking ? `Security review ${round}: ${blocking} blocking` : `Security review ${round}: passed`;
  return el(
    "div",
    { className: `item review ${blocking ? "fail" : "pass"}` },
    el("strong", {}, verdict),
    md(it.text),
    `${money(costUsd)} · ${turns ?? "?"} turns · ${tier} (${effort}), ${model}`,
  );
});

// Why the security review ran or was skipped.
registerItem("securitytrigger", (it) => el("div", { className: "item" }, it.text));

registerNow("security_reviewing", activityNow("Security review"));

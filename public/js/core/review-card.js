import { el, money } from "./dom.js";
import { md } from "./markdown.js";

/** A reviewer's findings (review, security): blocking ones went back to the build (or, past the last round, wait for you). */
export const reviewCard = (label) => (it) => {
  const { round, blocking, costUsd, turns, tier, effort, model } = it.meta;
  const verdict = blocking ? `${label} ${round}: ${blocking} blocking` : `${label} ${round}: passed`;
  return el("div", { className: `item review ${blocking ? "fail" : "pass"}` }, el("strong", {}, verdict), md(it.text), `${money(costUsd)} · ${turns ?? "?"} turns · ${tier} (${effort}), ${model}`);
};

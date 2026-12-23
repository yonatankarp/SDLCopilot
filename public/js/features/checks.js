import { api, el, report, stylesheet } from "../core/dom.js";
import { registerItem } from "../core/conversation.js";
import { activityNow, askCancel, registerNow } from "../core/drawer.js";
import { state } from "../core/state.js";

// What the agreed checks said about the change.
stylesheet("/css/features/checks.css");

registerItem("check", (it) => {
  const { command, passed, exitCode, timedOut, durationMs, fixRound } = it.meta;
  const verdict = passed ? "Checks passed" : timedOut ? "Checks timed out" : `Checks failed (exit ${exitCode ?? "?"})`;
  const after = fixRound ? ` · after fix ${fixRound}` : "";
  return el(
    "div",
    { className: `item check ${passed ? "pass" : "fail"}` },
    el("strong", {}, verdict),
    ` · ${(durationMs / 1000).toFixed(1)}s${after}\n`,
    el("code", {}, command),
    el("details", { open: !passed }, el("summary", {}, "output"), el("pre", {}, it.text || "(no output)")),
  );
});

registerNow("checking", activityNow("Checks"));

registerNow("checks_failed", (t) => {
  const it = state.items.findLast((i) => i.kind === "check");
  const post = (path) => api("POST", `/api/tickets/${t.id}/${path}`).catch(report);
  const RETRY_NOTE = "Reruns the checks. If they fail, the agent gets one more fix round with the output.";
  const retry = el("button", { type: "button", title: RETRY_NOTE }, "Retry checks");
  retry.onclick = () => post("checks/retry");
  const cancel = el("button", { className: "danger", type: "button" }, "Cancel");
  cancel.onclick = () => askCancel(t, cancel.parentElement);
  const body = [];
  if (it) {
    const { command, exitCode, timedOut } = it.meta;
    body.push(el("p", { className: "check-head" }, el("strong", {}, timedOut ? "Timed out" : `Exit ${exitCode ?? "?"}`), " · ", el("code", {}, command)));
    body.push(el("div", { className: "muted" }, "Last 20 lines"), el("pre", { className: "tail" }, it.text.split("\n").slice(-20).join("\n") || "(no output)"));
    body.push(el("details", {}, el("summary", {}, "Full output"), el("pre", {}, it.text || "(no output)")));
  }
  body.push(
    el("h4", { className: "check-options-head" }, "What you can do"),
    el("ul", { className: "check-options" },
      el("li", {}, el("strong", {}, "Retry checks"), ": ", RETRY_NOTE),
      el("li", {}, el("strong", {}, "Reply below"), ": sends the agent back with your message, with a fresh set of fix rounds."),
    ),
  );
  return { turn: "you", say: "the checks failed", item: it, next: "retry the checks, or reply below to send the agent back", body, bar: el("div", { className: "actions" }, retry, cancel) };
}, { reads: ["check"] });

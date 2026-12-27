import { api, el, report, stylesheet } from "../core/dom.js";
import { registerItem } from "../core/conversation.js";
import { activityNow, askCancel, registerNow } from "../core/drawer.js";
import { md } from "../core/markdown.js";
import { state } from "../core/state.js";

// Tests first: the test step's record, and the screen for tests that didn't fail before the build.
stylesheet("/css/features/testsfirst.css");

registerItem("testsfirst", (it) => {
  const { step, proven, rows, builtAnyway } = it.meta;
  const unproven = (rows ?? []).filter((r) => r.before !== "failed").length;
  const heading = step === "skipped" ? "Tests first: skipped"
    : step === "round" ? (proven ? "Tests first: every test failed before the build" : `Tests first: ${unproven} test${unproven === 1 ? "" : "s"} didn't fail`)
    : step === "committed" ? (builtAnyway ? "Tests first: built anyway" : "Tests first: tests committed")
    : "Tests first";
  const tone = step === "round" && !proven ? "fail" : "pass";
  return el("div", { className: `item testsfirst ${tone}` }, el("strong", {}, heading), md(it.text ?? ""));
});

registerNow("tests_checking", activityNow("Tests first"));

registerNow("tests_review", (t) => {
  const round = state.items.findLast((i) => i.kind === "testsfirst" && i.meta.step === "round");
  const rows = (round?.meta.rows ?? []).filter((r) => r.before !== "failed");
  const post = () => api("POST", `/api/tickets/${t.id}/tests/build-anyway`).catch(report);
  const build = el("button", { className: "primary", type: "button" }, "Build anyway");
  build.onclick = post;
  const cancel = el("button", { className: "danger", type: "button" }, "Cancel");
  cancel.onclick = () => askCancel(t, cancel.parentElement);
  const body = [
    el("section", {}, el("h3", {}, "Tests that didn't fail"), el("p", { className: "muted" }, "They pass on the code before the build, or couldn't run, so they prove nothing yet."),
      ...rows.map((r) => el("div", { className: "tests-row" }, el("strong", {}, r.name), " ", el("code", {}, r.file), el("div", {}, `${r.before}${r.why ? `: ${r.why}` : ""}`)))),
    el("section", {}, el("h3", {}, "What you can do"), el("ul", { className: "check-options" },
      el("li", {}, el("strong", {}, "Build anyway"), ": commits the tests as they are and builds."),
      el("li", {}, el("strong", {}, "Reply below"), ": sends the test step back with your message, with 2 fresh send-backs."))),
  ];
  return { turn: "you", say: "the tests didn't fail before the build", next: "build anyway, or reply below to send the test step back", item: round, body, bar: el("div", { className: "actions" }, build, cancel) };
}, { reads: ["testsfirst"] });

import { api, el, stylesheet } from "../core/dom.js";
import { registerItem } from "../core/conversation.js";
import { md } from "../core/markdown.js";

stylesheet("/css/features/visual.css");

// The visual check: what was captured of the UI before and after the change (or why not).
registerItem("visual", (it) => {
  const grid = el("div", { className: "shots" });
  if (it.meta.shots?.length) {
    api("GET", `/api/tickets/${it.ticketId}/visual`)
      .then(({ shots }) => {
        for (const s of shots) {
          const side = (label, src, empty) =>
            el("figure", {}, src ? el("img", { src, alt: `${s.view}, ${s.scheme}, ${label}` }) : el("div", { className: "none" }, empty), el("figcaption", {}, label));
          grid.append(
            el(
              "div",
              { className: "shot" },
              el("h4", {}, `${s.view} · ${s.surface} · ${s.scheme}`),
              el("div", { className: "pair" }, side("before", s.before, s.status === "new" ? "new view" : "not captured"), side("after", s.after, s.status === "removed" ? "removed" : "not captured")),
            ),
          );
        }
      })
      .catch(() => grid.append(el("p", {}, "The images could not be loaded.")));
  }
  return el("div", { className: "item visual" }, el("strong", {}, it.meta.skipped ? "Visual check skipped" : "Visual check"), md(it.text), grid);
});

import { $, api, el, loadFailed } from "./dom.js";
import { state, stepLabel } from "./state.js";

// A tier and effort per phase, preset to the server's defaults (reset goes back to them). The phases are the
// server's (the core's build and the features'), in their order.

function renderModels({ tiers, efforts, defaults }) {
  state.phases = Object.keys(defaults);
  const pick = (name, label, values, current) =>
    el("select", { name, ariaLabel: label }, ...values.map((v) => el("option", { value: v, defaultSelected: v === current, selected: v === current }, v)));
  $("model-rows").replaceChildren(...state.phases.flatMap((p) => [
    el("span", {}, stepLabel(p)),
    pick(`tier-${p}`, `${p} tier`, tiers, defaults[p].tier),
    pick(`effort-${p}`, `${p} effort`, efforts, defaults[p].effort),
  ]));
}

/** The new-ticket form's choices. Not loaded yet (no selects): none, the server uses its defaults. */
export const chosenModels = (f) =>
  state.phases.length ? Object.fromEntries(state.phases.map((p) => [p, { tier: f.elements[`tier-${p}`].value, effort: f.elements[`effort-${p}`].value }])) : undefined;

export const loadModels = () => api("GET", "/api/models").then(renderModels, (err) => $("model-rows").replaceChildren(loadFailed("the models (tickets use the server's defaults)", err)));

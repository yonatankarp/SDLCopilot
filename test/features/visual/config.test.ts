import { test } from "node:test";
import assert from "node:assert/strict";
import { parseVisual, renderVisual, touchesUi, VISUAL_SCHEMA, type VisualOutput } from "../../../src/features/visual/config.ts";

const good: VisualOutput = {
  skip: "",
  uiPatterns: ["src/ui/**", "**/*.css"],
  surfaces: [{
    kind: "web", start: "npm run dev", ready: "http://localhost:5173", device: "", size: "", schemes: ["light", "dark"],
    schemeEnv: { light: [], dark: [] },
    views: [{ name: "Inbox", target: "/inbox", steps: [{ action: "click", target: "#new", text: "" }] }],
  }],
};

test("a valid visual check parses unchanged and renders for approval", () => {
  assert.deepEqual(parseVisual(good), good);
  const text = renderVisual(good);
  assert.match(text, /^## Visual check/);
  assert.match(text, /`npm run dev`/);
  assert.match(text, /Inbox: \/inbox \(steps: click #new\)/);
  assert.match(text, /Schemes: light, dark/);
});

test("skip, malformed and view-less checks are skips with a reason", () => {
  assert.equal(parseVisual({ skip: "a library", uiPatterns: [], surfaces: [] }).skip, "a library");
  assert.match(renderVisual(parseVisual({ skip: "a library", uiPatterns: [], surfaces: [] })), /Skipped: a library/);
  assert.match(parseVisual(undefined).skip, /no visual check/);
  assert.match(parseVisual({ skip: "", uiPatterns: ["a"], surfaces: [{ kind: "vr" }] }).skip, /malformed/);
  assert.match(parseVisual({ ...good, surfaces: [{ ...good.surfaces[0], views: [] }] }).skip, /no views/);
  assert.match(parseVisual({ ...good, uiPatterns: [] }).skip, /patterns/);
});

test("touchesUi matches globs against changed files", () => {
  assert.equal(touchesUi(["src/ui/a/b.tsx"], ["src/ui/**"]), true);
  assert.equal(touchesUi(["src/server/db.ts"], ["src/ui/**"]), false);
  assert.equal(touchesUi(["public/x/site.css"], ["**/*.css"]), true);
  assert.equal(touchesUi([], ["**"]), false);
});

test("the schema requires skip, uiPatterns and surfaces", () => {
  assert.deepEqual(VISUAL_SCHEMA.required, ["skip", "uiPatterns", "surfaces"]);
});

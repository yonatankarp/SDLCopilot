import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const walk = (dir: string, ext: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p, ext) : p.endsWith(ext) ? [p] : [];
  });
const css = walk("public/css", ".css");
const read = (f: string) => fs.readFileSync(f, "utf8");

test("feature and core stylesheets use tokens, not raw colours", () => {
  for (const f of css.filter((f) => !f.endsWith(path.join("core", "base.css")))) {
    assert.doesNotMatch(read(f), /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, f);
  }
});

test("no decorative gradients or glows", () => {
  for (const f of css) assert.doesNotMatch(read(f), /gradient\(|text-shadow/, f);
});

test("no emoji in the page chrome", () => {
  for (const f of ["public/index.html", ...walk("public/js", ".js")]) assert.doesNotMatch(read(f), /\p{Emoji_Presentation}|＋/u, f);
});

test("no remote assets", () => {
  assert.doesNotMatch(read("public/index.html"), /(src|href)="https?:/);
  for (const f of css) assert.doesNotMatch(read(f), /url\(\s*["']?https?:|@import/, f);
});

test("the Settings screen's styles stay on it: every selector starts with #settings", () => {
  // Its .field and .chips once restyled the new-ticket dialog's fields and the board's chips once Settings had loaded.
  const text = read("public/css/core/settings.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const preludes = [...text.matchAll(/([^{};]+)\{/g)].map((m) => m[1].trim()).filter((p) => !p.startsWith("@"));
  assert.ok(preludes.length > 20);
  for (const p of preludes) for (const sel of p.split(",")) assert.match(sel.trim(), /^#settings\b/, sel.trim());
});

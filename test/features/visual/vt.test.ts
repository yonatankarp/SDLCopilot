import { test } from "node:test";
import assert from "node:assert/strict";
import { Screen } from "../../../src/features/visual/vt.ts";

test("colours: 16, 256, true colour, bold and inverse, per theme", () => {
  const s = new Screen(20, 3);
  s.write("\x1b[31mred\x1b[0m \x1b[38;5;196mx\x1b[0m \x1b[38;2;1;2;3mt\x1b[0m \x1b[1mb\x1b[0m \x1b[7mi\x1b[0m");
  const dark = s.toHtml("dark"), light = s.toHtml("light");
  assert.match(dark, /color:#cd3131">red/);
  assert.match(dark, /color:rgb\(255,0,0\)">x/);
  assert.match(dark, /color:#010203">t/);
  assert.match(dark, /font-weight:bold">b/);
  assert.match(dark, /color:#1e1e1e;background:#d4d4d4">i/, "inverse swaps the theme's defaults");
  assert.match(light, /background:#333333">i/);
  assert.match(light, /background:#ffffff/);
});

test("cursor moves place text", () => {
  const s = new Screen(10, 4);
  s.write("\x1b[3;5Hx\x1b[1Ay\x1b[2Dz\x1b[1;1Ha\x1b[4db\x1b[3Gc");
  const rows = s.toText().split("\n");
  assert.equal(rows[2][4], "x");
  assert.equal(rows[1][5], "y");
  assert.equal(rows[1][4], "z");
  assert.equal(rows[0][0], "a");
  assert.equal(rows[3], " bc");
});

test("erasing line and display", () => {
  const s = new Screen(10, 3);
  s.write("aaaaaaaaaa\r\nbbbbbbbbbb\r\ncccccccccc");
  s.write("\x1b[2;4H\x1b[K");
  assert.equal(s.toText().split("\n")[1], "bbb");
  s.write("\x1b[1;3H\x1b[1K");
  assert.equal(s.toText().split("\n")[0], "   aaaaaaa");
  s.write("\x1b[2J");
  assert.equal(s.toText(), "\n\n");
});

test("the alternate screen shows its own content and restores the main one", () => {
  const s = new Screen(10, 2);
  s.write("main");
  s.write("\x1b[?1049hTUI");
  assert.equal(s.toText().split("\n")[0], "TUI");
  s.write("\x1b[?1049l");
  assert.equal(s.toText().split("\n")[0], "main");
});

test("other sequences are ignored, escapes in text are HTML-safe, lines scroll", () => {
  const s = new Screen(8, 2);
  s.write("\x1b]0;title\x07\x1b[?25l<a>\r\n2\r\n3");
  assert.equal(s.toText(), "2\n3");
  s.write("\r\n\x1b[2J<b>");
  assert.match(s.toHtml("dark"), /&lt;b&gt;/);
});

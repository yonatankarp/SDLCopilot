import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createConfig, parseFlags } from "../../src/core/config.ts";
import { saveOverride } from "../../src/core/overrides.ts";

const known = (n: string) => ["MAX_TURNS", "X"].includes(n);

test("flags match a setting in any case, with - or _, and the last wins", () => {
  for (const f of ["--max-turns=5", "--MAX_TURNS=5", "--max_turns=5"]) assert.deepEqual(parseFlags([f], known), { MAX_TURNS: "5" });
  assert.deepEqual(parseFlags(["--max-turns=5", "--max-turns=7"], known), { MAX_TURNS: "7" });
  assert.deepEqual(parseFlags(["--x="], known), { X: "" });
});

test("flags refuse an unknown setting, a missing value, DATA_DIR and a bare argument", () => {
  assert.throws(() => parseFlags(["--no-such-setting=1"], known), /Unknown flag --no-such-setting: there is no setting NO_SUCH_SETTING/);
  assert.throws(() => parseFlags(["--max-turns"], known), /Flag --max-turns needs a value/);
  assert.throws(() => parseFlags(["--data-dir=/tmp/x"], known), /--data-dir: DATA_DIR can only be set in the environment/);
  assert.throws(() => parseFlags(["x"], known), /Unexpected argument "x"/);
});

test("resolve: saved beats flag beats env, else default; env is one object that follows refresh", () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "sdlcopilot-config-")), "settings.json");
  const c = createConfig({ given: { MAX_TURNS: "10", DATA_DIR: "/d" }, flags: { MAX_TURNS: "20" }, file });
  const same = c.env;
  assert.deepEqual(c.resolve("MAX_TURNS"), { env: "10", flag: "20", saved: null, effective: "20", source: "flag" });
  saveOverride(file, "MAX_TURNS", "30");
  saveOverride(file, "DATA_DIR", "/elsewhere");
  c.refresh();
  assert.equal(c.env, same);
  assert.deepEqual([c.env.MAX_TURNS, c.env.DATA_DIR], ["30", "/d"]);
  assert.equal(c.resolve("MAX_TURNS").source, "saved");
  saveOverride(file, "MAX_TURNS", null);
  c.refresh();
  assert.equal(c.env.MAX_TURNS, "20");
  assert.deepEqual(createConfig({ given: {}, flags: {}, file }).resolve("MAX_TURNS"), { env: null, flag: null, saved: null, effective: null, source: "default" });
});

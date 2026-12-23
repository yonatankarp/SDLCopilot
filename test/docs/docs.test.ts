import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const root = process.cwd();
const files = () =>
  execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8" })
    .split("\n").filter((f) => f && fs.existsSync(path.join(root, f)));
const md = () => files().filter((f) => f.endsWith(".md"));
// CRLF-normalised: git on Windows checks files out with \r\n.
const read = (f: string) => fs.readFileSync(path.join(root, f), "utf8").replace(/\r\n/g, "\n");

// Built from parts so this file doesn't match itself.
const OLD = [["agentic", "sdlc", "lab"].join("-"), ["agentic", "sdlc", "lab"].join(" "), ["agentic", "lab"].join("-")];
const OLD_TITLE = ["Upgrading from Agentic", "SDLC Lab"].join(" ");

const mermaid = (text: string) => [...text.matchAll(/```mermaid\n([\s\S]*?)\n```/g)].map((m) => m[1]);
const sectionOf = (text: string, head: string) => {
  const i = text.indexOf(`\n## ${head}\n`);
  assert.ok(i >= 0, head);
  const rest = text.slice(i + head.length + 5);
  const end = rest.indexOf("\n## ");
  return end < 0 ? rest : rest.slice(0, end);
};
// No forced theme, and every class sets its own text colour, so the diagram reads in GitHub's light and dark modes.
function assertMermaidThemeSafe(block: string) {
  assert.ok(!block.includes("%%{init"));
  for (const l of block.split("\n").filter((l) => /^\s*classDef /.test(l))) {
    for (const p of ["fill:", "stroke:", "color:"]) assert.ok(l.includes(p), `${p} in ${l}`);
  }
  assert.ok(block.includes("{{"));
  assert.ok(block.includes("-.->"));
}

test("relative links in Markdown point at existing files", () => {
  const broken: string[] = [];
  // docs/agentic/ is skipped on purpose: past audit trails are not rewritten, so their links are not checked.
  for (const f of md().filter((f) => !f.startsWith("docs/agentic/"))) {
    for (const m of read(f).matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = m[1];
      if (target.startsWith("http") || target.startsWith("mailto:") || target.startsWith("#")) continue;
      const p = path.resolve(root, path.dirname(f), target.split("#")[0]);
      if (!fs.existsSync(p)) broken.push(`${f} -> ${target}`);
    }
  }
  assert.deepEqual(broken, []);
});

test("the old name appears only in the design notes, the upgrade note, eval results and audit trails", () => {
  const allowed = ["docs/design-notes/", "docs/agentic/", "evals/results/", "docs/guide/upgrading.md"];
  const bad: string[] = [];
  for (const f of files()) {
    if (f.endsWith(".png") || f === "package-lock.json" || allowed.some((a) => f.startsWith(a))) continue;
    let text = read(f).toLowerCase();
    if (f === "README.md" || f === "docs/guide/README.md") text = text.replaceAll(OLD_TITLE.toLowerCase(), "");
    if (OLD.some((o) => text.includes(o))) bad.push(f);
  }
  assert.deepEqual(bad, []);
  const lock = JSON.parse(read("package-lock.json"));
  assert.equal(lock.name, "sdlcopilot");
  assert.equal(lock.packages[""].name, "sdlcopilot");
});

test("the repository has a LICENSE and declares it in package.json", () => {
  assert.ok(fs.existsSync(path.join(root, "LICENSE")), "LICENSE exists");
  assert.equal(JSON.parse(read("package.json")).license, "MIT");
  assert.equal(JSON.parse(read("package-lock.json")).packages[""].license, "MIT");
});

test("package.json is named sdlcopilot", () => {
  assert.equal(JSON.parse(read("package.json")).name, "sdlcopilot");
});

test("LICENSE is MIT and package metadata declares it", () => {
  const license = read("LICENSE");
  assert.ok(license.trim().length > 0);
  assert.equal(license.split("\n")[0], "MIT License");
  assert.ok(license.includes("Copyright (c) 2026 Yonatan Karp-Rudin"));
  assert.ok(license.includes("Permission is hereby granted, free of charge"));
  assert.ok(license.includes("THE SOFTWARE IS PROVIDED \"AS IS\""));
  const pkg = JSON.parse(read("package.json"));
  assert.equal(pkg.license, "MIT");
  assert.equal(pkg.private, true);
  assert.equal(JSON.parse(read("package-lock.json")).packages[""].license, "MIT");
});

test("README: sections in order, badges, screenshots, no developer content", () => {
  const readme = read("README.md");
  const lines = readme.split("\n");
  assert.equal(lines[0], "# SDLCopilot");
  assert.deepEqual(lines.filter((l) => l.startsWith("## ")).map((l) => l.slice(3)),
    ["Requirements", "Install and first start", "Your first ticket", "Common settings", "Documentation"]);
  const badges = [
    "https://github.com/yonatankarp/sdlcopilot/actions/workflows/test.yml/badge.svg?branch=main",
    "https://img.shields.io/badge/node-24%2B-339933?logo=node.js&logoColor=white",
    "https://img.shields.io/badge/platforms-macOS%20%7C%20Linux%20%7C%20Windows%20%28alpha%29-lightgrey",
    "https://img.shields.io/badge/built%20with-Claude%20Agent%20SDK-D97757",
    "https://img.shields.io/badge/license-MIT-blue",
  ];
  for (const url of badges) assert.ok(readme.includes(url), url);
  assert.ok(readme.includes("[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)"), "license badge links to LICENSE");
  const badgeLine = lines[2];
  const idx = badges.map((u) => badgeLine.indexOf(u));
  assert.ok(idx.every((v, i) => v >= 0 && (i === 0 || v > idx[i - 1])), "badges on one line, license last");
  assert.ok(!/img\.shields\.io\/(npm|github\/license|codecov|coveralls)/.test(readme));
  for (const n of ["new-ticket.png", "approval.png", "review-ship.png"]) {
    assert.match(readme, new RegExp(`!\\[[^\\]]+\\]\\(docs/images/${n.replace(".", "\\.")}\\)`), n);
    assert.ok(fs.statSync(path.join(root, "docs/images", n)).size > 0, n);
  }
  // A GIF, inline: GitHub plays no video kept in the repo.
  assert.match(readme, /!\[[^\]]+\]\(docs\/images\/demo\.gif\)/);
  assert.ok(!/demo\.(mp4|png)/.test(readme));
  const gif = fs.statSync(path.join(root, "docs/images/demo.gif")).size;
  assert.ok(gif > 0 && gif < 10 * 1024 * 1024);
  assert.ok(readme.indexOf("docs/images/demo.gif") < readme.indexOf("```mermaid"));
  assert.ok(readme.indexOf("```mermaid") < readme.indexOf("## Install and first start"));
  assert.ok(!readme.includes("board.png"));
  assert.ok(!fs.existsSync(path.join(root, "docs/images/board.png")));
  for (const s of ["npm test", "npm run e2e", "npm run check", "| Step |", "src/core/"]) assert.ok(!readme.includes(s), s);
  for (const l of ["docs/guide/README.md", "docs/development.md", "docs/design-notes/README.md", "docs/architecture.md", "docs/testing.md"]) assert.ok(readme.includes(`](${l})`), l);
  assert.match(readme, /^- \[[^\]]+\]\(docs\/testing\.md\): \S/m);
  const blocks = mermaid(readme);
  assert.equal(blocks.length, 1);
  assert.ok(readme.indexOf("```mermaid") < readme.indexOf("## Requirements"));
  assertMermaidThemeSafe(blocks[0]);
});

test("testing doc: four layers in order, what each catches and misses, #51 and links", () => {
  const t = read("docs/testing.md");
  assert.equal(t.split("\n")[0], "# How it's tested");
  const heads = ["Evals", "Deterministic tests", "Real-SDK e2e", "Screenshot pipeline"];
  let last = -1;
  for (const h of heads) {
    const i = t.indexOf(`\n## ${h}\n`);
    assert.ok(i > last, h);
    last = i;
    const s = sectionOf(t, h);
    assert.ok(s.includes("**Catches:**"), h);
    assert.ok(s.includes("**Doesn't catch:**"), h);
  }
  const has = (head: string, strs: string[]) => { const s = sectionOf(t, head); for (const x of strs) assert.ok(s.includes(x), `${head}: ${x}`); };
  has("Evals", ["npm run eval", "by hand", "real API calls", "5 tasks", "build phase", "not part of `npm test` or CI",
    "](https://github.com/yonatankarp/SDLCopilot/issues/51)", "prompt-regression gate", "](guide/evals.md)",
    "npm run eval -- --pr", "npm run eval -- --main", "docs/evals/", "reminder", "](evals/README.md)"]);
  const evalsSection = sectionOf(t, "Evals");
  for (const gone of ["Nothing runs them automatically", "not done today"]) assert.ok(!evalsSection.includes(gone), gone);
  assert.ok(!t.includes("required check"));
  has("Deterministic tests", ["npm test", "npm run e2e", "every pull request", "no API calls", "model quality"]);
  has("Real-SDK e2e", ["only the model is faked", "tool calls", "sandbox", "permission"]);
  has("Screenshot pipeline", ["npm run screenshots", "not a visual regression test"]);
  assert.ok(t.includes("](development.md)"));
});

test("eval guide: task layout, adding a task, results and cost", () => {
  const t = read("docs/guide/evals.md");
  for (const h of ["What it does", "When it happens", "What you see and do", "Settings"]) assert.ok(t.includes(`\n## ${h}\n`), h);
  const has = (head: string, strs: string[]) => { const s = sectionOf(t, head); for (const x of strs) assert.ok(s.includes(x), `${head}: ${x}`); };
  has("How a task is built", ["evals/tasks/", "repo/", "hidden/", "task.json", "`title`", "`request`", "`plan`", "`done`", "exited 0"]);
  has("Adding a task", ["fail before", "--tasks"]);
  for (const s of ["--budget", "--run-budget", "`skipped`"]) assert.ok(t.includes(s), s);
  has("Reading the results", ["evals/results/", "`status`", "`passed`", "`costUsd`", "`turns`", "`seconds`", "`output`"]);
  has("Comparing a PR with main", ["--pr", "--main", "docs/evals/", "evals/<sha7>", "reminder", "ci/eval-reminder.ts", "`pending`", "`failure`", "`error`", "untracked", "](../evals/README.md)"]);
  assert.ok(!t.includes("required check"));
  has("Cost", ["real API calls"]);
  assert.match(sectionOf(t, "Cost"), /\$0\.\d/);
  assert.ok(t.includes("](../testing.md)"));
});

test("architecture doc: pipeline diagram and one paragraph per problem, each linked to a design note", () => {
  const t = read("docs/architecture.md");
  assert.equal(t.split("\n")[0], "# How SDLCopilot works");
  const blocks = mermaid(t);
  assert.equal(blocks.length, 1);
  const d = blocks[0];
  assertMermaidThemeSafe(d);
  let last = -1;
  for (const s of ["Intent", "Spec", "You approve the spec", "Plan", "Plan check", "Build in the ticket's own worktree", "Checks in the sandbox",
    "Review with fresh context", "Pull request", "CI and review comments", "Merge"]) {
    const i = d.indexOf(s, last);
    assert.ok(i > last, s);
    last = i;
  }
  assert.ok(d.includes("class specGate,planGate,askGate human"));
  assert.ok(d.includes("ci -.->|failed CI or review comments| build"));
  const heads = ["Worktree isolation", "Spec and plan gates", "Sandboxed verification", "Review loop", "PR babysitting"];
  let pos = -1;
  for (const h of heads) {
    const i = t.indexOf(`### ${h}`);
    assert.ok(i > pos, h);
    pos = i;
    const rest = t.slice(i + 4);
    const end = rest.indexOf("\n### ");
    const section = end < 0 ? rest : rest.slice(0, end);
    assert.ok(section.includes("Without it") || section.includes("Without them"), h);
    assert.match(section, /\]\(design-notes\/steps\/[^)]+\.md\)/, h);
  }
});

test("the user guide covers every topic", () => {
  const pages = ["getting-started", "configuration", "board", "repositories", "intent-forms", "github-issues", "gates", "models", "checks",
    "review", "visual-check", "shipping", "audit-trail", "repo-context", "debug", "security", "evals", "troubleshooting", "upgrading"];
  const index = read("docs/guide/README.md");
  for (const p of pages) assert.ok(index.includes(`](${p}.md)`), p);
  const config = read("docs/guide/configuration.md");
  assert.ok(config.includes("~/.sdlcopilot"));
  const checks = read("docs/guide/checks.md");
  // Built, not a literal: CodeQL reads `includes("<host>")` as URL sanitisation (js/incomplete-url-substring-sanitization).
  const maven = ["repo", "maven", "apache", "org"].join(".");
  assert.ok(checks.includes("VERIFY_ALLOWED_DOMAINS") && checks.includes(maven));
  for (const f of files().filter((f) => f.startsWith("docs/guide/"))) assert.ok(!/kotlin/i.test(read(f)), f);
});

// Variables of other tools that the lab reads or passes through; they are not the lab's settings.
const OTHER_TOOLS_ENV = new Set(["ANDROID_AVD_HOME", "ANDROID_HOME", "ANDROID_SDK_ROOT", "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX", "CLAUDE_CONFIG_DIR",
  "DISPLAY", "GIT_HTTP_LOW_SPEED_LIMIT", "GIT_HTTP_LOW_SPEED_TIME", "GIT_SSH_COMMAND", "GRADLE_OPTS", "GRADLE_USER_HOME", "HTTPS_PROXY", "HTTP_PROXY", "JAVA_HOME", "JDK_JAVA_OPTIONS", "PATH", "PLAYWRIGHT_BROWSERS_PATH"]);

test("the configuration guide has a table row for every setting the code reads", async () => {
  const { SETTINGS } = await import("../../src/core/overrides.ts");
  const src = files().filter((f) => f.startsWith("src/") && f.endsWith(".ts")).map(read).join("\n");
  const names = new Set<string>(SETTINGS.map((s: { name: string }) => s.name));
  // Every phase has its TIER_<PHASE> setting.
  for (const m of src.matchAll(/name: "([a-z]+)", order: \d+/g)) names.add(`TIER_${m[1].toUpperCase()}`);
  // Settings read straight from the environment (DATA_DIR, LAB_DISPLAY).
  for (const m of src.matchAll(/\benv(?:\.([A-Z][A-Z0-9_]+)|\[\s*"([A-Z][A-Z0-9_]+)"\s*\])/g)) {
    const n = m[1] ?? m[2];
    if (!OTHER_TOOLS_ENV.has(n)) names.add(n);
  }
  for (const n of ["MAX_SECURITY_ROUNDS", "SECURITY_PATTERNS", "TIER_SECURITY", "TIER_PLANCHECK", "TIER_RETRO", "DATA_DIR", "LAB_DISPLAY", "AUTO_START"]) assert.ok(names.has(n), `found ${n}`);
  const rows = read("docs/guide/configuration.md").split("\n").filter((l) => l.startsWith("| `"));
  const missing = [...names].filter((n) => !rows.some((r) => r.split("|")[1].includes(`\`${n}\``)));
  assert.deepEqual(missing, []);
});

test("the budget defaults in the configuration guide and the Settings screen are the code's", async () => {
  const { budgetSettings } = await import("../../src/core/budget.ts");
  const { SETTINGS } = await import("../../src/core/overrides.ts");
  const d = budgetSettings({});
  const rows = read("docs/guide/configuration.md").split("\n");
  for (const [name, value] of [["MAX_BUDGET_USD", d.maxBudgetUsd], ["MAX_TICKET_USD", d.maxTicketUsd]] as const) {
    assert.ok(rows.some((r) => r.startsWith(`| \`${name}\` | \`${value}\` |`)), `${name}'s row says ${value}`);
    assert.match(SETTINGS.find((s: { name: string }) => s.name === name)!.meaning, new RegExp(`\\(default ${value}\\)`), name);
  }
});

test("visual-check guide covers R25", () => {
  const t = read("docs/guide/visual-check.md");
  for (const s of ["Web", "Desktop", "Android", "iOS", "Terminal", "Screen Recording", "Xvfb", "lab-screenshots/", "merged or closed", "Windows", "iOS needs macOS", "approve"]) {
    assert.ok(t.includes(s), s);
  }
  assert.ok(read("docs/guide/README.md").includes("](visual-check.md)"));
  assert.ok(read("docs/guide/review.md").includes("](visual-check.md)"));
});

test("the upgrade note covers the rename", () => {
  const t = read("docs/guide/upgrading.md");
  for (const s of ["~/.sdlcopilot", `DATA_DIR=~/.${["agentic", "sdlc", "lab"].join("-")}`, "X-SDLCopilot-Token", "sdlcopilot <sdlcopilot@localhost>", "docs/agentic/"]) {
    assert.ok(t.includes(s), s);
  }
});

test("design notes keep every step and lesson", () => {
  const steps = ["01-foundation", "02-plan-gate", "02b-api-token", "03-verify", "03b-artifacts", "03c-spec", "03d-intent-template", "03e-phase-models",
    "04-review", "04b-repos", "05-ship", "06-observe", "06b-evals", "06c-slices", "06d-new-ticket-dialog", "06e-design", "06f-features", "07-context", "07b-issues"];
  for (const s of steps) assert.ok(fs.existsSync(path.join(root, "docs/design-notes/steps", `${s}.md`)), s);
  assert.ok(fs.existsSync(path.join(root, "docs/design-notes/lessons/03-agent-loop.md")));
  assert.ok(!fs.existsSync(path.join(root, "docs/steps")) && !fs.existsSync(path.join(root, "docs/lessons")));
  const index = read("docs/design-notes/README.md");
  assert.ok(index.includes("| Step |") && /^\| \[?08\b/m.test(index) && index.includes("previously called"));
});

test("the UI redesign rules cover every shared requirement", () => {
  const note = read("docs/design-notes/steps/11-ui-redesign.md");
  assert.ok(read("docs/design-notes/README.md").includes("](steps/11-ui-redesign.md)"));
  let last = -1;
  for (let n = 1; n <= 12; n++) {
    const i = note.indexOf(`**R${n}. `);
    assert.ok(i > last, `R${n} missing or out of order`);
    last = i;
  }
  for (const s of ["Inbox", "Now", "History", "Debug", "new-ticket dialog", "#67", "#68", "#69", "#70", "Needs you → Working on it → On GitHub → Done"]) assert.ok(note.includes(s), s);
  const lower = note.toLowerCase();
  for (const s of ["model tier", "branch name", "session id", "per-run cost", "raw diff", "tool calls", "step dashes", "relative time stamp"]) assert.ok(lower.includes(s), s);
  const head = "## Checklist for each child issue";
  const start = note.indexOf(head);
  assert.ok(start >= 0);
  const rest = note.slice(start + head.length);
  const end = rest.indexOf("\n## ");
  const section = end < 0 ? rest : rest.slice(0, end);
  assert.ok(section.split("\n").filter((l) => l.startsWith("- [ ] ")).length >= 5);
  const sl = section.toLowerCase();
  for (const s of ["removed", "real ticket", "without scrolling", "scroll position", "axe", "light and dark"]) assert.ok(sl.includes(s), s);
});

test("developer doc has layout, commands and screenshots", () => {
  const t = read("docs/development.md");
  for (const s of ["src/core/", "npm test", "npm run e2e", "npx playwright install chromium", "npm run check", "npm run screenshots", "npm run demo", "ffmpeg"]) assert.ok(t.includes(s), s);
});

test("demo segments: idle sped up to fit, too much normal time is an error", async () => {
  const { segments } = await import("../e2e/record-demo.ts");
  const total = (segs: { from: number; to: number; speed: number }[]) => segs.reduce((s, x) => s + (x.to - x.from) / x.speed, 0);
  const segs = segments([[10_000, 70_000]], 100_000);
  assert.ok(typeof segs !== "string");
  assert.equal(segs.length, 3);
  assert.ok(segs[1].speed >= 4);
  assert.ok(total(segs) <= 110);
  assert.equal(typeof segments([], 200_000), "string");
  const merged = segments([[10_000, 40_000], [30_000, 70_000]], 100_000);
  assert.ok(typeof merged !== "string");
  assert.equal(merged.length, 3);
});

test("the configuration guide states the priority order, the flag syntax and the restart-only settings", () => {
  const t = read("docs/guide/configuration.md");
  assert.ok(t.includes("npm start -- --"));
  assert.ok(/PORT/.test(t) && /OPEN_BROWSER/.test(t) && /restart-only/.test(t));
  const at = (s: string) => t.indexOf(s);
  const order = ["A ticket's own choice", "The Settings screen", "An `npm start` flag", "The environment variable", "The default"].map(at);
  assert.ok(order.every((i) => i >= 0) && order.every((i, k) => k === 0 || i > order[k - 1]), "ticket, Settings, flags, environment, default");
  assert.ok(t.includes("tier and effort"));
});

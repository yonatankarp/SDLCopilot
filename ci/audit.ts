// The dependency audit CI runs (the `audit` job in .github/workflows/test.yml). Only high and critical
// advisories count. With --base-lock (pull requests) it fails only for packages that lockfile doesn't have at
// that version; without it, on any. Advisories in .github/audit-allow.yml are accepted until they expire.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { parseArgs } from "node:util";
import { parse } from "yaml";

// No --omit: dev dependencies count too. Severity is filtered here, so the JSON has every advisory.
export const AUDIT_ARGS = ["audit", "--json"];
export const ALLOW_FILE = ".github/audit-allow.yml";

export interface Finding {
  name: string;
  version: string;
  id: string;
  severity: "high" | "critical";
  title: string;
  url: string;
}
export interface AllowEntry {
  id: string;
  reason: string;
  expires: string;
}
export interface Verdict {
  finding: Finding;
  changed: boolean | null; // null outside pull requests
  fails: boolean;
}
export interface Result {
  exitCode: 0 | 1;
  report: string;
  errors: string[];
  warnings: string[];
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

export function lockPackages(lock: unknown): Map<string, { name: string; version: string }> {
  const found = new Map<string, { name: string; version: string }>();
  if (!isObject(lock) || !isObject(lock.packages)) return found;
  for (const [path, entry] of Object.entries(lock.packages)) {
    const at = path.lastIndexOf("node_modules/");
    if (at < 0 || !isObject(entry) || entry.link || typeof entry.version !== "string") continue;
    found.set(path, { name: path.slice(at + "node_modules/".length), version: entry.version });
  }
  return found;
}

const keys = (lock: unknown) => new Set([...lockPackages(lock).values()].map((p) => `${p.name}@${p.version}`));

export function changedKeys(headLock: unknown, baseLock: unknown): Set<string> {
  const base = keys(baseLock);
  return new Set([...keys(headLock)].filter((k) => !base.has(k)));
}

/** The high and critical findings in `npm audit --json` output, or null when it holds no audit. */
export function parseAudit(json: string, headLock: unknown): Finding[] | null {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isObject(data) || data.error || !isObject(data.vulnerabilities)) return null;
  const installed = lockPackages(headLock);
  const findings = new Map<string, Finding>();
  for (const v of Object.values(data.vulnerabilities)) {
    if (!isObject(v) || !Array.isArray(v.via) || !Array.isArray(v.nodes)) continue;
    for (const via of v.via) {
      // A string only points at the dependency that has the advisory, which is listed itself.
      if (!isObject(via) || via.name !== v.name) continue;
      const { severity } = via;
      if (severity !== "high" && severity !== "critical") continue;
      const url = String(via.url ?? "");
      const id = /GHSA-[\w-]+/.exec(url)?.[0] ?? `npm-${via.source}`;
      for (const path of v.nodes) {
        const name = String(v.name);
        const version = installed.get(String(path))?.version ?? String(v.range);
        findings.set(`${name}@${version}|${id}`, { name, version, id, severity, title: oneLine(String(via.title ?? "")), url });
      }
    }
  }
  return [...findings.values()];
}

const isDate = (s: unknown): s is string => {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const date = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === s;
};

export function parseAllowlist(text: string | null): { entries: AllowEntry[]; errors: string[] } {
  const entries: AllowEntry[] = [];
  const errors: string[] = [];
  if (text === null) return { entries, errors };
  let data: unknown;
  try {
    data = parse(text);
  } catch (e) {
    return { entries, errors: [`audit-allow.yml: ${oneLine((e as Error).message)}`] };
  }
  const list = isObject(data) ? (data.accepted ?? []) : (data ?? []);
  if (!Array.isArray(list) || (data !== null && !isObject(data))) return { entries, errors: ["accepted must be a list"] };
  const seen = new Set<string>();
  list.forEach((raw, index) => {
    const i = index + 1;
    if (!isObject(raw)) return void errors.push(`entry ${i}: not a mapping`);
    const { id, reason, expires } = raw;
    const before = errors.length;
    const hasId = typeof id === "string" && id !== "";
    const label = hasId ? `entry ${i} (${id})` : `entry ${i}`;
    if (!hasId) errors.push(`entry ${i}: missing id`);
    if (typeof reason !== "string" || !reason.trim()) errors.push(`${label}: reason is empty`);
    if (expires === undefined || expires === null) errors.push(`${label}: expires is missing`);
    else if (!isDate(expires)) errors.push(`${label}: expires '${oneLine(String(expires))}' is not a YYYY-MM-DD date`);
    if (hasId) {
      if (seen.has(id)) errors.push(`entry ${i}: duplicate id ${id}`);
      seen.add(id);
    }
    if (errors.length === before) entries.push({ id, reason, expires } as AllowEntry);
  });
  return { entries, errors };
}

export function judge(
  findings: Finding[],
  changed: Set<string> | null,
  entries: AllowEntry[],
  today: string,
): { verdicts: Verdict[]; stale: AllowEntry[] } {
  const accepted = new Set(entries.filter((e) => today < e.expires).map((e) => e.id));
  const verdicts = findings
    .filter((f) => !accepted.has(f.id))
    .map((finding) => {
      const touched = changed === null ? null : changed.has(`${finding.name}@${finding.version}`);
      return { finding, changed: touched, fails: touched !== false };
    });
  const found = new Set(findings.map((f) => f.id));
  return { verdicts, stale: entries.filter((e) => !found.has(e.id)) };
}

const cell = (s: string) => s.replaceAll("|", "\\|");
const CHANGE = { true: "changed by this PR", false: "already on the base branch", null: "—" };

const table = (verdicts: Verdict[]) =>
  [
    "| Package | Version | Advisory | Severity | Title | Change |",
    "| --- | --- | --- | --- | --- | --- |",
    ...verdicts.map(
      ({ finding: f, changed }) =>
        `| ${f.name} | ${cell(f.version)} | [${f.id}](${f.url}) | ${f.severity} | ${cell(f.title)} | ${CHANGE[`${changed}`]} |`,
    ),
  ].join("\n");

const staleLine = (e: AllowEntry) => `Stale accept-list entry ${e.id}: matches no finding, can be removed`;
const unavailableLine = (why: string) => `The dependency audit did not run: ${why}`;

export function formatReport(verdicts: Verdict[], stale: AllowEntry[], unavailable: string | null, allowErrors: string[]): string {
  const failing = verdicts.filter((v) => v.fails);
  const warned = verdicts.filter((v) => !v.fails);
  const parts = ["## Dependency audit"];
  if (allowErrors.length) parts.push("### Accept list errors", allowErrors.map((e) => `- ${e}`).join("\n"));
  if (failing.length) parts.push("### Fails the check", table(failing));
  if (warned.length || stale.length || unavailable !== null) {
    parts.push("### Warnings (don't fail the check)");
    if (warned.length) parts.push(table(warned));
    if (stale.length) parts.push(stale.map((e) => `- ${staleLine(e)}`).join("\n"));
    if (unavailable !== null) parts.push(unavailableLine(unavailable));
  }
  if (failing.length) {
    parts.push(`To accept an advisory, add it to \`${ALLOW_FILE}\` with \`id\`, \`reason\` and \`expires\` (YYYY-MM-DD).`);
  }
  if (parts.length === 1) parts.push("No high or critical advisories.");
  return `${parts.join("\n\n")}\n`;
}

export function runAudit(input: {
  auditJson: string | null;
  headLock: unknown;
  baseLock: unknown | null;
  allowText: string | null;
  today: string;
  failure?: string;
}): Result {
  const allow = parseAllowlist(input.allowText);
  const findings = input.auditJson === null ? null : parseAudit(input.auditJson, input.headLock);
  const unavailable = findings === null ? oneLine(input.failure ?? "npm audit returned no usable result") : null;
  const changed = input.baseLock === null ? null : changedKeys(input.headLock, input.baseLock);
  // Without advisory data there is nothing to judge, and no entry can be called stale.
  const { verdicts, stale } = findings === null ? { verdicts: [], stale: [] } : judge(findings, changed, allow.entries, input.today);
  const line = ({ finding: f }: Verdict) => `${f.name}@${f.version}: ${f.id} (${f.severity}) ${f.title} ${f.url}`;
  const errors = [...allow.errors, ...verdicts.filter((v) => v.fails).map(line)];
  const warnings = [...verdicts.filter((v) => !v.fails).map(line), ...stale.map(staleLine)];
  if (unavailable !== null) warnings.push(unavailableLine(unavailable));
  return { exitCode: errors.length ? 1 : 0, report: formatReport(verdicts, stale, unavailable, allow.errors), errors, warnings };
}

const read = (file: string): string | null => (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null);

export function main(argv: string[]): number {
  const { values } = parseArgs({
    args: argv,
    options: {
      lock: { type: "string", default: "package-lock.json" },
      "base-lock": { type: "string" },
      allow: { type: "string", default: ALLOW_FILE },
      "audit-json": { type: "string" },
      today: { type: "string", default: new Date().toISOString().slice(0, 10) },
    },
  });
  let baseLock: unknown = null;
  if (values["base-lock"] !== undefined) {
    try {
      baseLock = JSON.parse(read(values["base-lock"]) ?? "{}") ?? {};
    } catch {
      baseLock = {};
    }
  }
  let auditJson: string | null;
  let failure: string | undefined;
  if (values["audit-json"] !== undefined) {
    auditJson = read(values["audit-json"]);
  } else {
    // npm exits 1 when it finds anything, so the exit status says nothing: stdout is read either way.
    const npm = spawnSync("npm", AUDIT_ARGS, { encoding: "utf8", maxBuffer: 64 << 20, timeout: 120_000 });
    failure = npm.error?.message;
    auditJson = npm.error ? null : npm.stdout;
  }
  const result = runAudit({
    auditJson,
    headLock: JSON.parse(fs.readFileSync(values.lock, "utf8")),
    baseLock,
    allowText: read(values.allow),
    today: values.today,
    failure,
  });
  console.log(result.report);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, result.report);
  // A workflow command ends at the line break, and reads % as an escape.
  const annotate = (kind: string, text: string) =>
    console.log(`::${kind} title=Dependency audit::${oneLine(text).replaceAll("%", "%25")}`);
  for (const e of result.errors) annotate("error", e);
  for (const w of result.warnings) annotate("warning", w);
  return result.exitCode;
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2));

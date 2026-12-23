// What the review, the security review and their fix runs share: finding ids, follow-ups and the fix contract.

type Severity = "blocking" | "suggestion";

/** What every fix run (checks, review, security) is told about asking, tests and \`## Needs you\`: one copy. */
export const FIX_CONTRACT = `You can't ask the person during this run. Fix every one you can. Add a missing test to the feature's existing test file, after its last test, or in a new test file: adding never asks. Changing or deleting an existing test's lines asks the person first, so do it only if the test itself is wrong. A choice the spec and plan leave open: decide, and say so in your summary. Only if something truly needs the person (a decision the spec contradicts, access, a secret), end your summary with a \`## Needs you\` section listing each: the lab then stops for them instead of starting the checks and review again. Check each item again in this run before you list it (run the command, read the file): a blocker an earlier round reported may be fixed by now, and one you didn't check is left out.`;

/** How a later round follows up on the previous one's findings: the review's and the security review's prompts. */
export const FOLLOW_UP_RULES = `For each one, add a followUp with its id (F1, F2, ...): fixed, still open, or no longer applies (say why). A finding that is still open keeps its severity: change it only with a reason. Don't report a previous finding again as a new one: new findings are for problems not listed here, with an empty id. If you do report a listed problem as a finding, in any words, give it that finding's id.`;

export interface FollowUp {
  id: string;
  status: "fixed" | "still open" | "no longer applies";
  severity: Severity;
  reason: string;
}
export interface FollowedUp {
  id: string;
  title: string;
  status: "fixed" | "still open" | "no longer applies" | "not followed up";
  was: Severity;
  severity: Severity;
  reason: string;
  /** The reviewer asked for another severity without a reason: the old one was kept. */
  kept: boolean;
}

/**
 * Findings with ids: one that has an earlier finding's id keeps it (the same problem, maybe reworded); any other gets
 * the next free F number. Findings stored before ids existed are numbered in order, as the prompt then showed them.
 */
export function numbered<F extends { id?: string }>(findings: F[], earlier: { id?: string }[] = []): (F & { id: string })[] {
  const known = new Set(earlier.map((e) => e.id));
  let n = Math.max(0, ...[...known, ...findings.map((f) => f.id)].map((id) => Number(/^F(\d+)$/.exec(id ?? "")?.[1] ?? 0)));
  const used = new Set<string>();
  return findings.map((f) => {
    const id = f.id && (known.has(f.id) || !earlier.length) && !used.has(f.id) ? f.id : `F${++n}`;
    used.add(id);
    return { ...f, id };
  });
}

/** A finding as the review and the security review keep it: what followUp needs. */
type Followed = { id?: string; severity: Severity; title: string; file: string; row?: string };

/** Previous findings and what the reviewer said about each, matched by id: what carries into this round, and what is shown. */
export function followUp<F extends Followed>(prev: F[], ups: FollowUp[] | undefined, rows: { id: string; status: string; evidence: string }[] = []): { carried: (F & { id: string })[]; previous: FollowedUp[] } {
  const carried: (F & { id: string })[] = [];
  const previous: FollowedUp[] = [];
  const seen = new Set<string>();
  for (const p of numbered(prev)) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    const u = (ups ?? []).find((x) => x.id === p.id);
    const reason = u?.reason ?? "";
    const rec = (status: FollowedUp["status"], severity: Severity, why: string, kept = false) =>
      previous.push({ id: p.id, title: p.title, status, was: p.severity, severity, reason: why, kept });
    if (u?.status === "fixed") rec("fixed", p.severity, reason);
    else if (u?.status === "no longer applies" && reason.trim()) rec("no longer applies", p.severity, reason);
    else if (u?.status === "still open") {
      const change = u.severity !== p.severity;
      const ok = change && reason.trim() !== "";
      const severity = ok ? u.severity : p.severity;
      rec("still open", severity, reason, change && !ok);
      carried.push({ ...p, severity });
    } else if (p.row && rows.some((r) => r.id === p.row && r.status === "met")) rec("fixed", p.severity, "its row is met");
    else {
      rec("not followed up", p.severity, "");
      carried.push({ ...p });
    }
  }
  return { carried, previous };
}

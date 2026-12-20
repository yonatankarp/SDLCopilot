import type { PlanOutputDef } from "../../core/feature.ts";

export type CiReason = "different OS" | "needs secrets" | "network" | "needs root" | "other";
const REASONS: CiReason[] = ["different OS", "needs secrets", "network", "needs root", "other"];

export interface CiOnlyStep { step: string; where: string; triggers: string[]; reason: CiReason; why: string }
export interface CiOnly { found: boolean; steps: CiOnlyStep[] }

export const CI_ONLY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["found", "steps"],
  properties: {
    found: { type: "boolean", description: "Whether the repo has any CI configuration" },
    steps: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["step", "where", "triggers", "reason", "why"],
        properties: {
          step: { type: "string", description: "What it runs, e.g. `npm run e2e`" },
          where: { type: "string", description: "Workflow and job, with the matrix entry, e.g. `test.yml / test (macos-latest)`" },
          triggers: { type: "array", items: { type: "string" }, description: "What runs it: pull request, push, nightly, manual" },
          reason: { type: "string", enum: REASONS },
          why: { type: "string", description: "A short explanation, e.g. the host it needs" },
        },
      },
    },
  },
};

export function osName(platform: NodeJS.Platform): string {
  return platform === "linux" ? "Linux" : platform === "darwin" ? "macOS" : platform === "win32" ? "Windows" : platform;
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");

/** The planner's value, tolerantly: junk becomes an empty list. */
export function parseCiOnly(v: unknown): CiOnly {
  if (!v || typeof v !== "object") return { found: false, steps: [] };
  const o = v as { found?: unknown; steps?: unknown };
  const steps = (Array.isArray(o.steps) ? o.steps : [])
    .filter((s): s is Record<string, unknown> => !!s && typeof s === "object" && typeof (s as { step?: unknown }).step === "string")
    .map((s) => ({
      step: str(s.step),
      where: str(s.where),
      triggers: Array.isArray(s.triggers) ? s.triggers.filter((t): t is string => typeof t === "string") : [],
      reason: REASONS.includes(s.reason as CiReason) ? (s.reason as CiReason) : "other",
      why: str(s.why),
    }));
  return { found: o.found !== false, steps };
}

const plain = (s: string) => s.replaceAll("`", "'");

/** One Markdown line per step. */
export function ciStepLines(steps: CiOnlyStep[]): string[] {
  return steps.map((s) => `- \`${plain(s.step)}\` (${plain(s.where)}; ${s.triggers.length ? s.triggers.join(", ") : "any trigger"}): ${s.reason}, ${plain(s.why)}`);
}

export function renderCiOnly(c: CiOnly): string {
  const body = c.found === false
    ? "No CI config found: the check command comes from the build files or README."
    : !c.steps.length
      ? "None: the check command covers every CI verification step."
      : ciStepLines(c.steps).join("\n");
  return `### CI only\n\n${body}`;
}

function lab(platform: NodeJS.Platform, allowedDomains: string[]): string {
  const net = allowedDomains.length ? `Checks may reach: ${allowedDomains.join(", ")}.` : "Checks have no network.";
  return `Checks run on ${osName(platform)}. ${net}`;
}

/** What the planner is told. */
export function ciInstructions(platform: NodeJS.Platform, allowedDomains: string[]): string {
  return `CI: read every CI config in the repo (.github/workflows/*, .gitlab-ci.yml, .circleci/config.yml, any other): every workflow, job and matrix entry, whatever triggers it (pull request, push, schedule, manual dispatch). The lab does not parse it for you.

Split the steps. Setup steps are checkout, toolchain setup, dependency installs (npm ci), OS packages, browser downloads, system settings (sysctl), caches and artifact uploads: they count as already done, and go in neither \`checkCommand\` nor \`ciOnly\`. Verification steps are tests, type-check, lint, build, e2e and the like.

${lab(platform, allowedDomains)} A step on a matrix of operating systems runs once here; each other OS is a \`ciOnly\` entry with reason "different OS". A job pinned to another OS is CI only. A step needing hosts outside the list is "network", naming the host. A step that references secrets or tokens (secrets.*, credentials) is "needs secrets" and is never put in the check command. A step needing root or system changes the check sandbox can't make is "needs root". Any other step that can't run here is "other", with the reason stated. Each \`ciOnly\` entry lists its workflow and job, its triggers and a short reason.

\`checkCommand\` runs every verification step that can run here, in the order CI runs them, joined with &&. It keeps the usual rules: one command, run from the repo root, nothing installed or downloaded, no inline scripts.

Return \`ciOnly\`. With no CI config, set found to false and steps to [], and say in the plan that no CI config was found. If no CI step can run here, say why in the plan.`;
}

/** What the plan check is told. */
export function ciCheckInstructions(platform: NodeJS.Platform, allowedDomains: string[]): string {
  return `The plan lists the CI steps the check can't cover under "CI only". Read the repo's CI config too (.github/workflows/*, .gitlab-ci.yml, .circleci/config.yml, others). ${lab(platform, allowedDomains)} Report as a problem, naming the step:
- a CI verification step that could run here but is in neither the check command nor the "CI only" list;
- a "CI only" entry whose reason doesn't hold, e.g. "different OS" for a step that runs on ${osName(platform)};
- a check command that runs a step needing secrets, or hosts outside the allowed list.
Setup steps (checkout, installs, downloads, caches, uploads) are not problems.`;
}

export function ciPlanOutput(platform: NodeJS.Platform, allowedDomains: string[]): PlanOutputDef {
  return {
    key: "ciOnly",
    schema: CI_ONLY_SCHEMA,
    instructions: ciInstructions(platform, allowedDomains),
    checkInstructions: ciCheckInstructions(platform, allowedDomains),
    render: (v) => renderCiOnly(parseCiOnly(v)),
  };
}

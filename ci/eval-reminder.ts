// Marks a PR that touches the agent's prompts, output schemas or model defaults with a `pending` `evals` status,
// as a reminder to run the evals locally. It spends no tokens, uses no secret and never fails the job.
// Node built-ins only: it runs before any `npm ci`.

/** The one list of paths that define what the agent is told, what it must answer and which model it uses. */
export const EVAL_PATHS: RegExp[] = [
  /^evals\//,
  /^src\/core\/models\.ts$/,
  /^src\/core\/(runner|agent)\.ts$/,
  /^src\/agents\//,
  /^src\/features\/[^/]+\/prompts\.ts$/,
  /^src\/features\/[^/]+\/index\.ts$/,
  /^src\/features\/checks\/ci\.ts$/,
  /^src\/features\/issues\/suggest\.ts$/,
  /^src\/features\/ship\/(ship|watch)\.ts$/,
  /^src\/features\/visual\/config\.ts$/,
];

export const needsEvals = (files: string[]) => files.some((f) => EVAL_PATHS.some((re) => re.test(f)));

export const reminderDescription = (pr: number) => `Prompts or models changed: run npm run eval -- --pr ${pr} locally`;

export type Api = (method: "GET" | "POST", path: string, body?: object) => Promise<unknown>;

/** Always returns 0: a reminder never turns a PR red. */
export async function reminder(d: { env: Record<string, string | undefined>; api: Api; log: (line: string) => void }): Promise<number> {
  try {
    const { env, api, log } = d;
    if (env.IS_FORK === "true" || env.ACTOR === "dependabot[bot]") {
      log("Skipped: fork or Dependabot PR (no write token).");
      return 0;
    }
    const repo = env.GITHUB_REPOSITORY;
    const pr = Number(env.PR_NUMBER);
    const files: string[] = [];
    for (let page = 1; page <= 30; page++) {
      const got = (await api("GET", `/repos/${repo}/pulls/${pr}/files?per_page=100&page=${page}`)) as { filename: string }[];
      files.push(...got.map((f) => f.filename));
      if (got.length < 100) break;
    }
    if (!needsEvals(files)) {
      log("No prompt, schema, model-default or evals change: nothing to do.");
      return 0;
    }
    const statuses = (await api("GET", `/repos/${repo}/commits/${env.HEAD_SHA}/statuses?per_page=100`)) as { context: string }[];
    if (statuses.some((s) => s.context === "evals")) {
      log("evals is already set on this commit: left as it is.");
      return 0;
    }
    await api("POST", `/repos/${repo}/statuses/${env.HEAD_SHA}`, { state: "pending", context: "evals", description: reminderDescription(pr) });
    log("Set evals to pending.");
  } catch (e) {
    d.log(`::warning::Eval reminder: ${e instanceof Error ? e.message : String(e)}`);
  }
  return 0;
}

async function main(): Promise<number> {
  const base = process.env.GITHUB_API_URL ?? "https://api.github.com";
  const api: Api = async (method, path, body) => {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${process.env.GH_TOKEN}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        ...(body && { "Content-Type": "application/json" }),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error(`${method} ${path}: ${res.status}`);
    return res.json();
  };
  return reminder({ env: process.env, api, log: console.log });
}

if (import.meta.main) process.exitCode = await main();

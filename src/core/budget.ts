export interface Budgets {
  /** Per run, every phase except the build (MAX_BUDGET_USD). */
  maxBudgetUsd: number;
  /** Per run in the build's session (MAX_BUILD_BUDGET_USD); default: maxBudgetUsd. */
  maxBuildBudgetUsd: number;
  /** A ticket's total cost (MAX_TICKET_USD); undefined: no cap. */
  maxTicketUsd?: number;
}

/** The budget settings. A bad value throws, naming the setting: at start (the server doesn't start) and on a save. */
export function budgetSettings(env: Record<string, string | undefined>): Budgets {
  const positive = (name: string): number | undefined => {
    const raw = env[name];
    if (raw === undefined || raw === "") return undefined;
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) throw new Error(`${name} must be a positive number of dollars, not "${raw}"`);
    return n;
  };
  const maxBudgetUsd = positive("MAX_BUDGET_USD") ?? 1;
  return { maxBudgetUsd, maxBuildBudgetUsd: positive("MAX_BUILD_BUDGET_USD") ?? maxBudgetUsd, maxTicketUsd: positive("MAX_TICKET_USD") };
}

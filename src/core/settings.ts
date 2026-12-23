import { budgetSettings } from "./budget.ts";

/**
 * A setting, declared once by whoever reads it (the core or a feature): what it means, its default, its check, and
 * whether it waits for a restart. The composition root lists every declaration; the core builds the Settings
 * screen's list, the flags it knows, the check on start and on save, and the defaults from them.
 */
export interface SettingDef {
  /** What it does, for the Settings screen, its default included in the words ("(default 3)"). */
  meaning: string;
  /** Its value when unset; none: unset means empty or off. */
  default?: string;
  /** Throws a message naming the setting when the value is bad. value: the setting's, else its default. */
  check?: (value: string | undefined, name: string, env: NodeJS.ProcessEnv) => void;
  /** Read once when the server starts (a change shows "Restart to apply"); the rest apply while it runs. */
  restart?: boolean;
}

/** Settings by name, in the order the Settings screen lists them. */
export type Settings = Record<string, SettingDef>;

/** A whole number of `min` or more. */
export const whole = (min: number): SettingDef["check"] => (v, name) => {
  if (!Number.isInteger(Number(v)) || Number(v) < min) throw new Error(`${name} must be a whole number of ${min} or more, not "${v}"`);
};

/** A positive number of minutes. */
export const minutes: SettingDef["check"] = (v, name) => {
  if (!Number.isFinite(Number(v)) || Number(v) <= 0) throw new Error(`${name} must be a positive number of minutes, not "${v}"`);
};

/** The core's own settings. DATA_DIR is not here: it says where saved settings are, so it is the environment's only. */
export const CORE_SETTINGS: Settings = {
  PORT: { meaning: "The port, on 127.0.0.1 (default 3457)", default: "3457", check: whole(0), restart: true },
  OPEN_BROWSER: { meaning: "1: on the first start, open the token link in your browser", restart: true },
  MAX_PARALLEL: { meaning: "Tickets whose agent runs at once (default 3)", default: "3", check: whole(1) },
  MAX_TURNS: { meaning: "Turns per run (default 80)", default: "80", check: whole(1) },
  // The three budgets are read and checked together (budgetSettings), which also keeps their defaults.
  MAX_BUDGET_USD: { meaning: `Dollars per run, except the build's (default ${budgetSettings({}).maxBudgetUsd})`, check: (_v, _n, env) => void budgetSettings(env) },
  MAX_BUILD_BUDGET_USD: { meaning: "Dollars per run in the build's session (default MAX_BUDGET_USD)" },
  MAX_TICKET_USD: { meaning: `Dollars one ticket may spend in total (default ${budgetSettings({}).maxTicketUsd})` },
};

/** The model tiers' settings: modelSettings reads and checks them, with the phases' TIER_<PHASE>. */
export const MODEL_SETTINGS: Settings = {
  MODEL_STRONG: { meaning: "Model of the strong tier (default opus)" },
  MODEL_BALANCED: { meaning: "Model of the balanced tier (default sonnet)" },
  MODEL_FAST: { meaning: "Model of the fast tier (default haiku)" },
};

/** What the declarations (the core's, then each feature's) give the server: the screen's list, the check, the restart-only names, the values. */
export function settingsFrom(...groups: Settings[]) {
  const all: Settings = {};
  for (const g of groups) {
    for (const [name, d] of Object.entries(g)) {
      if (Object.hasOwn(all, name)) throw new Error(`The setting ${name} is declared twice`);
      all[name] = d;
    }
  }
  return {
    all,
    /** The Settings screen's list. */
    list: Object.entries(all).map(([name, d]) => ({ name, meaning: d.meaning })),
    has: (name: string) => Object.hasOwn(all, name),
    restartOnly: new Set(Object.keys(all).filter((n) => all[n].restart)),
    /** Every declared check, in order: throws the first problem, naming the setting. */
    check: (env: NodeJS.ProcessEnv) => {
      for (const [name, d] of Object.entries(all)) d.check?.(env[name] ?? d.default, name, env);
    },
    /** A setting's value, else its default. Read it where used: a saved change applies at once. */
    value: (env: NodeJS.ProcessEnv, name: string): string | undefined => env[name] ?? all[name]?.default,
  };
}

export type DeclaredSettings = ReturnType<typeof settingsFrom>;

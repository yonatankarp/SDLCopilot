import { readOverrides } from "./overrides.ts";

/** Settings that are read once, when the server starts: a change shows "Restart to apply". */
export const RESTART_ONLY = new Set(["PORT", "OPEN_BROWSER"]);

/** A flag's setting name: `--max-turns` → MAX_TURNS (any case, - and _ the same). */
export function flagName(arg: string): string {
  return arg.replace(/^--/, "").split("=")[0].toUpperCase().replace(/-/g, "_");
}

/** `npm start -- --name=value` arguments → settings. The last one given wins. Throws on a bad argument. */
export function parseFlags(argv: string[], known: (name: string) => boolean): Record<string, string> {
  const out: Record<string, string> = {};
  for (const arg of argv) {
    if (!arg.startsWith("--")) throw new Error(`Unexpected argument "${arg}": give settings as --name=value`);
    const eq = arg.indexOf("=");
    const shown = eq < 0 ? arg : arg.slice(0, eq);
    if (eq < 0) throw new Error(`Flag ${shown} needs a value: ${shown}=<value>`);
    const name = flagName(arg);
    if (name === "DATA_DIR") throw new Error(`Flag ${shown}: DATA_DIR can only be set in the environment (DATA_DIR=... npm start)`);
    if (!known(name)) throw new Error(`Unknown flag ${shown}: there is no setting ${name}`);
    out[name] = arg.slice(eq + 1);
  }
  return out;
}

export type Source = "saved" | "flag" | "env" | "default";

/**
 * The settings as the server reads them: saved (Settings screen) > flag > environment > default. `env` is one
 * object that is never replaced, so everything holding it sees a change at once. DATA_DIR is the environment's only.
 */
export function createConfig(o: { given: NodeJS.ProcessEnv; flags: Record<string, string>; file: string }) {
  const { given, flags, file } = o;
  const env: NodeJS.ProcessEnv = {};
  const merged = (saved: Record<string, string>): NodeJS.ProcessEnv => Object.assign({}, given, flags, saved, { DATA_DIR: given.DATA_DIR });
  const refresh = () => {
    const next = merged(readOverrides(file));
    for (const k of Object.keys(env)) delete env[k];
    Object.assign(env, next);
  };
  const resolve = (name: string) => {
    const saved = readOverrides(file)[name] ?? null;
    const flag = flags[name] ?? null;
    const fromEnv = given[name] ?? null;
    const effective = saved ?? flag ?? fromEnv;
    const source: Source = saved !== null ? "saved" : flag !== null ? "flag" : fromEnv !== null ? "env" : "default";
    return { env: fromEnv, flag, saved, effective, source };
  };
  refresh();
  return { env, refresh, merged, resolve, given, flags, file };
}

export type Config = ReturnType<typeof createConfig>;

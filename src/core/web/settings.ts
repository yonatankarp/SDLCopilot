import { type Agent, agentSetting, refusal } from "../agent.ts";
import { HttpError, readJson, type Routes } from "../http.ts";
import type { Config } from "../config.ts";
import { readOverrides, saveOverride } from "../overrides.ts";
import type { DeclaredSettings } from "../settings.ts";
import type { Weekly } from "../runner.ts";
import { EFFORTS, TIERS, type ModelSettings } from "../models.ts";
import type { Store } from "../store.ts";
import { COLUMNS, type StatusInfo } from "../statuses.ts";
import type { PhaseDef } from "../feature.ts";

/**
 * What the page needs to draw the board and the new-ticket form: statuses and their columns, the steps' labels
 * (a phase's own label; the page capitalises the rest), tiers and efforts.
 */
export function settings(models: () => ModelSettings, statuses: Record<string, StatusInfo>, store: Store, weekly: () => Weekly | null, phases: PhaseDef[] = []): Routes {
  const steps = Object.fromEntries(phases.flatMap((p) => (p.label ? [[p.name, p.label]] : [])));
  return {
    routes: [
      { method: "GET", path: "/api/statuses", handle: () => ({ columns: COLUMNS, statuses, steps }) },
      { method: "GET", path: "/api/spend", handle: ({ url }) => ({ usd: store.spentSince(Number(url.searchParams.get("since")) || 0) }) },
      { method: "GET", path: "/api/plan", handle: () => ({ weekly: weekly() }) },
      { method: "GET", path: "/api/models", handle: () => ({ tiers: TIERS, efforts: EFFORTS, defaults: models().defaults }) },
    ],
  };
}

/**
 * The Settings screen: each setting's value in the environment, as an `npm start` flag, and saved here, with the
 * effective value and where it comes from. A save is checked first (a bad value is refused, nothing is written),
 * then applies at once, except settings declared `restart`: those show "Restart to apply" until the server restarts.
 * phases: their TIER_<PHASE> and AGENT_<PHASE> settings; agents: what AGENT_<PHASE> can be, the default first.
 */
export function envSettings(o: { config: Config; settings: DeclaredSettings; started: NodeJS.ProcessEnv; validate: (candidate: NodeJS.ProcessEnv) => void; phases: PhaseDef[]; agents: Agent[]; onChange: () => void }): Routes {
  const { config, started, validate, onChange } = o;
  /** The agents a phase can't run on, by name, and why: the page doesn't offer them. */
  const cannot = (p: PhaseDef) => Object.fromEntries(o.agents.flatMap((a) => { const why = refusal(a, p); return why ? [[a.name, `Not on ${a.label}: ${why}`]] : []; }));
  const all = [
    ...o.settings.list,
    ...o.phases.map((p) => ({ name: `TIER_${p.name.toUpperCase()}`, meaning: `Default tier:effort of the ${p.name} phase, e.g. strong:high` })),
    ...o.phases.map((p) => ({ name: agentSetting(p.name), cannot: cannot(p), meaning: `The agent that runs the ${p.name} phase: ${o.agents.map((a) => a.name).join(" or ")} (default ${o.agents[0].name})` })),
  ];
  const list = () => ({
    file: config.file,
    agents: o.agents.map((a) => ({ name: a.name, label: a.label })),
    settings: all.map((s) => {
      const r = config.resolve(s.name);
      return { ...s, ...r, restart: o.settings.restartOnly.has(s.name) && (r.effective ?? null) !== (started[s.name] ?? null) };
    }),
  });
  return {
    routes: [
      { method: "GET", path: "/api/settings", handle: list },
      {
        method: "POST",
        path: "/api/settings",
        handle: async ({ req }) => {
          const { name, value } = await readJson(req);
          if (!all.some((s) => s.name === name)) throw new HttpError(400, `There is no setting ${String(name)}`);
          if (value !== null && (typeof value !== "string" || value.length > 4000)) throw new HttpError(400, "value must be text (at most 4000 characters), or null for the flag's or environment's");
          const next = { ...readOverrides(config.file) };
          if (value === null) delete next[name as string];
          else next[name as string] = value.trim();
          try {
            validate(config.merged(next));
          } catch (e) {
            throw new HttpError(400, (e as Error).message);
          }
          saveOverride(config.file, name as string, value === null ? null : value.trim());
          config.refresh();
          onChange();
          return list();
        },
      },
    ],
  };
}

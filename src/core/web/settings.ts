import { HttpError, readJson, type Routes } from "../http.ts";
import { readOverrides, saveOverride, SETTINGS } from "../overrides.ts";
import type { Weekly } from "../runner.ts";
import { EFFORTS, TIERS, type ModelSettings } from "../models.ts";
import type { Store } from "../store.ts";
import { COLUMNS, type StatusInfo } from "../statuses.ts";

/** What the page needs to draw the board and the new-ticket form: statuses and their columns, tiers and efforts. */
export function settings(models: ModelSettings, statuses: Record<string, StatusInfo>, store: Store, weekly: () => Weekly | null): Routes {
  return {
    routes: [
      { method: "GET", path: "/api/statuses", handle: () => ({ columns: COLUMNS, statuses }) },
      { method: "GET", path: "/api/spend", handle: ({ url }) => ({ usd: store.spentSince(Number(url.searchParams.get("since")) || 0) }) },
      { method: "GET", path: "/api/plan", handle: () => ({ weekly: weekly() }) },
      { method: "GET", path: "/api/models", handle: () => ({ tiers: TIERS, efforts: EFFORTS, defaults: models.defaults }) },
    ],
  };
}

/**
 * The Settings screen: each setting's value in the environment (given), the one saved in the app, and the one the
 * server started with (running). Saving writes the file only: the server reads it when it starts.
 * phases: their TIER_<PHASE> settings.
 */
export function envSettings(given: NodeJS.ProcessEnv, running: NodeJS.ProcessEnv, file: string, phases: string[]): Routes {
  const all = [...SETTINGS, ...phases.map((p) => ({ name: `TIER_${p.toUpperCase()}`, meaning: `Default tier:effort of the ${p} phase, e.g. strong:high` }))];
  const list = () => {
    const saved = readOverrides(file);
    return { file, settings: all.map((s) => ({ ...s, env: given[s.name] ?? null, saved: saved[s.name] ?? null, running: running[s.name] ?? null })) };
  };
  return {
    routes: [
      { method: "GET", path: "/api/settings", handle: list },
      {
        method: "POST",
        path: "/api/settings",
        handle: async ({ req }) => {
          const { name, value } = await readJson(req);
          if (!all.some((s) => s.name === name)) throw new HttpError(400, `There is no setting ${String(name)}`);
          if (value !== null && (typeof value !== "string" || value.length > 4000)) throw new HttpError(400, "value must be text (at most 4000 characters), or null for the environment's");
          saveOverride(file, name as string, value === null ? null : value.trim());
          return list();
        },
      },
    ],
  };
}

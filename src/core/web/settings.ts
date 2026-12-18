import type { Routes } from "../http.ts";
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

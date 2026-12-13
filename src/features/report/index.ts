import { HttpError } from "../../core/http.ts";
import type { FeatureFactory } from "../../core/feature.ts";
import { when } from "../../core/markdown.ts";
import type { Ticket } from "../../core/store.ts";
// @ts-ignore: browser module, plain JS
import { aggregate, matchesFilter, renderReportMarkdown, rowOf, ticketReport } from "../../../public/js/features/debug/report.js";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Per-ticket report.md (time per status, where the time went, asks, runs and cost), and GET /api/report: the same
 * numbers across tickets. Both come from the model the Debug tab's functions are in, so they always agree.
 */
export const report = ({ now = Date.now }: { now?: () => number } = {}): FeatureFactory => (core) => {
  const reportOf = (t: Ticket, at: number) =>
    ticketReport({ ticket: t, items: core.store.listItems(t.id), timeline: core.store.listStatusLog(t.id), statuses: core.statuses, now: at });
  return {
    name: "report",
    artifacts: (t) => ({ "report.md": renderReportMarkdown(reportOf(t, now()), when) }),
    routes: [
      {
        method: "GET",
        path: "/api/report",
        handle: ({ url }) => {
          const repo = url.searchParams.get("repo") ?? "";
          const from = url.searchParams.get("from") ?? "";
          const to = url.searchParams.get("to") ?? "";
          if ((from && !DAY.test(from)) || (to && !DAY.test(to))) throw new HttpError(400, "from/to must be YYYY-MM-DD");
          const all = core.store.listTickets();
          const asOf = now();
          const reports = all.filter((t) => matchesFilter(t, { repo, from, to })).map((t) => reportOf(t, asOf));
          return { asOf, repos: [...new Set(all.map((t) => t.repo))].sort(), rows: reports.map(rowOf), summary: aggregate(reports) };
        },
      },
    ],
  };
};

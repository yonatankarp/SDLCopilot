import path from "node:path";
import type { FeatureFactory } from "../../core/feature.ts";
import { relativeInside } from "../../core/permissions.ts";
import type { Store, Ticket } from "../../core/store.ts";
import { ARTIFACTS_ROOT, artifactDir, recordArtifacts, type Section } from "./artifacts.ts";

/** True when an Edit or Write would change the audit trail: the server writes it, so the agent asks first. */
export function writesAudit(tool: string, input: Record<string, unknown>, worktree: string): boolean {
  if ((tool !== "Edit" && tool !== "Write") || typeof input.file_path !== "string") return false;
  const rel = relativeInside(input.file_path, worktree);
  // Lowercase because macOS file systems are case-insensitive.
  return rel !== null && (rel.toLowerCase() + path.sep).startsWith(ARTIFACTS_ROOT.toLowerCase() + path.sep);
}

/**
 * Step 03d: each ticket's audit trail, rendered from the database and committed to its branch at every milestone.
 * The files come from the features (Feature.artifacts) plus intent.md and approvals.md. `record` is for tests.
 */
// One commit at a time per ticket, in milestone order: git runs async, and two commits in one worktree collide on its
// index. The process's, not one lab's: the worktree is the process's too.
const queue = new Map<string, Promise<void>>();
/** Resolves once the ticket's audit commits so far are done: anything else that writes in its worktree waits for it. */
const idle = (ticketId: string): Promise<void> => queue.get(ticketId) ?? Promise.resolve();

export const artifacts = ({ record = recordArtifacts as (store: Store, ticketId: string, milestone: string, sections: Section[]) => unknown } = {}): FeatureFactory => (core) => {
  return {
    name: "artifacts",
    decide: ({ tool, input, ticket }) => (writesAudit(tool, input, ticket.worktree) ? { ask: "", how: "asked you" } : undefined),
    /** Where a ticket's trail is, for others to point at (ship's commit), and when its commits are done. */
    api: { dir: (t: Ticket) => artifactDir(t), idle } satisfies ArtifactsApi,
    prBody: (t) => ({ footer: `The spec, plan, checks and review are in \`${artifactDir(t)}/\` on this branch.` }),
    // An agent run starts after the trail is committed: the agent's own commits would collide with the lab's.
    session: async ({ ticket }) => void (await idle(ticket.id)),
    on: {
      milestone(ticketId, name) {
        const next = idle(ticketId)
          .then(() => record(core.store, ticketId, name, core.sections()))
          // The audit trail must never take a ticket down: a failure to record becomes a visible error card.
          .then(() => {}, (err) => void core.addItem(ticketId, { kind: "error", text: `Could not record the audit artifacts: ${err instanceof Error ? err.message : err}`, meta: {} }))
          .finally(() => queue.get(ticketId) === next && queue.delete(ticketId));
        queue.set(ticketId, next);
      },
    },
  };
};

export interface ArtifactsApi {
  /** The ticket's audit-trail folder in its worktree. */
  dir: (t: Ticket) => string;
  /** Resolves once the ticket's audit commits in flight have landed. */
  idle: (id: string) => Promise<void>;
}

declare module "../../core/feature.ts" {
  interface FeatureApis { artifacts: ArtifactsApi }
}

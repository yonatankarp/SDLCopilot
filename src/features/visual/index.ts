import fs from "node:fs";
import path from "node:path";
import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import type { FeatureFactory, Run, SessionAdds, StepContext } from "../../core/feature.ts";
import { HttpError } from "../../core/http.ts";
import type { Item, Ticket } from "../../core/store.ts";
import { parseVisual, renderVisual, touchesUi, VISUAL_INSTRUCTIONS, VISUAL_SCHEMA, type Surface, type VisualOutput } from "./config.ts";
import type { CaptureOutcome, RunCapture } from "./capture.ts";
import type { Shot } from "./driver.ts";
import { deleteImageBranch, publishImages, replaceSection, section } from "./publish.ts";
import { githubOrigin } from "../../core/git.ts";

export interface VisualSettings {
  runCapture: RunCapture;
  /** The OS the lab runs on (default: this one): Windows skips the whole check. */
  platform?: NodeJS.Platform;
  /** The commit the ticket started from: "before" is captured there. */
  baseOf: (ticket: Ticket) => string | Promise<string>;
  /** The files the ticket changed since its base (committed, uncommitted and new). */
  changedFiles: (ticket: Ticket) => string[] | Promise<string[]>;
  /** Where the images are kept: <dataDir>/visual/<ticket id>/<n>/. */
  dataDir: string;
  /** The worktree's files as one id (checks' treeOf): the same id, the same files. */
  treeOf?: (worktree: string) => string | undefined | Promise<string | undefined>;
}

/** One view in one scheme of one kind of UI. before/after are image files. */
export interface VisualShot {
  surface: string;
  view: string;
  scheme: string;
  status: "ok" | "new" | "removed" | "failed";
  before?: string;
  after?: string;
  note?: string;
}
/** What a "visual" item's meta holds. */
export interface VisualMeta {
  tree?: string;
  base: string;
  shots: VisualShot[];
  notes: string[];
  skipped?: boolean;
}

type Block = { type: "text"; text: string } | { type: "image"; data: string; mimeType: string };
const TOOL_CAPTURE = "mcp__visual__capture";
const TOOL_SHOTS = "mcp__visual__screenshots";
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "view";
const tailOf = (s: string, n = 1500) => s.trim().slice(-n);

/**
 * The visual check: the plan proposes how to see the UI (gates renders it through planOutput), you approve it with
 * the plan, and it is stored. After the checks pass, the UI before and after the change is captured for the reviewer
 * (and for the PR, step ship). The build agent can capture too (a tool), and the reviewer looks at the images (a tool).
 * A capture never fails a ticket: what couldn't be captured becomes a note.
 */
export const visual = ({ runCapture, platform = process.platform, baseOf, changedFiles, dataDir, treeOf = () => undefined }: VisualSettings): FeatureFactory => (core) => {
  const { store, addItem } = core;
  /** "Before" images by ticket, base commit and config: the base doesn't change between rounds. */
  const baseCache = new Map<string, CaptureOutcome[]>();

  const configOf = (ticketId: string): VisualOutput | undefined => {
    const row = store.db.prepare("SELECT config FROM visual_check WHERE ticket_id = ?").get(ticketId) as { config: string } | undefined;
    if (!row) return undefined;
    const c = JSON.parse(row.config) as VisualOutput;
    return c.skip ? undefined : c;
  };
  const latest = (ticketId: string): Item | undefined => store.listItems(ticketId).findLast((i) => i.kind === "visual" && Array.isArray(i.meta.shots) && (i.meta.shots as unknown[]).length > 0);

  function failureNote(surface: Surface, view: string, scheme: string, where: string, error: string, log: string): string {
    const end = log ? `\n\nEnd of the app's output:\n\n\`\`\`\n${tailOf(log)}\n\`\`\`` : "";
    return `Could not capture ${surface.kind} view "${view}" (${scheme}) ${where}: ${error}${end}`;
  }

  /** Combine the base's and the branch's captures of one surface into one row per view and scheme. */
  function combine(surface: Surface, base: CaptureOutcome, head: CaptureOutcome, files: (src: string | undefined, name: string) => string | undefined): { shots: VisualShot[]; notes: string[] } {
    const shots: VisualShot[] = [];
    const notes: string[] = [...new Set([...base.notes, ...head.notes])];
    const find = (o: CaptureOutcome, view: string, scheme: string): Shot | undefined =>
      o.shots.find((s) => s.view === view && s.scheme === scheme) ?? o.shots.find((s) => s.view === view && s.scheme === "shown");
    const schemes: string[] = surface.schemes.length ? surface.schemes : ["shown"];
    for (const [vi, v] of surface.views.entries()) {
      for (const want of schemes) {
        const b = find(base, v.name, want);
        const h = find(head, v.name, want);
        const scheme = h?.scheme ?? b?.scheme ?? want;
        const name = (side: string) => `${vi + 1}-${surface.kind}-${slug(v.name)}-${scheme}-${side}.png`;
        const bOk = !!b?.file && !b.error;
        const hOk = !!h?.file && !h.error;
        const headWhy = h?.error ?? head.error ?? "the view was not captured";
        const baseWhy = b?.error ?? base.error ?? "the view was not captured";
        const row: VisualShot = { surface: surface.kind, view: v.name, scheme, status: "ok" };
        if (hOk) row.after = files(h!.file, name("after"));
        if (bOk) row.before = files(b!.file, name("before"));
        if (hOk && bOk) row.status = "ok";
        else if (hOk) {
          row.status = "new";
          // The base's app not starting is a failure worth saying; a view that isn't there yet is not.
          if (base.error) notes.push(failureNote(surface, v.name, scheme, "on the base", baseWhy, base.log));
        } else if (bOk) {
          row.status = "removed";
          row.note = headWhy;
          notes.push(failureNote(surface, v.name, scheme, "on the branch (shown as removed)", headWhy, head.log));
        } else {
          row.status = "failed";
          row.note = headWhy;
          notes.push(failureNote(surface, v.name, scheme, "on the branch", headWhy, head.log));
        }
        shots.push(row);
      }
    }
    return { shots, notes };
  }

  async function capture(ctx: StepContext): Promise<void> {
    const { ticket, signal, next } = ctx;
    const config = configOf(ticket.id);
    if (!config) return next();
    let changed: string[];
    try {
      changed = await changedFiles(ticket);
    } catch {
      return next(); // can't tell what changed: no images rather than a wrong guess
    }
    if (!touchesUi(changed, config.uiPatterns)) return next(); // AC13: no item, no section
    const base = await baseOf(ticket);
    const n = store.listItems(ticket.id).filter((i) => i.kind === "visual").length + 1;
    const roundDir = path.join(dataDir, "visual", ticket.id, String(n));
    const meta: VisualMeta = { base, shots: [], notes: [] };

    if (platform === "win32") {
      meta.skipped = true;
      meta.notes.push("The visual check isn't supported on Windows, so it was skipped.");
    } else {
      fs.mkdirSync(roundDir, { recursive: true });
      const hash = JSON.stringify(config.surfaces);
      const cacheKey = `${ticket.id}:${base}:${hash}`;
      const cached = baseCache.get(cacheKey);
      const keep = (src: string | undefined, name: string): string | undefined => {
        if (!src || !fs.existsSync(src)) return undefined;
        const dest = path.join(roundDir, name);
        fs.copyFileSync(src, dest);
        return dest;
      };
      const bases: CaptureOutcome[] = [];
      for (const [i, surface] of config.surfaces.entries()) {
        const work = path.join(roundDir, "work", String(i));
        const cachedBase = cached?.[i];
        const baseOut = cachedBase && cachedBase.shots.every((s) => !s.file || fs.existsSync(s.file))
          ? cachedBase
          : await runCapture(ticket, { surface, base, outDir: path.join(work, "base") }, "base", signal);
        if (signal.aborted) break;
        const headOut = await runCapture(ticket, { surface, base, outDir: path.join(work, "head") }, "head", signal);
        if (signal.aborted) break;
        if (headOut.skipped) {
          meta.notes.push(`${surface.kind}: ${headOut.skipped}`);
          bases.push(baseOut);
          continue;
        }
        // Keep the base's files where the cache can find them for the next round.
        const stable = path.join(dataDir, "visual", ticket.id, "base", `${slug(base.slice(0, 12))}-${i}`);
        const baseKept = baseOut.skipped ? baseOut : keepBase(baseOut, stable);
        bases.push(baseKept);
        const r = combine(surface, baseKept, headOut, keep);
        meta.shots.push(...r.shots);
        meta.notes.push(...r.notes);
      }
      fs.rmSync(path.join(roundDir, "work"), { recursive: true, force: true });
      if (signal.aborted) return void core.setStatus(ticket.id, "cancelled");
      if (bases.length === config.surfaces.length) baseCache.set(cacheKey, bases);
      meta.tree = await treeOf(ticket.worktree);
    }
    meta.notes = [...new Set(meta.notes)];
    addItem(ticket.id, { kind: "visual", text: summaryText(meta), meta: meta as unknown as Record<string, unknown> });
    return next();
  }

  /** Move a base outcome's images to a folder that outlives the round (the cache points there). */
  function keepBase(o: CaptureOutcome, dir: string): CaptureOutcome {
    if (o.shots.every((s) => !s.file || s.file.startsWith(dir))) return o;
    fs.mkdirSync(dir, { recursive: true });
    return { ...o, shots: o.shots.map((s) => {
      if (!s.file || !fs.existsSync(s.file)) return s;
      const dest = path.join(dir, path.basename(s.file));
      fs.copyFileSync(s.file, dest);
      return { ...s, file: dest };
    }) };
  }

  function summaryText(m: VisualMeta): string {
    const lines = [m.skipped ? "Visual check skipped." : `Visual check: ${m.shots.length} view${m.shots.length === 1 ? "" : "s"} captured.`];
    for (const s of m.shots) lines.push(`- ${s.surface} · ${s.view} · ${s.scheme}: ${s.status === "ok" ? "before and after" : s.status === "new" ? "new view" : s.status === "removed" ? "removed" : "could not be captured"}`);
    for (const note of m.notes) lines.push("", note);
    return lines.join("\n");
  }

  const imageBlocks = (items: { label: string; file?: string }[]): Block[] =>
    items.flatMap(({ label, file }) => {
      if (!file) return [];
      try {
        return [{ type: "text" as const, text: label }, { type: "image" as const, data: fs.readFileSync(file).toString("base64"), mimeType: "image/png" }];
      } catch {
        return [{ type: "text" as const, text: `${label}: the image is gone` }];
      }
    });

  /** Build phase: capture the working tree now, look, iterate. Failures come back as text. */
  function buildTools(run: Run, config: VisualOutput): SessionAdds {
    const server = createSdkMcpServer({
      name: "visual",
      tools: [
        tool(
          "capture",
          "Capture the approved views of the working tree (the UI as it is now) and return the images. Optionally name the views to capture.",
          { views: z.array(z.string()).optional() },
          async ({ views }) => {
            if (platform === "win32") return { content: [{ type: "text" as const, text: "The visual check isn't supported on Windows." }] };
            const out: Block[] = [];
            const dir = path.join(dataDir, "visual", run.ticket.id, `build-${Date.now()}`);
            const base = await baseOf(run.ticket);
            for (const [i, surface] of config.surfaces.entries()) {
              const chosen = views?.length ? surface.views.filter((v) => views.includes(v.name)) : surface.views;
              if (!chosen.length) continue;
              const o = await runCapture(run.ticket, { surface, views: chosen, base, outDir: path.join(dir, String(i)) }, "head", run.signal);
              if (o.skipped) { out.push({ type: "text", text: `${surface.kind}: ${o.skipped}` }); continue; }
              out.push(...imageBlocks(o.shots.filter((s) => s.file && !s.error).map((s) => ({ label: `${surface.kind} · ${s.view} · ${s.scheme}`, file: s.file }))));
              for (const s of o.shots.filter((s) => s.error)) out.push({ type: "text", text: `${surface.kind} · ${s.view} · ${s.scheme}: could not be captured: ${s.error}` });
              if (o.error) out.push({ type: "text", text: `${surface.kind}: ${o.error}` });
              if (o.log && (o.error || o.shots.some((s) => s.error))) out.push({ type: "text", text: `End of the app's output:\n${tailOf(o.log)}` });
              for (const note of o.notes) out.push({ type: "text", text: note });
            }
            return { content: out.length ? out : [{ type: "text" as const, text: "No view matched." }] };
          },
        ),
      ],
    });
    return { mcpServers: { visual: server }, allowedTools: [TOOL_CAPTURE] };
  }

  /** Review phase: the images the checks' captures made, labelled. */
  function reviewTools(run: Run): SessionAdds {
    const server = createSdkMcpServer({
      name: "visual",
      tools: [
        tool("screenshots", "The before and after images of the approved views, captured after the checks passed, each labelled with its view, kind of UI and colour scheme.", {}, async () => {
          const item = latest(run.ticket.id);
          if (!item) return { content: [{ type: "text" as const, text: "No screenshots were captured." }] };
          const m = item.meta as unknown as VisualMeta;
          const blocks = m.shots.flatMap((s) => [
            ...(s.before ? imageBlocks([{ label: `${s.surface} · ${s.view} · ${s.scheme} · before`, file: s.before }]) : [{ type: "text" as const, text: `${s.surface} · ${s.view} · ${s.scheme} · before: ${s.status === "new" ? "new view" : "not captured"}` }]),
            ...(s.after ? imageBlocks([{ label: `${s.surface} · ${s.view} · ${s.scheme} · after`, file: s.after }]) : [{ type: "text" as const, text: `${s.surface} · ${s.view} · ${s.scheme} · after: ${s.status === "removed" ? "removed" : "not captured"}` }]),
          ]);
          return { content: blocks.length ? blocks : [{ type: "text" as const, text: "No screenshots were captured." }] };
        }),
      ],
    });
    return { mcpServers: { visual: server }, allowedTools: [TOOL_SHOTS] };
  }

  const dataUrl = (file?: string) => {
    if (!file) return null;
    try {
      return `data:image/png;base64,${fs.readFileSync(file).toString("base64")}`;
    } catch {
      return null;
    }
  };

  return {
    name: "visual",
    migrations: ["CREATE TABLE visual_check (ticket_id TEXT PRIMARY KEY, config TEXT NOT NULL)"],
    planOutput: { key: "visual", schema: VISUAL_SCHEMA as Record<string, unknown>, instructions: VISUAL_INSTRUCTIONS, render: (v) => renderVisual(parseVisual(v)) },
    on: {
      milestone: (ticketId, name) => {
        if (name !== "plan approved") return;
        // The approved plan's visual check, as approved: later edits to the repo never change it.
        const plan = store.listItems(ticketId).findLast((i) => i.kind === "plan");
        const config = parseVisual(plan?.meta.visual);
        store.db.prepare("INSERT INTO visual_check VALUES (?, ?) ON CONFLICT(ticket_id) DO UPDATE SET config = excluded.config").run(ticketId, JSON.stringify(config));
        if (config.skip) {
          const note = `Visual check skipped: ${config.skip}.`;
          addItem(ticketId, { kind: "visual", text: note, meta: { base: "", shots: [], notes: [note], skipped: true } });
        }
      },
    },
    afterBuild: capture,
    session: (run) => {
      const config = configOf(run.ticket.id);
      if (!config) return undefined;
      if (run.phase.name === "build") return buildTools(run, config);
      if (run.phase.name === "review") return reviewTools(run);
      return undefined;
    },
    routes: [
      {
        method: "GET",
        path: /^\/api\/tickets\/([\w-]+)\/visual$/,
        handle: ({ params: [id] }) => {
          if (!store.getTicket(id)) throw new HttpError(404, "No such ticket");
          const item = latest(id);
          if (!item) return { shots: [], notes: store.listItems(id).filter((i) => i.kind === "visual").flatMap((i) => (i.meta.notes as string[] | undefined) ?? []) };
          const m = item.meta as unknown as VisualMeta;
          return { notes: m.notes, shots: m.shots.map((s) => ({ surface: s.surface, view: s.view, scheme: s.scheme, status: s.status, note: s.note ?? null, before: dataUrl(s.before), after: dataUrl(s.after) })) };
        },
      },
    ],
    api: {
      /**
       * The PR's "Screenshots" section ("" when the change touches no UI file, or nothing was captured). Images of an
       * older tree (a merge of the base branch was pushed since) are captured again first. Throws when pushing fails.
       */
      async publish(t: Ticket): Promise<string> {
        const config = configOf(t.id);
        const origin = githubOrigin(t.repo);
        if (!config || !origin || platform === "win32") return "";
        let changed: string[];
        try {
          changed = await changedFiles(t);
        } catch {
          return "";
        }
        if (!touchesUi(changed, config.uiPatterns)) return "";
        // The latest round, even one with no images (every surface skipped): its notes are what the PR shows.
        const lastRound = (): Item | undefined => store.listItems(t.id).findLast((i) => i.kind === "visual" && Array.isArray(i.meta.shots));
        let item = lastRound();
        if (item && (await treeOf(t.worktree)) !== (item.meta as unknown as VisualMeta).tree) {
          await capture({ ticket: t, signal: new AbortController().signal, next: () => {} } as unknown as StepContext);
          item = lastRound();
        }
        if (!item) return "";
        const m = item.meta as unknown as VisualMeta;
        if (!m.shots.some((s) => s.before || s.after)) return section(m, origin.owner, origin.name, "");
        return section(m, origin.owner, origin.name, await publishImages(t, m));
      },
      /** The PR body with its Screenshots section replaced (removed with ""). */
      replaceSection(body: string, sec: string): string {
        return replaceSection(body, sec);
      },
      /** The ticket's image branch goes (merged, closed or cleaned up). */
      cleanup(t: Ticket): void {
        deleteImageBranch(t);
      },
      /** What the reviewer is told: the views captured, the notes, and how to look at the images ("" for none). */
      forReview(ticketId: string): string {
        const item = store.listItems(ticketId).findLast((i) => i.kind === "visual" && !i.meta.skipped);
        if (!item) return "";
        const m = item.meta as unknown as VisualMeta;
        const lines = ["Screenshots of the UI before and after the change (captured after the checks passed):"];
        for (const s of m.shots) lines.push(`- ${s.surface} · ${s.view} · ${s.scheme}: ${s.status === "ok" ? "before and after" : s.status === "new" ? "new view (no before)" : s.status === "removed" ? "removed (before only)" : "could not be captured"}`);
        for (const note of m.notes) lines.push("", note);
        if (m.shots.some((s) => s.before || s.after)) lines.push("", `Call the \`${TOOL_SHOTS}\` tool to see the images.`);
        return lines.join("\n");
      },
    } satisfies VisualApi,
  };
};

export interface VisualApi {
  publish: (t: Ticket) => Promise<string>;
  replaceSection: (body: string, sec: string) => string;
  cleanup: (t: Ticket) => void;
  forReview: (ticketId: string) => string;
}

declare module "../../core/feature.ts" {
  interface FeatureApis { visual: VisualApi }
}

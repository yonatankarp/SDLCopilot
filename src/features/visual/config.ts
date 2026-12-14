import path from "node:path";

/**
 * The visual check the planner proposes with the plan and the human approves with it:
 * how to start the UI, which files are UI, which schemes and views to capture.
 * It is read from the repo as it is (no lab file); once approved it is stored and never re-read.
 */

export const UI_KINDS = ["web", "desktop", "android", "ios", "terminal"] as const;
export type UiKind = (typeof UI_KINDS)[number];
export type Scheme = "light" | "dark";
export const STEP_ACTIONS = ["click", "type", "key", "wait", "openUrl"] as const;

/** One step to reach the state to capture: a click on a target, typed text, a key press, a wait, an address to open. */
export interface Step {
  action: (typeof STEP_ACTIONS)[number];
  target: string;
  text: string;
}
export interface View {
  name: string;
  /** Web: an address in the app. Desktop/mobile: a window, launch arguments or route. Terminal: launch arguments. */
  target: string;
  steps: Step[];
}
export interface Surface {
  kind: UiKind;
  /** The command that builds and starts the UI (for Android and iOS: the one that installs and launches the app). */
  start: string;
  /** How the lab knows it is ready: an address (web), a window title (desktop), the app id (mobile), text on screen (terminal). */
  ready: string;
  /** Mobile: the emulator (AVD) or simulator name. */
  device: string;
  /** Terminal: "COLSxROWS". Others: an optional "WIDTHxHEIGHT" (web viewport, desktop window). */
  size: string;
  schemes: Scheme[];
  /** Desktop: environment assignments ("KEY=VALUE") that make the app show that scheme. Empty: the app is captured as it shows. */
  schemeEnv: { light: string[]; dark: string[] };
  views: View[];
}
export interface VisualOutput {
  /** Why there is no visual check ("" when there is one). */
  skip: string;
  uiPatterns: string[];
  surfaces: Surface[];
}

const str = (description: string) => ({ type: "string", description });
const strings = (description: string) => ({ type: "array", items: { type: "string" }, description });

export const VISUAL_SCHEMA = {
  type: "object",
  description: "The visual check, or why there is none",
  properties: {
    skip: str('Empty when proposing a visual check; otherwise why there is none (no way to start the UI, the ticket changes no UI, no views)'),
    uiPatterns: strings("Glob patterns of the UI files, relative to the repo root, e.g. src/ui/**"),
    surfaces: {
      type: "array",
      items: {
        type: "object",
        properties: {
          kind: { type: "string", enum: [...UI_KINDS] },
          start: str("Command that builds and starts the UI"),
          ready: str("Address that answers (web), window title (desktop), app id (android, ios), text on the first full render (terminal)"),
          device: str("Android emulator (AVD) or iOS simulator name; empty for other kinds"),
          size: str('"COLSxROWS" for terminal; optional "WIDTHxHEIGHT" for others; empty for the default'),
          schemes: { type: "array", items: { type: "string", enum: ["light", "dark"] } },
          schemeEnv: {
            type: "object",
            description: "Desktop only: KEY=VALUE environment that makes the app show each scheme; empty lists when it can't be set per app",
            properties: { light: strings("KEY=VALUE entries"), dark: strings("KEY=VALUE entries") },
            required: ["light", "dark"],
            additionalProperties: false,
          },
          views: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: str("Name of the view"),
                target: str("Web: address in the app. Desktop/mobile: window, launch arguments or route. Terminal: launch arguments"),
                steps: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      action: { type: "string", enum: [...STEP_ACTIONS] },
                      target: str("What to click, or the address for openUrl; empty otherwise"),
                      text: str("Text to type, or the key to press; empty otherwise"),
                    },
                    required: ["action", "target", "text"],
                    additionalProperties: false,
                  },
                },
              },
              required: ["name", "target", "steps"],
              additionalProperties: false,
            },
          },
        },
        required: ["kind", "start", "ready", "device", "size", "schemes", "schemeEnv", "views"],
        additionalProperties: false,
      },
    },
  },
  required: ["skip", "uiPatterns", "surfaces"],
  additionalProperties: false,
};

export const VISUAL_INSTRUCTIONS = `Also propose a visual check (\`visual\`): a way to see the UI this ticket changes, before and after. Work out how the repo runs its UI from what it already has (build files, package scripts, launch, e2e or run configs, README, CLAUDE.md); the repo needs no lab-specific file.
- Kinds: web (served to a browser), desktop (Electron, Tauri, Qt, GTK, Swing/JavaFX, AppKit/SwiftUI), android (emulator), ios (simulator), terminal (full-screen terminal UI). A repo can have several; add a surface for each kind the ticket changes.
- Per surface: \`start\` (build and start command), \`ready\` (how to know it is up), \`device\` (mobile), \`size\`, \`schemes\` (light, dark or both, where the app supports them), \`schemeEnv\` (desktop: environment that sets the scheme for that app only; empty lists if it can't), and the \`views\` to capture for this ticket, each with a name, where it is and optional steps.
- \`uiPatterns\`: globs of the UI files. The check only runs when a ticket changes one of them.
- Set \`skip\` to the reason, with empty \`uiPatterns\` and \`surfaces\`, when you find no way to start the UI, when the ticket doesn't change UI, or when you name no views. Otherwise \`skip\` is "".
The commands and views are approved with the plan and used as written, so make them exact.`;

/** The "## Visual check" section of the plan text: what the human approves. */
export function renderVisual(v: VisualOutput): string {
  if (v.skip) return `## Visual check\n\nSkipped: ${v.skip}`;
  const lines = ["## Visual check", "", `UI files: ${v.uiPatterns.map((p) => `\`${p}\``).join(", ")}`];
  for (const s of v.surfaces) {
    lines.push("", `### ${s.kind}`, `- Start: \`${s.start}\``, `- Ready: ${s.ready || "(none)"}`);
    if (s.device) lines.push(`- Device: ${s.device}`);
    if (s.size) lines.push(`- Size: ${s.size}`);
    lines.push(`- Schemes: ${s.schemes.join(", ") || "as shown"}`);
    const env = (["light", "dark"] as const).filter((k) => s.schemeEnv[k].length).map((k) => `${k}: ${s.schemeEnv[k].join(" ")}`);
    if (env.length) lines.push(`- Scheme environment: ${env.join("; ")}`);
    lines.push("- Views:");
    for (const view of s.views) {
      const steps = view.steps.map((st) => [st.action, st.target, st.text].filter(Boolean).join(" ")).join(" → ");
      lines.push(`  - ${view.name}: ${view.target || "(start screen)"}${steps ? ` (steps: ${steps})` : ""}`);
    }
  }
  return lines.join("\n");
}

const skip = (reason: string): VisualOutput => ({ skip: reason, uiPatterns: [], surfaces: [] });
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const isStrs = (x: unknown): x is string[] => Array.isArray(x) && x.every((e) => typeof e === "string");

/** Validate the planner's output. Anything invalid, or without a way to capture, is a skip with the reason. */
export function parseVisual(raw: unknown): VisualOutput {
  if (!isObj(raw)) return skip("the plan has no visual check");
  if (typeof raw.skip === "string" && raw.skip.trim()) return skip(raw.skip.trim());
  if (!isStrs(raw.uiPatterns) || !Array.isArray(raw.surfaces)) return skip("the visual check is malformed");
  const surfaces: Surface[] = [];
  for (const [i, s] of raw.surfaces.entries()) {
    const bad = (why: string) => skip(`the visual check is malformed (surface ${i + 1}: ${why})`);
    if (!isObj(s)) return bad("not an object");
    if (!UI_KINDS.includes(s.kind as UiKind)) return bad("unknown kind");
    for (const k of ["start", "ready", "device", "size"]) if (typeof s[k] !== "string") return bad(`${k} is not text`);
    if (!(s.start as string).trim()) return bad("no start command");
    if (!Array.isArray(s.schemes) || !s.schemes.every((x) => x === "light" || x === "dark")) return bad("bad schemes");
    const env = isObj(s.schemeEnv) ? s.schemeEnv : {};
    if (!isStrs(env.light ?? []) || !isStrs(env.dark ?? [])) return bad("bad schemeEnv");
    if (!Array.isArray(s.views)) return bad("no views");
    const views: View[] = [];
    for (const v of s.views) {
      if (!isObj(v) || typeof v.name !== "string" || !v.name.trim() || typeof v.target !== "string" || !Array.isArray(v.steps)) return bad("bad view");
      const steps: Step[] = [];
      for (const st of v.steps) {
        if (!isObj(st) || !STEP_ACTIONS.includes(st.action as Step["action"])) return bad(`bad step in view ${v.name}`);
        steps.push({ action: st.action as Step["action"], target: typeof st.target === "string" ? st.target : "", text: typeof st.text === "string" ? st.text : "" });
      }
      views.push({ name: v.name.trim(), target: v.target, steps });
    }
    if (!views.length) continue; // a surface without views captures nothing
    surfaces.push({
      kind: s.kind as UiKind, start: s.start as string, ready: s.ready as string, device: s.device as string, size: s.size as string,
      schemes: [...new Set(s.schemes as Scheme[])], schemeEnv: { light: (env.light as string[] | undefined) ?? [], dark: (env.dark as string[] | undefined) ?? [] }, views,
    });
  }
  if (!surfaces.length) return skip("the plan names no views");
  if (!raw.uiPatterns.length) return skip("the plan names no UI file patterns");
  return { skip: "", uiPatterns: raw.uiPatterns, surfaces };
}

/** Whether the change touches at least one UI file (the visual check only runs then). */
export function touchesUi(files: string[], patterns: string[]): boolean {
  return files.some((f) => patterns.some((p) => path.matchesGlob(f.replace(/^\.\//, ""), p.replace(/^\.\//, ""))));
}

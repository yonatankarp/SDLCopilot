import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

// npm run demo: records the README's demo video (docs/images/demo.mp4) and its poster (docs/images/demo.png).
export type Segment = { from: number; to: number; speed: number };

/** Idle stretches (ms) sped up so that the whole fits maxSec; everything else plays at normal speed. */
export function segments(idle: [number, number][], total: number, maxSec = 110): Segment[] | string {
  const merged: [number, number][] = [];
  for (const [a, b] of [...idle].sort((x, y) => x[0] - y[0])) {
    const last = merged[merged.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else merged.push([a, b]);
  }
  const parts: { from: number; to: number; idle: boolean }[] = [];
  let at = 0;
  for (const [a, b] of merged) {
    const from = Math.max(a, at);
    const to = Math.min(b, total);
    if (to <= from) continue;
    if (from > at) parts.push({ from: at, to: from, idle: false });
    parts.push({ from, to, idle: true });
    at = to;
  }
  if (total > at) parts.push({ from: at, to: total, idle: false });
  const sec = (p: { from: number; to: number }) => (p.to - p.from) / 1000;
  const N = parts.filter((p) => !p.idle).reduce((s, p) => s + sec(p), 0);
  const I = parts.filter((p) => p.idle).reduce((s, p) => s + sec(p), 0);
  if (N > maxSec) return `The demo's normal-speed parts run ${Math.round(N)}s, over ${maxSec}s: shorten the pauses or typing.`;
  const speed = Math.max(4, I / (maxSec - N));
  return parts
    .filter((p) => !p.idle || sec(p) >= 0.3)
    .map((p) => ({ from: p.from / 1000, to: p.to / 1000, speed: p.idle ? speed : 1 }));
}

/** The ffmpeg filter_complex that plays each segment at its speed, one after the other. */
export function filter(segs: Segment[]): string {
  const cuts = segs.map((s, i) => `[0:v]trim=start=${s.from}:end=${s.to},setpts=(PTS-STARTPTS)/${s.speed}[v${i}]`);
  return `${cuts.join(";")};${segs.map((_, i) => `[v${i}]`).join("")}concat=n=${segs.length}:v=1:a=0,fps=15[out]`;
}

function fail(msg: string): never {
  console.error(msg);
  process.exit(1);
}

function main() {
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
    execFileSync("ffprobe", ["-version"], { stdio: "ignore" });
  } catch {
    fail("npm run demo needs ffmpeg (with ffprobe) on your PATH: brew install ffmpeg, or sudo apt install ffmpeg.");
  }
  const outDir = path.join(os.tmpdir(), "sdlcopilot-demo-out");
  fs.rmSync(outDir, { recursive: true, force: true });

  const rec = spawnSync("npx", ["playwright", "test", "-c", "playwright.demo.config.ts"], { stdio: "inherit", shell: process.platform === "win32" });
  if (rec.status !== 0) fail("The recording failed: a step of the demo didn't show, or something private was on screen (see above). docs/images is unchanged.");

  const { idle, total } = JSON.parse(fs.readFileSync(path.join(outDir, "marks.json"), "utf8")) as { idle: [number, number][]; total: number };
  const segs = segments(idle, total);
  if (typeof segs === "string") fail(`${segs} docs/images is unchanged.`);

  const mp4 = path.join(outDir, "demo.mp4");
  const png = path.join(outDir, "demo.png");
  const ff = (args: string[]) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...args], { stdio: "inherit" });
  ff(["-i", path.join(outDir, "raw.webm"), "-filter_complex", filter(segs), "-map", "[out]", "-an", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "30", "-preset", "slow", "-movflags", "+faststart", mp4]);
  ff(["-sseof", "-1", "-i", mp4, "-frames:v", "1", png]);

  const seconds = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp4], { encoding: "utf8" }).trim());
  const bytes = fs.statSync(mp4).size;
  if (!(seconds <= 120) || bytes >= 10 * 1024 * 1024) {
    fail(`The demo is ${seconds.toFixed(1)}s / ${(bytes / 1024 / 1024).toFixed(1)} MB: it must be ≤ 2:00 and under 10 MB. docs/images is unchanged.`);
  }

  const images = path.join(process.cwd(), "docs/images");
  fs.mkdirSync(images, { recursive: true });
  fs.copyFileSync(mp4, path.join(images, "demo.mp4"));
  fs.copyFileSync(png, path.join(images, "demo.png"));
  console.log(`Demo retaken: ${seconds.toFixed(1)}s, ${(bytes / 1024 / 1024).toFixed(1)} MB (docs/images/demo.mp4, demo.png).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();

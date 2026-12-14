/**
 * A minimal terminal screen: feed it the bytes a full-screen program writes, get HTML of what a terminal would show.
 * Handles printable text, CR/LF/BS/TAB, cursor moves, erasing, SGR colours (16, 256, true colour), bold, inverse and
 * the alternate screen. Every other sequence is ignored.
 */

export type ThemeName = "light" | "dark";
interface Theme { bg: string; fg: string; palette: string[] }

export const THEMES: Record<ThemeName, Theme> = {
  dark: {
    bg: "#1e1e1e", fg: "#d4d4d4",
    palette: ["#000000", "#cd3131", "#0dbc79", "#e5e510", "#2472c8", "#bc3fbc", "#11a8cd", "#e5e5e5",
      "#666666", "#f14c4c", "#23d18b", "#f5f543", "#3b8eea", "#d670d6", "#29b8db", "#ffffff"],
  },
  light: {
    bg: "#ffffff", fg: "#333333",
    palette: ["#000000", "#cd3131", "#00bc00", "#949800", "#0451a5", "#bc05bc", "#0598bc", "#555555",
      "#666666", "#cd3131", "#14ce14", "#b5ba00", "#0451a5", "#bc05bc", "#0598bc", "#a5a5a5"],
  },
};

/** A colour: null (default), "p<n>" (palette index 0-255) or "#rrggbb". */
type Color = string | null;
interface Cell { ch: string; fg: Color; bg: Color; bold: boolean; inverse: boolean }

const blank = (): Cell => ({ ch: " ", fg: null, bg: null, bold: false, inverse: false });

function paletteColor(n: number, t: Theme): string {
  if (n < 16) return t.palette[n];
  if (n < 232) {
    const i = n - 16, lv = (v: number) => (v === 0 ? 0 : 55 + v * 40);
    return `rgb(${lv(Math.floor(i / 36))},${lv(Math.floor(i / 6) % 6)},${lv(i % 6)})`;
  }
  const g = 8 + (n - 232) * 10;
  return `rgb(${g},${g},${g})`;
}
const resolve = (c: Color, t: Theme): string | null => (c === null ? null : c.startsWith("p") ? paletteColor(Number(c.slice(1)), t) : c);

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export class Screen {
  readonly cols: number;
  readonly rows: number;
  private main: Cell[][];
  private alt: Cell[][];
  private grid: Cell[][];
  private x = 0;
  private y = 0;
  private saved = { x: 0, y: 0 };
  private fg: Color = null;
  private bg: Color = null;
  private bold = false;
  private inverse = false;
  private state: "ground" | "esc" | "csi" | "osc" | "oscEsc" | "skip1" = "ground";
  private buf = "";
  private decoder = new TextDecoder();

  constructor(cols: number, rows: number) {
    this.cols = Math.max(1, cols);
    this.rows = Math.max(1, rows);
    this.main = this.fresh();
    this.alt = this.fresh();
    this.grid = this.main;
  }

  private fresh(): Cell[][] {
    return Array.from({ length: this.rows }, () => Array.from({ length: this.cols }, blank));
  }
  private blankCell(): Cell {
    return { ...blank(), bg: this.bg }; // erased cells take the current background
  }

  write(data: Uint8Array | string): void {
    const s = typeof data === "string" ? data : this.decoder.decode(data, { stream: true });
    for (const ch of s) this.feed(ch);
  }

  private feed(ch: string): void {
    const code = ch.codePointAt(0)!;
    switch (this.state) {
      case "esc":
        if (ch === "[") { this.state = "csi"; this.buf = ""; }
        else if (ch === "]") this.state = "osc";
        else if (ch === "(" || ch === ")" || ch === "#") this.state = "skip1";
        else if (ch === "7") { this.saved = { x: this.x, y: this.y }; this.state = "ground"; }
        else if (ch === "8") { this.x = this.saved.x; this.y = this.saved.y; this.state = "ground"; }
        else if (ch === "M") { this.y = Math.max(0, this.y - 1); this.state = "ground"; }
        else this.state = "ground";
        return;
      case "skip1": this.state = "ground"; return;
      case "osc":
        if (code === 7) this.state = "ground";
        else if (code === 0x1b) this.state = "oscEsc";
        return;
      case "oscEsc": this.state = "ground"; return;
      case "csi":
        if (code >= 0x40 && code <= 0x7e) { this.csi(ch, this.buf); this.state = "ground"; }
        else this.buf += ch;
        return;
    }
    if (code === 0x1b) { this.state = "esc"; return; }
    if (ch === "\r") { this.x = 0; return; }
    if (ch === "\n" || code === 0x0b || code === 0x0c) { this.lineFeed(); return; }
    if (ch === "\b") { this.x = Math.max(0, this.x - 1); return; }
    if (ch === "\t") { this.x = Math.min(this.cols - 1, (Math.floor(this.x / 8) + 1) * 8); return; }
    if (code < 0x20 || code === 0x7f) return;
    if (this.x >= this.cols) { this.x = 0; this.lineFeed(); }
    this.grid[this.y][this.x++] = { ch, fg: this.fg, bg: this.bg, bold: this.bold, inverse: this.inverse };
  }

  private lineFeed(): void {
    if (this.y < this.rows - 1) { this.y++; return; }
    this.grid.shift();
    this.grid.push(Array.from({ length: this.cols }, () => this.blankCell()));
  }

  private csi(final: string, raw: string): void {
    const priv = raw.startsWith("?");
    const nums = raw.replace(/^[?<>=]/, "").split(";").map((p) => (p === "" ? NaN : Number(p.split(":")[0])));
    const n = (i: number, d: number) => (Number.isFinite(nums[i]) && nums[i] > 0 ? nums[i] : d);
    const clampX = (v: number) => Math.min(this.cols - 1, Math.max(0, v));
    const clampY = (v: number) => Math.min(this.rows - 1, Math.max(0, v));
    switch (final) {
      case "A": this.y = clampY(this.y - n(0, 1)); break;
      case "B": this.y = clampY(this.y + n(0, 1)); break;
      case "C": this.x = clampX(this.x + n(0, 1)); break;
      case "D": this.x = clampX(this.x - n(0, 1)); break;
      case "G": this.x = clampX(n(0, 1) - 1); break;
      case "d": this.y = clampY(n(0, 1) - 1); break;
      case "H": case "f": this.y = clampY(n(0, 1) - 1); this.x = clampX(n(1, 1) - 1); break;
      case "J": this.eraseDisplay(Number.isFinite(nums[0]) ? nums[0] : 0); break;
      case "K": this.eraseLine(Number.isFinite(nums[0]) ? nums[0] : 0); break;
      case "m": if (!priv) this.sgr(nums); break;
      case "h": case "l":
        if (priv && nums.some((v) => v === 1049 || v === 1047 || v === 47)) this.setAlt(final === "h");
        break;
      default: break; // everything else is ignored
    }
  }

  private setAlt(on: boolean): void {
    if (on) { this.alt = this.fresh(); this.grid = this.alt; this.x = 0; this.y = 0; }
    else this.grid = this.main;
  }

  private eraseLine(mode: number): void {
    const [from, to] = mode === 0 ? [this.x, this.cols] : mode === 1 ? [0, this.x + 1] : [0, this.cols];
    for (let i = from; i < Math.min(to, this.cols); i++) this.grid[this.y][i] = this.blankCell();
  }
  private eraseDisplay(mode: number): void {
    if (mode === 0) { this.eraseLine(0); for (let r = this.y + 1; r < this.rows; r++) this.grid[r] = this.rowOfBlanks(); }
    else if (mode === 1) { this.eraseLine(1); for (let r = 0; r < this.y; r++) this.grid[r] = this.rowOfBlanks(); }
    else for (let r = 0; r < this.rows; r++) this.grid[r] = this.rowOfBlanks();
  }
  private rowOfBlanks(): Cell[] {
    return Array.from({ length: this.cols }, () => this.blankCell());
  }

  private sgr(nums: number[]): void {
    const p = nums.length ? nums.map((v) => (Number.isNaN(v) ? 0 : v)) : [0];
    for (let i = 0; i < p.length; i++) {
      const v = p[i];
      if (v === 0) { this.fg = null; this.bg = null; this.bold = false; this.inverse = false; }
      else if (v === 1) this.bold = true;
      else if (v === 22) this.bold = false;
      else if (v === 7) this.inverse = true;
      else if (v === 27) this.inverse = false;
      else if (v >= 30 && v <= 37) this.fg = `p${v - 30}`;
      else if (v >= 90 && v <= 97) this.fg = `p${v - 90 + 8}`;
      else if (v >= 40 && v <= 47) this.bg = `p${v - 40}`;
      else if (v >= 100 && v <= 107) this.bg = `p${v - 100 + 8}`;
      else if (v === 39) this.fg = null;
      else if (v === 49) this.bg = null;
      else if (v === 38 || v === 48) {
        let c: Color = null;
        if (p[i + 1] === 5) { c = `p${Math.min(255, p[i + 2] ?? 0)}`; i += 2; }
        else if (p[i + 1] === 2) {
          const h = (k: number) => Math.min(255, p[i + k] ?? 0).toString(16).padStart(2, "0");
          c = `#${h(2)}${h(3)}${h(4)}`; i += 4;
        } else continue;
        if (v === 38) this.fg = c; else this.bg = c;
      }
    }
  }

  /** The visible screen as plain text, one line per row (trailing spaces trimmed). */
  toText(): string {
    return this.grid.map((r) => r.map((c) => c.ch).join("").replace(/\s+$/, "")).join("\n");
  }

  /** A self-contained HTML page of the screen in the theme: what the terminal would show. */
  toHtml(theme: ThemeName): string {
    const t = THEMES[theme];
    const style = (c: Cell): string => {
      let fg = resolve(c.fg, t), bg = resolve(c.bg, t);
      if (c.inverse) [fg, bg] = [bg ?? t.bg, fg ?? t.fg];
      const css: string[] = [];
      if (fg) css.push(`color:${fg}`);
      if (bg) css.push(`background:${bg}`);
      if (c.bold) css.push("font-weight:bold");
      return css.join(";");
    };
    const lines = this.grid.map((row) => {
      let out = "", cur = "", text = "";
      const flush = () => { if (text) out += cur ? `<span style="${cur}">${esc(text)}</span>` : esc(text); text = ""; };
      for (const c of row) {
        const s = style(c);
        if (s !== cur) { flush(); cur = s; }
        text += c.ch;
      }
      flush();
      return out;
    });
    return `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:${t.bg}}pre{margin:0;padding:0;display:inline-block;color:${t.fg};background:${t.bg};font:14px/1.2 Menlo,Consolas,"DejaVu Sans Mono",monospace}</style></head><body><pre id="screen" data-cols="${this.cols}" data-rows="${this.rows}">${lines.join("\n")}</pre></body></html>`;
  }
}

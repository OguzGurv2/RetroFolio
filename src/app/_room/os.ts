/**
 * The operating system: a desktop in hard pixels and a handful of colours on a 648 x 459 tube, drawn on a 2D canvas that becomes the CRT texture.
 * The shader adds the tube: scanlines, glow and slightly bad reception.
 */
import { LINKS, OWNER } from "@/_config/owner";
import { TAPES, portfolio } from "@/_config/portfolio";
import { UI, type Locale } from "@/_i18n/ui";
import { clamp, ramp, type Moment } from "./story";
import type { Acts, WinId } from "./acts";
import { canvas, wrap } from "./art";

export let OSW = 648, OSH = 459;
/** Phones: fewer and therefore larger pixels on the same tube, so the text can be read. */
let small = false;
export function phoneScreen() { small = true; OSW = 432; OSH = 306; IN = 18; FULL = { x: 16, y: 10, w: OSW - 32, h: OSH - BAR - 10 - 6 }; }
const LOW = "#0d2e1e", OFF = "#03100a";
/** ON fills and frames, TXT is for reading, AMB marks details and whatever is under the pointer, CY is a link. */
const G1 = "#00ff85", TXT = "#c9ffe4", DIM = "#0aa862", AMB = "#ffc45c", CY = "#7fe9ff", RED = "#ff7a66", ON = G1, MID = AMB;
/** Reading size on the tube. */
const F = 28;
/** From one line to the next. Text too long for the large letters is set in 20. */
const step = (f: number) => f === 20 ? 21 : f;
const BAR = 24; let IN = 28; // task bar height; the tube corners are round, so nothing sits closer to the sides than this
let FULL = { x: 24, y: 14, w: OSW - 48, h: OSH - BAR - 14 - 8 };
const IDS: WinId[] = ["about", "projects", "skills", "contact"];

export type Mode = "boot" | "story" | "call" | "use";
export interface Action { used: boolean; url?: string; nav?: WinId; tape?: number; shelf?: boolean; exit?: boolean }
interface Hit { x: number; y: number; w: number; h: number; act: string; cur?: string }
interface Line { s: string; x: number; y: number; f: number; c: string; url?: string; box?: boolean }
interface Win { id: WinId; x: number; y: number; w: number; h: number; on: boolean; k: number; scroll: number }

/** VT323 is monospaced: every cell is 0.4 em wide. */
const tw = (s: string, f: number) => s.length * f * 0.4;
const cut = (s: string, n: number) => s.length > n ? `${s.slice(0, Math.max(1, n - 1))}.` : s;
const COVERS = ["computer", "pipeline", "house", "timer"];

export class OS {
  readonly canvas: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private ink = canvas(720, 220, true);
  private art = canvas(192, 234, true);
  private glyphs = new Map<string, HTMLCanvasElement>();
  private pages = new Map<string, { lines: Line[]; h: number }>();
  private hits: Hit[] = [];
  private hover = "";
  private wins: Win[] = [];
  private drag: { id: WinId; dx: number; dy: number } | null = null;
  private menu = false;
  private last = "";
  private time = 0;
  private mode: Mode = "boot";
  private focus: WinId | null = null;
  /** Windows the visitor closed while the story has them on screen. */
  private shut = new Set<WinId>();
  private tapeIn = -1;
  private tapeNext = -1;
  private since = 0;

  constructor(private font: string, public locale: Locale) {
    [this.canvas] = canvas(OSW, OSH); this.g = this.canvas.getContext("2d")!; this.free();
  }
  setLocale(l: Locale) { this.locale = l; this.pages.clear(); this.last = ""; }
  /** Window positions for free use. */
  private free() {
    const at: Record<WinId, [number, number, number, number]> = small ? { skills: [40, 34, 376, 236], contact: [70, 82, 340, 190], about: [16, 10, 388, 256], projects: [22, 20, 396, 252] } : { skills: [150, 64, 440, 300], contact: [286, 214, 316, 186], about: [34, 22, 430, 318], projects: [96, 66, 500, 338] };
    this.wins = (["skills", "contact", "about", "projects"] as WinId[]).map((id) => { const [x, y, w, h] = at[id]; return { id, x, y, w, h, on: id === "about" || id === "projects", k: 0, scroll: 0 }; });
  }
  private get T() { return UI[this.locale].tube; }
  private title(id: WinId) { return UI[this.locale].win[id]; }
  /** Covers that are image files, by path. */
  readonly images = new Map<string, ImageBitmap>();
  private win(id: WinId) { return this.wins.find((w) => w.id === id)!; }
  private front(id: WinId) { this.wins = [...this.wins.filter((w) => w.id !== id), this.win(id)]; }
  show(id: WinId) { this.front(id); this.win(id).on = true; }

  // ------------------------------------------------------------------ ink
  /** Hard-edged text. The browser only offers soft edges, so each string is drawn once and cut to hard pixels. */
  private text(s: string, x: number, y: number, f = 20, c = TXT, chars = 999) {
    if (!s || chars <= 0) return; const key = `${f}|${c}|${s}`; let b = this.glyphs.get(key);
    if (!b) {
      const w = Math.min(720, Math.ceil(tw(s, f)) + 4), h = Math.ceil(f * 1.25), [sc, sg] = this.ink; void sc; sg.fillStyle = "#000"; sg.fillRect(0, 0, w, h); sg.fillStyle = "#fff"; sg.font = `${f}px ${this.font}`; sg.textBaseline = "alphabetic"; sg.fillText(s, 1, f);
      const im = sg.getImageData(0, 0, w, h), d = im.data, [cr, cg, cb] = [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)), cut = f === 20 ? 138 : 108; for (let i = 0; i < d.length; i += 4) { const on = d[i] > cut; d[i] = cr; d[i + 1] = cg; d[i + 2] = cb; d[i + 3] = on ? 255 : 0; }
      const [n, ng] = canvas(w, h); ng.putImageData(im, 0, 0); b = n; if (this.glyphs.size > 500) this.glyphs.clear(); this.glyphs.set(key, b);
    }
    const w = Math.min(b.width, Math.ceil(chars * f * 0.4) + 1); this.g.drawImage(b, 0, 0, w, b.height, Math.round(x) - 1, Math.round(y) - f, w, b.height);
  }
  private rect(x: number, y: number, w: number, h: number, c: string) { this.g.fillStyle = c; this.g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  private box(x: number, y: number, w: number, h: number, c = ON, t = 2) { this.rect(x, y, w, t, c); this.rect(x, y + h - t, w, t, c); this.rect(x, y, t, h, c); this.rect(x + w - t, y, t, h, c); }
  private hit(x: number, y: number, w: number, h: number, act: string, cur = "pointer") { this.hits.unshift({ x, y, w, h, act, cur }); }
  private button(s: string, x: number, y: number, h: number, act: string, f = 20, solid = false, w = tw(s, f) + 20) {
    const hot = this.hover === act, inv = hot || solid; this.rect(x, y, w, h, hot ? AMB : solid ? ON : OFF); this.box(x, y, w, h, hot ? AMB : ON); this.text(s, x + (w - tw(s, f)) / 2, y + (h + f * 0.58) / 2, f, inv ? OFF : ON); this.hit(x, y, w, h, act); return w;
  }

  // ------------------------------------------------------------------ screens
  private boot(a: Acts) {
    const L = this.T, x = IN + 14; let y = small ? 38 : 44; this.rect(0, 0, OSW, OSH, OFF);
    const lines = [`${OWNER.osName} v${OWNER.version} [${process.env.NEXT_PUBLIC_BUILD_ID}]`, ...L.sys].filter((l) => l || !small); let left = Math.floor(a.boot * lines.reduce((n, l) => n + l.length + 5, 0) * 1.02);
    lines.forEach((l, i) => { if (left <= 0) return; this.text(l, x, y, i ? 20 : 32, i ? TXT : G1, left); left -= l.length + 5; y += (i ? 23 : 34) - (small ? 2 : 0); });
    const blink = Math.floor(this.time * 3) % 2 === 0, p = a.login;
    if (p <= 0) { if (a.boot > 0.02 && blink) this.rect(x, y - 14, 9, 16, ON); return; }
    y += small ? -8 : 2; const w = small ? 360 : 420, rh = small ? 31 : 36; this.box(x, y, w, small ? 124 : 154); this.rect(x, y, w, 24, ON); this.text(L.head, x + 10, y + 18, 20, OFF);
    const u = OWNER.loginName, nu = Math.round(ramp(p, 0.05, 0.36) * u.length), np = Math.round(ramp(p, 0.42, 0.68) * 8);
    [[L.user, u.slice(0, nu), p < 0.4], [L.pass, "*".repeat(np), p >= 0.4 && p < 0.72]].forEach(([k, v, on], i) => { const yy = y + (small ? 29 : 36) + i * rh; this.text(k as string, x + 14, yy + 20); this.box(x + 124, yy, w - 138, 28); this.text(v as string, x + 134, yy + 20); if (on && blink) this.rect(x + 135 + tw(v as string, 20), yy + 6, 9, 16, ON); });
    if (p > 0.72) this.text(L.auth[p > 0.92 ? 2 : p > 0.82 ? 1 : 0], x + 14, y + (small ? 112 : 134));
  }
  private call() {
    this.rect(0, 0, OSW, OSH, OFF); const s = this.T.call, f = Math.min(48, Math.floor((OSW - 50) / (s.length * 0.4))); if (Math.floor(this.time * 1.25) % 4 === 3) return;
    this.text(s, (OSW - tw(s, f)) / 2, OSH / 2 + f * 0.31, f, AMB);
  }
  private desk() {
    this.rect(0, 0, OSW, OSH, OFF); for (let y = 10; y < OSH - BAR; y += 14) for (let x = 6; x < OSW; x += 14) this.rect(x, y, 2, 2, LOW);
    const s = OWNER.osName, f = Math.min(small ? 110 : 150, Math.floor((OSW - 60) / (s.length * 0.4))); this.text(s, (OSW - tw(s, f)) / 2, OSH * 0.545, f, LOW);
  }
  private taskbar() {
    const y = OSH - BAR, L = this.T; this.rect(0, y, OSW, BAR, OFF); this.rect(0, y, OSW, 2, ON);
    let x = IN + this.button(L.start, IN, y + 4, BAR - 5, "menu", 20, this.menu, tw(L.start, 20) + 16) + 8;
    const top = this.mode === "use" ? [...this.wins].reverse().find((w) => w.on)?.id : this.focus && !this.shut.has(this.focus) ? this.focus : null;
    for (const id of IDS) { if (small && id !== top) continue; /* phones have room for one */ const s = this.title(id).replace(".exe", ""); x += this.button(s, x, y + 4, BAR - 5, `task:${id}`, 20, id === top, tw(s, 20) + 14) + 5; }
    const clock = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }); this.text(clock, OSW - IN - tw(clock, 20) - 2, y + 19, 20, AMB);
  }
  private startMenu() {
    if (!this.menu) return; const L = this.T; const items: [string, string][] = IDS.map((id) => [this.title(id), `open:${id}`]); if (this.mode === "use") items.push([L.exit, "exit"]);
    const w = 168, h = items.length * 26 + 8, x = IN, y = OSH - BAR - h; this.rect(x + 5, y + 5, w, h, LOW); this.rect(x, y, w, h, OFF); this.box(x, y, w, h); this.hit(x, y, w, h, "none", "default");
    items.forEach(([s, act], i) => { const yy = y + 4 + i * 26, on = this.hover === act; if (on) this.rect(x + 4, yy, w - 8, 26, AMB); this.text(s, x + 14, yy + 19, 20, on ? OFF : TXT); this.hit(x + 4, yy, w - 8, 26, act); });
  }

  // ------------------------------------------------------------------ windows
  private frame(w: Win, title: string, active: boolean) {
    const { x, y, w: ww, h } = w; this.rect(x + 6, y + 6, ww, h, LOW); this.rect(x, y, ww, h, OFF); this.box(x, y, ww, h); this.hit(x, y, ww, h, `focus:${w.id}`, "default");
    if (active) { this.rect(x, y, ww, 24, ON); for (let i = 0; i < 4; i++) this.rect(x + 18 + tw(title, 20), y + 5 + i * 4, ww - 78 - tw(title, 20), 2, OFF); } else this.rect(x, y + 22, ww, 2, ON);
    this.text(title, x + 10, y + 18, 20, active ? OFF : ON); if (this.mode === "use") this.hit(x, y, ww, 24, `drag:${w.id}`, "grab");
    (["min", "close"] as const).forEach((k, i) => { const bx = x + ww - 52 + i * 24, by = y + 4, act = `${k}:${w.id}`, on = this.hover === act; this.rect(bx, by, 20, 16, on ? (k === "close" ? RED : AMB) : OFF); this.box(bx, by, 20, 16, active ? OFF : ON); const c = on ? OFF : ON; if (k === "min") this.rect(bx + 5, by + 10, 10, 2, c); else for (let q = 0; q < 8; q++) { this.rect(bx + 6 + q, by + 4 + q, 2, 1, c); this.rect(bx + 13 - q, by + 4 + q, 2, 1, c); } this.hit(bx - 1, by - 3, 22, 22, act); });
  }
  /** Text of a window as positioned lines. */
  private page(id: WinId, w: number) {
    const key = `${id}:${w}`; const old = this.pages.get(key); if (old) return old; const lines: Line[] = []; let y = 0; const P = portfolio(this.locale), leaf = FULL.h - 38, leaves = small && id === "about";
    const para = (s: string, f = F, x = 0) => { for (const l of wrap(s, Math.floor((w - x) / (f * 0.4)))) { y += step(f); if (leaves && y % leaf > leaf - 6) y = Math.ceil(y / leaf) * leaf; if (leaves && y % leaf < step(f)) y += step(f) - (y % leaf); lines.push({ s: l, x, y, f, c: TXT }); } };
    if (leaves) P.about.forEach((q, i) => { // phones: every part starts a page of its own, in the largest letters that fit
      const x = q.list ? 16 : 0, tall = (f: number) => q.body.reduce((n, b) => n + wrap(b, Math.floor((w - x) / (f * 0.4))).length * step(f) + 6, 42), f = tall(F) <= leaf - 6 ? F : 20;
      if (i) y = Math.ceil(y / leaf) * leaf; y += 34; lines.push({ s: q.title, x: 0, y, f: 40, c: ON }); y += 8;
      q.body.forEach((b, k) => { if (k) y += 6; const n = lines.length; para(b, f, x); if (q.list) lines.push({ s: "-", x: 0, y: lines[n].y, f, c: AMB }); });
    });
    else if (id === "about") P.about.forEach((q, i) => { y += i ? 52 : 34; lines.push({ s: q.title, x: 0, y, f: 40, c: ON }); y += 8; q.body.forEach((b, k) => { if (k) y += q.list ? 5 : 12; if (q.list) { lines.push({ s: "-", x: 0, y: y + F, f: F, c: AMB }); para(b, F, 20); } else para(b); }); });
    else P.skills.forEach((q, i) => { y += i ? 40 : 22; lines.push({ s: ` ${q.title} `, x: 0, y, f: 20, c: OFF, box: true }); y += 3; para(q.items); });
    if (id === "skills") { y += 38; lines.push({ s: this.T.shelf, x: 0, y, f: 20, c: ON, url: "shelf" }); y += 6; }
    const p = { lines, h: leaves ? Math.ceil(y / leaf) * leaf : y + 8 }; this.pages.set(key, p); return p;
  }
  private textBody(w: Win) {
    const x = w.x + 14, y = w.y + 30, ww = w.w - 44, h = w.h - 38, p = this.page(w.id, ww), g = this.g, max = Math.max(0, p.h - h); w.scroll = clamp(w.scroll, 0, max); const s = Math.round(w.scroll);
    g.save(); g.beginPath(); g.rect(x - 4, y, ww + 8, h); g.clip();
    for (const l of p.lines) { const yy = y + l.y - s; if (small && !l.url ? yy < y + l.f * 0.62 || yy > y + h - 6 : yy < y - 4 || yy > y + h + 34) continue; /* phones turn pages: whole lines only */ if (l.url) { if (yy < y + h + 8) this.button(l.s, x, yy - 19, 26, l.url); continue; } if (l.box) this.rect(x, yy - 16, tw(l.s, l.f), 20, ON); this.text(l.s, x + l.x, yy, l.f, l.c); }
    g.restore();
    if (max) { const bh = Math.max(28, (h * h) / p.h), bx = w.x + w.w - 20; this.box(bx, y, 12, h - 2); this.rect(bx + 3, y + 3 + ((h - 8 - bh) * s) / max, 6, bh, ON); }
  }
  private contactBody(w: Win) {
    const names = { email: this.T.mail, linkedin: "LINKEDIN", github: "GITHUB" }, full = small && this.mode === "story", big = w.w > 420, f = big ? 40 : full ? 32 : 20, rh = big ? 92 : full ? 65 : 44; let y = w.y + (big ? 36 : 32); if (big) { this.text(UI[this.locale].findMe, w.x + 20, y + 34, 40); y += 56; }
    LINKS.forEach((b) => { const act = `url:${b.url}`, on = this.hover === act, x = w.x + 14, ww = w.w - 28; this.rect(x, y, ww, rh, on ? CY : OFF); this.box(x, y, ww, rh, on ? CY : ON); this.text(names[b.id], x + 12, y + (big ? 26 : 16), big ? 20 : 16, on ? OFF : AMB); const lf = Math.min(f, Math.floor((ww - 24) / (b.text.length * 0.4))); this.text(b.text, x + 12, y + rh - (big ? 22 : full ? 12 : 9), lf, on ? OFF : CY); this.hit(x, y, ww, rh, act); y += rh + 8; });
  }
  private projectBody(w: Win) {
    const secs = portfolio(this.locale).projects.slice(0, TAPES), L = this.T, x = w.x + 12, y = w.y + 34, ww = w.w - 24, p = small ? 1 : w.w > 540 ? 3 : 2, bottom = w.y + w.h - (small ? 40 : 36);
    // phones: only the numbers, at the right end of the row with the links
    const tab = small ? 30 : (ww - 4 * (TAPES - 1)) / TAPES, tabs = small ? x + ww - TAPES * tab - 4 * (TAPES - 1) : x, names = secs.map((s, i) => small ? `${i + 1}` : `${i + 1} ${s.name.toUpperCase()}`), tf = names.every((s) => tw(s, 20) <= tab - 8) ? 20 : 16;
    names.forEach((s, i) => this.button(cut(s, Math.floor((tab - 8) / (tf * 0.4))), tabs + i * (tab + 4), bottom, small ? 32 : 26, `tape:${i}`, tf, i === (this.tapeIn >= 0 ? this.tapeIn : this.tapeNext), tab));
    const i = this.tapeIn;
    if (i < 0) { // waiting for a cassette
      const cx = w.x + w.w / 2, cy = y + (bottom - y) / 2, s = this.tapeNext < 0 ? L.pick : `${L.insert}: ${secs[this.tapeNext].name}`; this.box(cx - 62, cy - 62, 124, 76, ON, 3); this.rect(cx - 50, cy - 52, 100, 14, ON); this.box(cx - 34, cy - 30, 68, 24); const a = this.time * 5;
      [-20, 20].forEach((q) => { for (let k = 0; k < 6; k++) this.rect(cx + q + Math.cos(a + k * 1.047) * 7 - 1, cy - 18 + Math.sin(a + k * 1.047) * 7 - 1, 3, 3, ON); }); if (Math.floor(this.time * 2) % 3) this.text(s, cx - tw(s, F) / 2, cy + 50, F); return;
    }
    const s = secs[i], name = s.name, yr = s.year ?? ""; this.cover(s.cover ?? COVERS[i], x, y, p); const tx = x + 64 * p + (small ? 12 : 18), side = x + ww - tx; let ty = y + 28; const typed = Math.floor(this.since * (small ? 480 : 240));
    const nf = Math.min(small || p === 3 ? 40 : 32, Math.floor((side - 12 - tw(yr, 20)) / (name.length * 0.4))); this.text(name, tx, ty, nf, G1); this.text(yr, tx + tw(name, nf) + 12, ty, 20, MID); ty += small ? 2 : 10; let left = typed;
    const lay = (f: number) => { // phones: the text runs on under the picture
      const all = wrap(s.text, Math.floor(side / (f * 0.4))); if (!small) return { beside: all, under: [] as string[] };
      const beside = all.slice(0, 2), rest = s.text.trim().slice(beside.join(" ").length + 1); return { beside, under: rest ? wrap(rest, Math.floor(ww / (f * 0.4))) : [] };
    };
    const stack = s.stack ? wrap(s.stack, Math.floor((small ? ww : side) / 8)) : [], room = bottom - ty - (small ? 8 : 56) - stack.length * 21, big = lay(F), f = (big.beside.length + big.under.length) * step(F) <= room ? F : 20, t = f === F ? big : lay(20);
    for (const l of t.beside) { ty += step(f); this.text(l, tx, ty, f, TXT, left); left -= l.length; } for (const l of t.under) { ty += step(f); this.text(l, x, ty, f, TXT, left); left -= l.length; }
    ty = small ? Math.max(ty, y + 86) + 4 : ty + 8; for (const l of stack) { ty += 21; this.text(l, small ? x : tx, ty, 20, MID, left); left -= l.length; }
    if (left > 0) { let bx = small ? x : tx; const by = small ? bottom : Math.min(bottom - 42, Math.max(ty + 14, y + 78 * p - 28)); if (s.demo) bx += this.button(L.demo, bx, by, 32, `url:${s.demo}`, 20, true) + 10; if (s.code) this.button(L.code, bx, by, 32, `url:${s.code}`, 20, !s.demo); }
  }
  private drawWin(w: Win, active: boolean) {
    if (w.k <= 0) return; const r = this.mode === "story" ? { ...w, ...FULL } : w;
    if (w.k < 1) { const e = 1 - Math.pow(1 - w.k, 2), i = IDS.indexOf(w.id), fx = (110 + i * 100) * (OSW / 648), fy = OSH - BAR; for (let q = 0; q < 3; q++) { const k = clamp(e - q * 0.12); this.box(fx + (r.x - fx) * k, fy + (r.y - fy) * k, 80 + (r.w - 80) * k, 18 + (r.h - 18) * k); } return; }
    this.frame(r, w.id === "projects" && this.tapeIn >= 0 ? `${this.title(w.id)}  ${this.tapeIn + 1}/${TAPES}` : this.title(w.id), active); if (w.id === "projects") this.projectBody(r); else if (w.id === "contact") this.contactBody(r); else { this.textBody(r); w.scroll = r.scroll; }
  }

  // ------------------------------------------------------------------ project covers: small pictures in a few flat colours with an ordered dither
  private cover(id: string, x: number, y: number, p: number) {
    const [c, g] = this.art, w = 64 * p, h = 78 * p; g.fillStyle = "#000"; g.fillRect(0, 0, w, h); this.paint(g, id, p, Math.floor(this.time * 8) / 8); const im = g.getImageData(0, 0, w, h), d = im.data, M = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let b = 0; b < h; b += 2) for (let a = 0; a < w; a += 2) { const o = (b * w + a) * 4, m = (M[((b >> 1) & 3) * 4 + ((a >> 1) & 3)] + 0.5) / 16; for (let c = 0; c < 3; c++) { const v = Math.min(3, Math.floor((d[o + c] / 255) * 3 + m)) * 85; d[o + c] = d[o + 4 + c] = d[o + w * 4 + c] = d[o + w * 4 + 4 + c] = v; } }
    g.putImageData(im, 0, 0); this.g.drawImage(c, 0, 0, w, h, x, y, w, h); this.box(x - 2, y - 2, w + 4, h + 4);
  }
  private paint(g: CanvasRenderingContext2D, id: string, p: number, t: number) {
    const x = 0, y = 0, R = (a: number, b: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x + a * p, y + b * p, w * p, h * p); }; const W = 64, H = 78; R(0, 0, W, H, "#061d13");
    if (id[0] === "/") { // the owner's own picture, cropped to fill
      const m = this.images.get(id); if (!m) return; const k = Math.max((W * p) / m.width, (H * p) / m.height), sw = (W * p) / k, sh = (H * p) / k; g.imageSmoothingQuality = "high"; g.drawImage(m, (m.width - sw) / 2, (m.height - sh) / 2, sw, sh, 0, 0, W * p, H * p);
    } else if (id === "computer") { // the one on the desk
      for (let k = 0; k < 9; k++) R(0, 50 + k * 3 + (k * k) / 6, W, 1, "#0c5a3a"); for (let k = -5; k < 6; k++) for (let q = 0; q < 28; q++) R(32 + k * (3 + q * 0.42), 50 + q, 1, 1, "#0c5a3a");
      R(14, 12, 36, 30, "#d9cfb4"); R(17, 15, 30, 22, "#101613"); R(19, 17, 26, 18, "#063b25"); R(9, 42, 46, 14, "#d9cfb4"); R(12, 45, 26, 8, "#14201a"); R(41, 45, 11, 8, "#14201a"); for (let a = 0; a < 3; a++) for (let b = 0; b < 8; b++) R(13 + b * 3, 46 + a * 2.4, 2, 1.4, "#efe6cc"); const n = Math.floor(t * 6) % 22; R(21, 19, Math.min(20, n), 2, G1); R(21, 23, Math.max(0, Math.min(14, n - 4)), 2, G1); R(21, 27, Math.max(0, Math.min(18, n - 8)), 2, AMB); R(26, 10, 12, 2, "#fff6e0"); R(29, 12, 6, 2, "#fff6e0");
    } else if (id === "pipeline") { // events through queues, a retry and the dead letter box
      const box = (a: number, b: number, c: string) => { R(a, b, 14, 12, c); R(a + 1.5, b + 1.5, 11, 9, "#061d13"); }; box(4, 10, CY); box(46, 10, G1); box(25, 34, AMB); box(4, 58, "#ff7a66"); box(46, 58, G1); R(18, 15.5, 28, 1, DIM); R(11, 22, 1, 18, DIM); R(11, 40, 14, 1, DIM); R(39, 40, 14, 1, DIM); R(52, 22, 1, 36, DIM); R(31, 46, 1, 18, DIM); R(18, 63.5, 28, 1, DIM);
      const u = (t * 0.5) % 1, v = (t * 0.5 + 0.45) % 1; R(18 + u * 26, 14, 3, 4, TXT); R(18 + v * 26, 14, 3, 4, TXT); R(51, 22 + u * 34, 3, 4, TXT); if (v < 0.5) R(30, 46 + v * 34, 3, 4, "#ff7a66"); else R(44 - v * 24, 62, 3, 4, "#ff7a66"); R(8, 14, 6, 4, CY); R(50, 14, 6, 4, G1); R(29, 38, 6, 4, AMB); R(9, 61, 4, 6, "#ff7a66"); R(50, 62, 6, 4, G1);
    } else if (id === "house") { // a stay for the night
      for (let k = 0; k < 14; k++) R((k * 23) % 62, (k * 13) % 34, 1, 1, Math.sin(t * 2 + k) > 0 ? TXT : DIM); R(47, 6, 9, 9, "#fff0b8"); R(44, 5, 8, 8, "#061d13"); R(0, 60, W, 18, "#0c4a30"); for (let q = 0; q < 14; q++) R(32 - q * 2, 20 + q, q * 4, 1, "#e8604c"); R(8, 34, 48, 26, "#f3e7cf"); R(27, 44, 10, 16, "#5a3524"); R(34, 52, 1.4, 1.4, AMB); const on = Math.floor(t * 0.7) % 3; [[13, 40], [43, 40]].forEach(([a, b], k) => { R(a, b, 9, 9, "#5a3524"); R(a + 1, b + 1, 7, 7, on === k ? "#22355c" : "#ffd98a"); R(a + 4, b, 1, 9, "#5a3524"); }); R(6, 66, 12, 8, AMB); R(10, 64, 4, 2, AMB); R(6, 69, 12, 1, "#7a4d12"); R(45, 20, 5, 9, "#f3e7cf");
    } else { // interval timer
      const s = (t * 0.25) % 1; for (let a = 0; a < 60; a++) { const th = (a / 60) * 6.283 - 1.57; R(32 + Math.cos(th) * 22 - 1, 30 + Math.sin(th) * 22 - 1, 2.4, 2.4, a / 60 < s ? (s > 0.66 ? "#ff7a66" : G1) : "#0c4a30"); } R(29, 2, 6, 4, TXT); g.font = `${p * 20}px ${this.font}`; g.fillStyle = TXT; g.fillText(String(Math.ceil((1 - s) * 20)).padStart(2, "0"), x + 22.6 * p, y + 36 * p); R(8, 66, 48, 2, TXT); [[8, 7], [13, 5], [47, 5], [51, 7]].forEach(([a, h], k) => R(a, 67 - h, k === 1 || k === 2 ? 4 : 5, h * 2, k === 1 || k === 2 ? AMB : G1));
    }
  }

  // ------------------------------------------------------------------ frame
  /** Returns true if the texture needs an upload. */
  draw(mode: Mode, focus: WinId | null, m: Moment, a: Acts, time: number, dt: number): boolean {
    this.time = time; if (mode !== this.mode) { if (mode === "use") this.free(); if (mode !== "use") this.drag = null; this.menu = false; this.hover = ""; this.mode = mode; }
    if (mode === "story" && focus !== this.focus) { this.focus = focus; this.shut.clear(); this.menu = false; if (focus) this.front(focus); }
    this.tapeIn = a.playing; this.tapeNext = a.wanted; this.since = a.since; let moving = false;
    for (const w of this.wins) { const goal = (mode === "use" ? w.on : mode === "story" && w.id === focus && !this.shut.has(w.id)) ? 1 : 0; if (w.k !== goal) { moving = true; w.k = goal > w.k ? Math.min(1, w.k + dt / 0.30) : Math.max(0, w.k - dt / 0.18); } }
    if (mode === "story" && focus === "about") { const w = this.win("about"), p = this.page("about", FULL.w - 44); if (this.reading !== m.about) { this.reading = m.about; const max = Math.max(0, p.h - (FULL.h - 38)), at = m.about * max; w.scroll = at; } }
    const live = mode === "boot" ? 6 : this.win("projects").k >= 1 ? 8 : 2.5, typing = this.since < 2.5 && this.win("projects").k >= 1;
    const key = [mode, focus, this.hover, this.menu, a.boot.toFixed(3), a.login.toFixed(3), this.tapeIn, this.tapeNext, Math.floor(time * (typing ? 30 : live)), this.wins.map((w) => `${w.id}${w.k.toFixed(2)},${w.x | 0},${w.y | 0},${w.scroll | 0}`), Math.floor(Date.now() / 60000)].join();
    if (!moving && key === this.last) return false; this.last = key; this.hits = [];
    if (mode === "boot") this.boot(a); else if (mode === "call") this.call(); else { this.desk(); const top = [...this.wins].reverse().find((w) => w.k > 0); for (const w of this.wins) this.drawWin(w, w === top); this.taskbar(); this.startMenu(); }
    return true;
  }
  private reading = -1;
  /** How many screens the about text takes. */
  get aboutPages() { const h = FULL.h - 38; return small ? this.page("about", FULL.w - 44).h / h : 1 + Math.ceil(Math.max(0, this.page("about", FULL.w - 44).h - h) / (h - 30)); }

  // ------------------------------------------------------------------ pointer (canvas pixels, also outside the glass while dragging)
  get dragging() { return !!this.drag; }
  /** How far off a button still counts, in screen pixels. Fingers need some. */
  slop = 0;
  private at(x: number, y: number) {
    const on = this.hits.find((h) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h); if (!this.slop || on?.cur === "pointer") return on;
    let near = on, best = this.slop; for (const h of this.hits) if (h.cur === "pointer") { const d = Math.hypot(Math.max(h.x - x, 0, x - h.x - h.w), Math.max(h.y - y, 0, y - h.y - h.h)); if (d < best) { best = d; near = h; } } return near;
  }
  move(x: number, y: number): string {
    if (this.drag) { const w = this.win(this.drag.id); w.x = clamp(x - this.drag.dx, 60 - w.w, OSW - 60); w.y = clamp(y - this.drag.dy, 0, OSH - BAR - 24); return "grabbing"; }
    const h = this.at(x, y); this.hover = h && h.cur === "pointer" ? h.act : ""; return h?.cur ?? "default";
  }
  leave() { this.hover = ""; }
  down(x: number, y: number): Action {
    const h = this.at(x, y); if (!h) { this.menu = false; return { used: false }; } const cut = h.act.indexOf(":"), k = cut < 0 ? h.act : h.act.slice(0, cut), v = cut < 0 ? "" : h.act.slice(cut + 1), id = v as WinId, use = this.mode === "use";
    if (k === "menu") { this.menu = !this.menu; return { used: true }; } if (k !== "none") this.menu = false;
    if (k === "url") return { used: true, url: v }; if (k === "shelf") return { used: true, shelf: true }; if (k === "exit") return { used: true, exit: true }; if (k === "tape") return { used: true, tape: Number(v) };
    if (!use) { if (k === "close" || k === "min") this.shut.add(id); else if (k === "task" || k === "open") { if (id !== this.focus) return { used: true, nav: id }; if (this.shut.has(id)) this.shut.delete(id); else if (k === "task") this.shut.add(id); } return { used: true }; }
    const w = IDS.includes(id) ? this.win(id) : null; if (!w) return { used: true };
    if (k === "close" || k === "min") w.on = false; else if (k === "open") this.show(id); else if (k === "task") { if (w.on && this.wins[this.wins.length - 1] === w) w.on = false; else this.show(id); } else { this.front(id); if (k === "drag") this.drag = { id, dx: x - w.x, dy: y - w.y }; }
    return { used: true };
  }
  up() { this.drag = null; }
  wheel(x: number, y: number, dy: number) { if (this.drag) return; const w = [...this.wins].reverse().find((q) => q.k >= 1 && x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h); if (w) w.scroll += dy * 0.35; }
}

/** All printed matter in the room is drawn here at load time: no image downloads, and labels follow the language. */
import * as THREE from "three";

export const C = { coral: "#e8604c", teal: "#1f8a8a", mustard: "#eeb03c", cream: "#f3e7cf", navy: "#22355c", pink: "#ef8fa8", ink: "#1d1b19", green: "#00ff85" };
type G = CanvasRenderingContext2D;

/** An OffscreenCanvas when there is no page around; for drawing the two are the same. */
export function canvas(w: number, h: number, read = false): [HTMLCanvasElement, G] {
  const c = typeof document === "undefined" ? (new OffscreenCanvas(w, h) as unknown as HTMLCanvasElement) : document.createElement("canvas");
  c.width = w; c.height = h;
  return [c, c.getContext("2d", { willReadFrequently: read })!];
}
export function tex(c: HTMLCanvasElement, repeat = false, aniso = 8): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function rng(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
function poly(g: G, pts: number[][], fill: string) { g.fillStyle = fill; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); }
function grain(g: G, w: number, h: number, a: number, seed = 3) {
  const r = rng(seed); const n = (w * h) / 90;
  for (let i = 0; i < n; i++) { g.fillStyle = r() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`; g.fillRect(r() * w, r() * h, 1.6, 1.6); }
}
function squiggle(g: G, x: number, y: number, len: number, amp: number, n: number, rot: number, col: string, lw: number) {
  g.save(); g.translate(x, y); g.rotate(rot); g.strokeStyle = col; g.lineWidth = lw; g.lineCap = g.lineJoin = "round"; g.beginPath();
  for (let i = 0; i <= n * 12; i++) { const t = i / (n * 12); const px = (t - 0.5) * len, py = Math.sin(t * n * Math.PI * 2) * amp; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
  g.stroke(); g.restore();
}
function tri(g: G, x: number, y: number, r: number, rot: number, col: string, stroke?: number) {
  g.save(); g.translate(x, y); g.rotate(rot); g.beginPath(); for (let i = 0; i < 3; i++) g.lineTo(Math.cos((i * 2 * Math.PI) / 3) * r, Math.sin((i * 2 * Math.PI) / 3) * r); g.closePath();
  if (stroke) { g.strokeStyle = col; g.lineWidth = stroke; g.lineJoin = "round"; g.stroke(); } else { g.fillStyle = col; g.fill(); } g.restore();
}

/** Wallpaper border: one 40 x 9.5 cm repeat of nineties geometry. */
export function border() {
  const [c, g] = canvas(1280, 304);
  g.fillStyle = "#f0e0c2"; g.fillRect(0, 0, 1280, 304);
  for (const dx of [-1280, 0, 1280]) {
    g.save(); g.translate(dx, 0);
    squiggle(g, 170, 150, 230, 22, 3, -0.25, C.teal, 15); tri(g, 390, 170, 62, 0.4, C.coral);
    g.fillStyle = C.mustard; g.beginPath(); g.arc(560, 120, 40, 0, 7); g.fill();
    g.strokeStyle = C.navy; g.lineWidth = 9; g.beginPath(); g.arc(585, 142, 40, 0, 7); g.stroke();
    squiggle(g, 790, 175, 210, 20, 3, 0.3, C.pink, 15); tri(g, 960, 120, 48, 1.3, C.navy, 9);
    g.save(); g.translate(1120, 165); g.rotate(-0.5); g.fillStyle = C.teal; for (let i = 0; i < 4; i++) g.fillRect(-64, -42 + i * 24, 128, 11); g.restore();
    g.fillStyle = C.coral; for (const [x, y] of [[300, 78], [480, 215], [680, 88], [880, 232], [1030, 218], [1225, 82], [60, 226]]) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
    g.restore();
  }
  g.fillStyle = C.teal; g.fillRect(0, 10, 1280, 13); g.fillRect(0, 281, 1280, 13); g.fillStyle = C.mustard; g.fillRect(0, 28, 1280, 5); g.fillRect(0, 271, 1280, 5);
  return tex(c, true);
}

/** The framed print on the wall: public/room/poster.webp with a caption. */
export function poster(font: string, caption: string, photo: CanvasImageSource & { width: number; height: number }) {
  const W = 800, H = 1120, m = 54, w = W - m * 2, h = H - m * 2 - 62; const [c, g] = canvas(W, H); g.fillStyle = "#efe4cb"; g.fillRect(0, 0, W, H);
  const k = Math.max(w / photo.width, h / photo.height), sw = w / k, sh = h / k; g.drawImage(photo, (photo.width - sw) / 2, (photo.height - sh) * 0.55, sw, sh, m, m, w, h);
  g.globalCompositeOperation = "multiply"; g.fillStyle = "#fff1d8"; g.fillRect(m, m, w, h); g.globalCompositeOperation = "source-over"; g.strokeStyle = "rgba(60,40,20,.45)"; g.lineWidth = 3; g.strokeRect(m - 1.5, m - 1.5, w + 3, h + 3);
  g.fillStyle = "#4a3a2a"; g.textAlign = "center"; g.font = `${Math.min(58, w / (caption.length * 0.4 || 1))}px ${font}`; g.fillText(caption, W / 2, H - 44); return tex(c);
}

export function clockFace(font: string, brand: string) {
  const S = 640; const [c, g] = canvas(S, S); g.fillStyle = "#f5eedb"; g.fillRect(0, 0, S, S); g.translate(S / 2, S / 2);
  g.fillStyle = "#e7dcc0"; g.beginPath(); g.arc(0, 0, 150, 0, 7); g.fill();
  for (let i = 0; i < 60; i++) { g.save(); g.rotate((i * Math.PI) / 30); g.fillStyle = i % 5 ? "#7a7263" : C.navy; g.fillRect(i % 5 ? -1.5 : -4, -292, i % 5 ? 3 : 8, i % 5 ? 12 : 24); g.restore(); }
  g.textAlign = "center"; g.textBaseline = "middle"; g.font = `88px ${font}`; const col = [C.coral, C.teal, C.mustard, C.navy];
  for (let i = 1; i <= 12; i++) { const a = (i * Math.PI) / 6; g.fillStyle = col[i % 4]; g.fillText(String(i), Math.sin(a) * 222, -Math.cos(a) * 222 + 6); }
  g.fillStyle = "#7a7263"; g.font = `30px ${font}`; g.fillText(brand, 0, 88); return tex(c);
}

export function kilim() {
  const [c, g] = canvas(1024, 688); g.fillStyle = "#8f2a22"; g.fillRect(0, 0, 1024, 688); const dia = (x: number, y: number, r: number, q: string) => poly(g, [[x, y - r], [x + r, y], [x, y + r], [x - r, y]], q);
  for (let i = 0; i < 5; i++) { const x = 102 + i * 205; dia(x, 344, 150, C.navy); dia(x, 344, 112, C.mustard); dia(x, 344, 78, "#8f2a22"); dia(x, 344, 40, C.cream); }
  for (let i = 0; i < 26; i++) { tri(g, i * 41 + 10, 92, 24, -Math.PI / 2, i % 2 ? C.cream : C.teal); tri(g, i * 41 + 10, 596, 24, Math.PI / 2, i % 2 ? C.cream : C.teal); }
  g.fillStyle = C.navy; g.fillRect(0, 0, 1024, 40); g.fillRect(0, 648, 1024, 40); g.fillStyle = C.cream; g.fillRect(0, 44, 1024, 8); g.fillRect(0, 636, 1024, 8);
  for (let y = 0; y < 688; y += 3) { g.fillStyle = `rgba(0,0,0,${y % 6 ? 0.1 : 0.02})`; g.fillRect(0, y, 1024, 1.4); } return tex(c);
}

/** Tulle: weave plus an embroidered hem. */
export function tulle() {
  const [c, g] = canvas(1024, 1024); g.fillStyle = "rgba(255,255,255,.34)"; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "rgba(255,255,255,.16)"; for (let i = 0; i < 1024; i += 4) { g.fillRect(i, 0, 1.6, 1024); g.fillRect(0, i, 1024, 1.6); }
  g.strokeStyle = g.fillStyle = "rgba(255,255,255,.85)";
  const flower = (x: number, y: number, r: number) => { for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; g.beginPath(); g.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.62, r * 0.36, a, 0, 7); g.fill(); } g.beginPath(); g.arc(x, y, r * 0.34, 0, 7); g.fill(); };
  for (let i = 0; i < 6; i++) { const x = 85 + i * 171; flower(x, 880, 34); g.lineWidth = 7; g.beginPath(); g.moveTo(x - 85, 936); g.quadraticCurveTo(x, 800, x + 85, 936); g.stroke(); g.beginPath(); g.arc(x, 960, 80, 0.1, 3.04); g.stroke(); flower(x + 85, 760, 17); }
  for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) flower(85 + x * 171 + (y % 2) * 85, 90 + y * 138, 11);
  g.fillRect(0, 1000, 1024, 24); g.fillRect(0, 0, 1024, 26); return tex(c);
}

export function cassetteLabel(font: string, title: string, sub: string, col: string, side: string) {
  const [c, g] = canvas(924, 443); const W = 924, H = 443; g.beginPath(); g.roundRect(0, 0, W, H, 16); g.clip(); g.fillStyle = "#f6eeda"; g.fillRect(0, 0, W, H);
  g.fillStyle = col; g.fillRect(0, 206, W, 78); g.fillStyle = C.mustard; g.fillRect(0, 290, W, 24); g.fillStyle = C.navy; g.fillRect(0, 320, W, 12);
  g.fillStyle = C.ink; g.font = `96px ${font}`; g.font = `${Math.min(96, 780 / (title.length * 0.4))}px ${font}`; g.fillText(title, 104, 104); g.font = `44px ${font}`; g.fillText(sub, 106, 158); g.strokeStyle = "#c9bd9f"; g.lineWidth = 3; g.beginPath(); g.moveTo(104, 118); g.lineTo(884, 118); g.moveTo(104, 172); g.lineTo(884, 172); g.stroke();
  g.fillStyle = col; g.beginPath(); g.roundRect(24, 40, 62, 70, 8); g.fill(); g.fillStyle = "#f6eeda"; g.font = `64px ${font}`; g.fillText(side, 41, 96);
  g.font = `34px ${font}`; g.fillStyle = C.ink; g.fillText("C-90  ·  TYPE I  ·  NORMAL", 40, 410); g.fillText("STEREO", 780, 410);
  // window: cut through to the plastic so the hubs stay visible
  g.globalCompositeOperation = "destination-out"; g.beginPath(); g.roundRect(204, 176, 516, 128, 60); g.fill(); return tex(c);
}

/** Lettering on the riser of the computer: model on the left, maker on the right. */
export function badge(font: string, [model, maker]: string[], aspect: number) {
  const W = 1536, H = Math.round(W / aspect), [c, g] = canvas(W, H); g.fillStyle = "#dbcfb0"; g.textBaseline = "alphabetic"; const a = Math.min(H * 1.45, (W * 0.38) / (model.length * 0.4)), b = Math.min(H * 0.8, (W * 0.56) / (maker.length * 0.4));
  g.font = `${a}px ${font}`; g.fillText(model, 0, H / 2 + a * 0.29); g.textAlign = "right"; g.font = `${b}px ${font}`; g.fillText(maker, W, H / 2 + b * 0.29); return tex(c);
}

/** One VHS spine: category on the left, the stack on the right. Big, plain and dark on white, so it reads from the desk. */
export function vhsLabel(font: string, n: number, title: string, items: string, col: string) {
  const W = 2048, H = 266; const [c, g] = canvas(W, H); g.fillStyle = "#fffaf0"; g.fillRect(0, 0, W, H);
  g.fillStyle = col; g.fillRect(0, 0, 560, H); g.fillStyle = C.mustard; g.fillRect(560, 0, 12, H); g.fillStyle = C.navy; g.fillRect(576, 0, 6, H);
  g.textBaseline = "middle"; const fit = (s: string, x: number, w: number, max: number, min: number, lines: number, y0: number, y1: number, fill: string) => {
    for (let f = max; f >= min; f -= 2) { const n = Math.floor(w / (f * 0.4)), ls = wrap(s, n); if (ls.length > lines || ls.length * f * 0.84 > y1 - y0 || ls.some((l) => l.length > n)) continue; g.font = `${f}px ${font}`; g.fillStyle = fill; ls.forEach((l, i) => g.fillText(l, x, (y0 + y1) / 2 + (i - (ls.length - 1) / 2) * f * 0.84)); return; }
  };
  g.fillStyle = "rgba(255,255,255,.82)"; g.font = `44px ${font}`; g.fillText(`E-180 · ${String(n).padStart(2, "0")}`, 30, 36);
  fit(title, 30, 510, 112, 50, 2, 58, H - 8, "#ffffff"); fit(items, 612, W - 640, 122, 60, 3, 6, H - 2, "#120f0c");
  return tex(c, false, 16);
}
/** Tiling noise: four octaves in R, a single fine one in G. */
export function noise() {
  const S = 512, d = new Uint8Array(S * S * 4), r = rng(77), grid = (n: number) => { const a = Array.from({ length: n * n }, r); return (x: number, y: number) => { const fx = (x / S) * n, fy = (y / S) * n, i = Math.floor(fx), j = Math.floor(fy); let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (p: number, s: number) => a[(s % n) * n + (p % n)]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; };
  const o = [16, 32, 64, 128].map(grid), f = grid(64); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = (y * S + x) * 4; d[k] = 255 * o.reduce((s, q, i) => s + q(x, y) * 0.5 ** (i + 1), 0); d[k + 1] = 255 * f(x, y); d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/** Lines of at most `n` characters. VT323 is monospaced, 0.4 em wide, so nothing has to be measured. */
export function wrap(s: string, n: number): string[] {
  const out: string[] = []; let l = "";
  for (const w of s.split(" ")) { if (l && l.length + 1 + w.length > n) { out.push(l); l = w; } else l = l ? `${l} ${w}` : w; }
  if (l) out.push(l); return out;
}

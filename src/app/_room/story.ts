/**
 * The story: one number `s` (screens scrolled) drives the camera and the light.
 * Nothing here depends on time, so scrolling back rewinds the evening exactly.
 * Things that must never stop half way (windows, boot, cassettes) live in acts.ts.
 */
import { Vector3 } from "three";

import { SPINES } from "@/_config/portfolio";
import { START, TAPE, TAPES, TOTAL } from "./beats";

export { START, TAPE, TAPES, TOTAL };
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ramp = (x: number, a: number, b: number) => clamp((x - a) / (b - a));
export const smooth = (x: number, a: number, b: number) => { const t = ramp(x, a, b); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Blender (x, y, z-up) to Three.js (x, y-up, z). Keeps every number comparable with the .py scripts. */
export const B = (x: number, y: number, z: number) => new Vector3(x, z, -y);

/** The CRT face: centre, outward normal and up vector, in Three.js space. */
export const SCREEN = (() => {
  const lean = (81.84 * Math.PI) / 180;
  const up = B(0, Math.cos(lean), Math.sin(lean));
  const normal = B(0, -Math.sin(lean), Math.cos(lean));
  const center = B(-0.014, -0.015, 0.184).addScaledVector(up, 0.146).addScaledVector(normal, -0.0085);
  return { up, normal, center, w: 0.238, h: 0.166 };
})();

interface Key { s: number; p: Vector3; t: Vector3; fov: number }
const P = START;
const face = (d: number, dx = 0, dy = 0) => SCREEN.center.clone().addScaledVector(SCREEN.normal, d).add(new Vector3(dx, dy, 0));
const NEAR = 0.324;
/** The menu bar covers the top of the page, so the tube is framed a touch lower than centre. */
export const BELOW_BAR = SCREEN.up.clone().multiplyScalar(0.0062);

/** Fixed camera poses, also used when the visitor walks around at the end. */
export interface Pose { p: Vector3; t: Vector3; fov: number }
export const POSES = (portrait: boolean, aspect = 0.58): Record<"screen" | "deck" | "shelf", Pose> => portrait
  ? {
    screen: { p: face(0.62), t: SCREEN.center.clone(), fov: 44 },
    deck: { p: B(0.13, -0.66, 0.46), t: B(0.085, -0.11, 0.03), fov: 44 },
    shelf: { p: B(0.622, -0.45, 0.115), t: B(0.6585, 0.10, 0.0885), fov: Math.min(46, 2 * Math.atan(0.177 / aspect) * 57.2958) } /* the tapes from edge to edge */,
  }
  : {
    screen: { p: face(NEAR).add(BELOW_BAR), t: SCREEN.center.clone().add(BELOW_BAR), fov: 34 },
    deck: { p: B(0.175, -0.60, 0.43), t: B(0.075, -0.11, 0.135), fov: 34 },
    shelf: { p: B(0.622, -0.285, 0.100), t: B(0.6625, 0.10, 0.0915), fov: 30 },
  };

/** Camera keys. Equal neighbours hold still, because the spline below never overshoots. */
function keys(portrait: boolean, aspect: number): Key[] {
  const c = SCREEN.center, Q = POSES(portrait, aspect), at = (s: number, q: Pose): Key => ({ s, ...q });
  if (portrait) {
    return [
      { s: 0, p: B(0.08, -2.35, 0.74), t: B(0.035, 0, 0.05), fov: 50 },
      { s: 1.3, p: B(0.20, -1.55, 0.52), t: B(0.09, 0.05, 0.10), fov: 46 },
      { s: 2.3, p: B(0.30, -0.95, 0.34), t: B(0.08, 0, 0.17), fov: 44 },
      { s: P.boot + 0.7, p: face(0.62), t: c.clone(), fov: 44 },
      at(P.boot + 1.0, Q.screen), at(P.projects - 0.05, Q.screen),
      ...Array.from({ length: TAPES }, (_, i) => { const a = P.projects + i * TAPE.len; return [at(a + 0.38, Q.deck), at(a + 0.52, Q.deck), at(a + TAPE.near - 0.03, Q.screen), at(a + TAPE.len - 0.05, Q.screen)]; }).flat(),
      at(P.skills + 0.6, Q.shelf), at(P.contact - 0.05, Q.shelf),
      at(P.contact + 0.56, Q.screen), at(P.end - 0.05, Q.screen),
      { s: TOTAL, p: B(0.10, -2.35, 0.74), t: B(0.05, 0, 0.08), fov: 50 },
    ];
  }
  return [
    { s: 0, p: B(0.19, -3.12, 0.80), t: B(0.145, 0.3, 0.315), fov: 34 },
    { s: 0.8, p: B(0.36, -2.30, 0.68), t: B(0.23, 0.25, 0.34), fov: 34 },
    { s: 1.7, p: B(0.56, -0.86, 0.255), t: B(0.20, 0.08, 0.155), fov: 34 }, // past the coffee
    { s: 2.5, p: B(0.09, -0.98, 0.43), t: B(0.005, 0, 0.285), fov: 34 },
    { s: P.boot + 0.5, p: face(0.60, 0, 0.012), t: c.clone().add(new Vector3(0, -0.006, 0)), fov: 34 },
    at(P.boot + 1.0, Q.screen), at(P.projects - 0.05, Q.screen),
    ...Array.from({ length: TAPES }, (_, i) => { const a = P.projects + i * TAPE.len; return [at(a + 0.38, Q.deck), at(a + 0.52, Q.deck), at(a + TAPE.near - 0.03, Q.screen), at(a + TAPE.len - 0.05, Q.screen)]; }).flat(),
    { s: P.skills + 0.25, p: B(0.27, -0.66, 0.31), t: B(0.33, 0.05, 0.17), fov: 34 },
    at(P.skills + 0.58, Q.shelf), at(P.contact - 0.05, Q.shelf),
    { s: P.contact + 0.22, p: B(0.27, -0.66, 0.33), t: B(0.20, 0.05, 0.22), fov: 34 },
    at(P.contact + 0.56, Q.screen), at(P.end - 0.05, Q.screen),
    { s: P.end + 0.5, p: B(0.10, -1.15, 0.48), t: B(0.08, 0.1, 0.24), fov: 34 },
    { s: TOTAL, p: B(0.17, -2.18, 0.86), t: B(0.105, 0.1, 0.16), fov: 34 }, // everything you can touch is in frame
  ];
}

/** Monotone cubic (Fritsch-Carlson): smooth velocity, exact holds, no overshoot. */
class Track {
  private m: number[];
  constructor(private x: number[], private y: number[]) {
    const n = x.length, d: number[] = [], m = new Array<number>(n).fill(0);
    for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
    for (let i = 1; i < n - 1; i++) {
      if (d[i - 1] * d[i] <= 0) continue;
      const h0 = x[i] - x[i - 1], h1 = x[i + 1] - x[i];
      m[i] = (3 * (h0 + h1)) / ((2 * h1 + h0) / d[i - 1] + (h1 + 2 * h0) / d[i]);
    }
    this.m = m;
  }
  at(v: number) {
    const { x, y, m } = this, n = x.length;
    if (v <= x[0]) return y[0];
    if (v >= x[n - 1]) return y[n - 1];
    let i = 0;
    while (v > x[i + 1]) i++;
    const h = x[i + 1] - x[i], t = (v - x[i]) / h, t2 = t * t, t3 = t2 * t;
    return y[i] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + y[i + 1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2);
  }
}

export class CameraPath {
  private tr: Track[];
  constructor(portrait: boolean, aspect = 0.58) {
    const k = keys(portrait, aspect), x = k.map((q) => q.s);
    this.tr = [
      (q: Key) => q.p.x, (q: Key) => q.p.y, (q: Key) => q.p.z,
      (q: Key) => q.t.x, (q: Key) => q.t.y, (q: Key) => q.t.z, (q: Key) => q.fov,
    ].map((f) => new Track(x, k.map(f)));
  }
  sample(s: number, pos: Vector3, tgt: Vector3): number {
    const v = this.tr.map((t) => t.at(s));
    pos.set(v[0], v[1], v[2]);
    tgt.set(v[3], v[4], v[5]);
    return v[6];
  }
}

/** Everything that follows the scroll directly. */
export interface Moment {
  dusk: number; // 0 golden hour, 1 blue hour
  sun: number; // direct sun strength
  about: number; // 0..1, reading position
  skill: number; // 0 to the number of VHS tapes, fractional
}
export function momentAt(s: number): Moment {
  return {
    dusk: smooth(s, 0.5, P.boot + 0.8),
    sun: 1 - smooth(s, 0.9, 2.7),
    about: smooth(s, P.about + 0.15, P.projects - 0.2),
    skill: ramp(s, P.skills + 0.55, P.contact - 0.1) * SPINES,
  };
}
/** Which cassette belongs in the deck at this point of the story, -1 for none. The last one comes out on the way to the shelf. */
export const tapeAt = (s: number) => s > P.skills + 0.04 ? -1 : Math.min(TAPES - 1, Math.floor((s - P.projects - TAPE.deck) / TAPE.len));

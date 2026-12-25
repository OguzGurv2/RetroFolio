/**
 * Everything with a beginning and an end: power, boot, windows, cassettes.
 * The scroll only decides which state is wanted. The way there plays in its own time,
 * so letting go of the wheel can never leave a window half open or a tape in the air.
 */
import { START, TAPE, TAPES, clamp, tapeAt } from "./story";

export type WinId = "about" | "projects" | "skills" | "contact";
/** The last tape goes in and out on the way between its project and the shelf. */
const LAST = TAPES - 1, LAST_IN = START.projects + LAST * TAPE.len + TAPE.deck, SHELF = START.skills + 0.25;
const go = (v: number, goal: number, step: number) => (v < goal ? Math.min(goal, v + step) : Math.max(goal, v - step));

export class Acts {
  power = 0;
  boot = 0;
  login = 0;
  /** Flight of each cassette: 0 on the desk, 1 in the deck. */
  fly = new Array<number>(TAPES).fill(0);
  /** Cassette that is in and playing, -1 for none; `since` is how long it has been. */
  playing = -1;
  since = 0;
  /** Phones: one swipe has to get you to the next project without a long wait. */
  quick = false;
  /** Short burst of lost sync after a tape goes in or a window opens. */
  glitch = 0;
  /** A cassette is on its way. */
  get flying() { return this.fly.some((f) => f > 0 && f < 1); }
  /** The visitor's own choice at the end of the story. */
  chosen = -1;
  wanted = -1;

  /** `to` is where the scroll wants the camera: tapes hurry on a long way, and the last one starts back before the camera is there. */
  step(s: number, dt: number, fast = false, to = s) {
    const rush = fast ? 9 : s > START.about + 0.4 ? 5 : this.quick ? 1.6 : 1; // arriving by menu: do not make people sit through the boot
    const on = s > START.boot - 0.3;
    this.power = go(this.power, on ? 1 : 0, (dt / (on ? 0.55 : 0.35)) * rush);
    this.boot = go(this.boot, on && this.power >= 1 ? 1 : on ? this.boot : 0, (dt / (on ? 1.1 : 0.2)) * rush);
    this.login = go(this.login, on && this.boot >= 1 ? 1 : on ? this.login : 0, (dt / (on ? 1.0 : 0.2)) * rush);
    if (s < START.end - 0.1) this.chosen = -1;
    this.wanted = this.chosen >= 0 ? this.chosen : s > START.skills && to > LAST_IN && to < START.skills ? LAST : Math.max(-1, tapeAt(s));
    const speed = (dt / (this.quick ? 0.65 : 1.5)) * (fast ? 8 : Math.abs(to - s) > 1.1 ? 3 : 1);
    const busy = this.fly.some((f, i) => i !== this.wanted && f > 0.35); // let the old tape clear the deck first
    this.fly.forEach((f, i) => { this.fly[i] = go(f, i === this.wanted ? (busy ? f : 1) : 0, speed); });
    const now = this.wanted >= 0 && this.fly[this.wanted] >= 1 ? this.wanted : -1;
    if (now !== this.playing) { this.playing = now; this.since = 0; if (now >= 0) this.glitch = 1; } else this.since += dt;
    this.glitch = Math.max(0, this.glitch - dt / 0.7);
  }

  /**
   * The camera waits at the deck until the tape is in. Long jumps from the menu pass straight through.
   * `from` is where the camera is, `to` where the scroll wants it.
   */
  gate(from: number, to: number): number {
    if (from >= SHELF - 1e-3 && to < START.skills && to > LAST_IN && this.fly[LAST] < 0.94) return SHELF; // back from the shelf
    for (let i = 0; i < TAPES; i++) {
      const mid = START.projects + i * TAPE.len + TAPE.deck, a = mid - 0.05, b = mid + 0.05;
      if (from <= b + 1e-3 && to > b && (to - b < 1.1 || (i === LAST && to < START.contact)) && !(this.playing === i && this.since > (to - b < 1.1 && !this.quick ? 0.5 : 0.15))) return Math.min(to, b);
      if (from >= a - 1e-3 && to < a && a - to < 1.1 && (i ? this.fly[i - 1] < 0.94 : this.fly[0] > 0.5)) return Math.max(to, a);
    }
    return to;
  }
  /** Fastest the camera may travel, in screens per second: unhurried between the deck and the screen, free elsewhere. */
  pace(from: number, to: number): number {
    const q = (from - START.projects) / TAPE.len, x = (q - Math.floor(q)) * TAPE.len;
    return q >= 0 && q < TAPES && x > TAPE.deck && x < TAPE.near && Math.abs(to - from) < 1.1 ? (this.quick ? 1.5 : 0.42) : Infinity;
  }
  /** Final states at once, for still frames. */
  settle(s: number) { for (let i = 0; i < 8; i++) this.step(s, 60, true); this.since = 60; this.glitch = 0; }
}
export { clamp };

import { TAPES } from "@/_config/portfolio";
/** Shared by the page and the 3D engine, so it must stay free of Three.js. */
/** Section lengths in viewport heights. The DOM uses the same numbers for its heights. */
export { TAPES }; // one cassette per project
/** Inside each project: leave the screen, stand at the deck, come back, stay and read. */
export const TAPE = { len: 1.3, deck: 0.45, near: 0.9 } as const;
export const BEATS = [
  { id: "home", len: 2.6 }, // room, coffee, approach
  { id: "boot", len: 1.2 }, // the CRT comes on and the computer boots by itself
  { id: "about", len: 2.0 },
  { id: "projects", len: TAPES * TAPE.len }, // one cassette after the other
  { id: "skills", len: 2.4 }, // VHS shelf
  { id: "contact", len: 1.3 },
  { id: "end", len: 1.1 }, // back out into the lamp-lit room
] as const;
export type BeatId = (typeof BEATS)[number]["id"];

export const START: Record<BeatId, number> = (() => {
  const o = {} as Record<BeatId, number>;
  let a = 0;
  for (const b of BEATS) { o[b.id] = a; a += b.len; }
  return o;
})();
export const TOTAL = BEATS.reduce((a, b) => a + b.len, 0);

/**
 * Places where the story may stand still. Everything between two of them is a camera move,
 * and the page finishes a move that the visitor leaves half way (see settle() in Site.tsx).
 */
export const RESTS: [number, number][] = [
  [0, 1.75],
  [START.about - 0.15, START.projects - 0.06],
  ...Array.from({ length: TAPES }, (_, i): [number, number] => [START.projects + i * TAPE.len + TAPE.near, START.projects + (i + 1) * TAPE.len - 0.06]),
  [START.skills + 0.6, START.contact - 0.06],
  [START.contact + 0.6, START.end - 0.06],
  [TOTAL, TOTAL],
];

/** Where a swipe stops: every place with something to read, and nothing in between. `pages` is how many screens the about text takes. */
export const stopsFor = (pages: number): number[] => {
  const a = START.about + 0.15, b = START.projects - 0.2; // the text runs from a to b with a soft start and end (momentAt in story.ts); this is the way back
  return [0, ...Array.from({ length: pages }, (_, i) => a + (b - a) * (pages > 1 ? 0.5 - Math.sin(Math.asin(1 - (2 * i) / (pages - 1)) / 3) : 0)), ...Array.from({ length: TAPES }, (_, i) => START.projects + i * TAPE.len + 1.0), START.skills + 0.75, START.contact + 0.8, TOTAL];
};

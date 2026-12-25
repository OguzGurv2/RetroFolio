/** The engine in a thread of its own: building the room and drawing it never hold up the page. Spoken to by open.ts. */
import { createRoom, type Engine, type RoomEvents, type RoomSetup } from ".";

const EVENTS = ["onProgress", "onExplore", "onNav", "onLink", "onLost", "onRadio", "onCursor", "onPages"] as const satisfies readonly (keyof RoomEvents)[];
let room: Engine | null = null;

// The page's fonts do not exist here. Same files and ranges as in globals.css.
const face = (file: string, unicodeRange: string) => (self as unknown as { fonts: FontFaceSet }).fonts.add(new FontFace("VT323", `url("/fonts/vt323-${file}-400-normal.woff2")`, { unicodeRange }));
face("latin", "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD");
face("latin-ext", "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1E00-1E9F, U+20A0-20AB, U+2113");

onmessage = async ({ data: [call, ...args] }: MessageEvent<[string, ...unknown[]]>) => {
  if (call !== "open") { (room as unknown as Record<string, (...a: unknown[]) => void> | null)?.[call]?.(...args); return; }
  const [canvas, setup] = args as [OffscreenCanvas, RoomSetup];
  try {
    room = await createRoom(canvas, { ...setup, ...Object.fromEntries(EVENTS.map((n) => [n, (...a: unknown[]) => postMessage([n, ...a])])) });
    postMessage(["open"]);
  } catch (e) { postMessage(["failed", String(e)]); }
};
postMessage(["hello"]);

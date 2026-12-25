/** The page's side of the room: starts the engine, in a worker where that works, and hands it pointer, size and sound. */
import type { Engine, RoomEvents, RoomSetup, View } from ".";

/** What the boombox shows while it plays. `levels` fills in 18 bars, 0 to 1. */
export interface OnAir { label: string; levels: (out: Float32Array) => void }
export interface Room extends Pick<Engine, "setStory" | "setLocale" | "setExplore" | "setPaused" | "setRewind" | "turn" | "dispose"> { setRadio(air: OnAir | null): void }

const CALLS = ["setStory", "setLocale", "setExplore", "setPaused", "setRadio", "setLevels", "setRewind", "setSize", "setVisible", "pointer", "wheel", "turn"] as const satisfies readonly (keyof Engine)[];
const CURSOR: Record<string, string> = { pointer: "var(--c-hand)", grab: "var(--c-grab)", grabbing: "var(--c-fist)" }; // drawn in tools/cursors.py

/** Resolves once the engine's code has arrived in the worker, to null if it never does. */
const spawn = () => new Promise<Worker | null>((done) => {
  const w = new Worker(new URL("./worker.ts", import.meta.url)); w.onerror = () => done(null); w.onmessage = () => done(w);
});
/** Safari (GestureEvent) keeps the engine on the page: links and sound it answers with later would no longer count as the visitor's click there. */
const threaded = typeof document !== "undefined" && typeof OffscreenCanvas !== "undefined" && "transferControlToOffscreen" in HTMLCanvasElement.prototype && !("GestureEvent" in window);
// fetch the engine while the page is still waking up
let early: Promise<Worker | null> | null = null;
if (typeof document !== "undefined" && document.documentElement.dataset.mode !== "text") { if (threaded) early = spawn(); else import(".").catch(() => {}); }

function remote(w: Worker, canvas: HTMLCanvasElement, setup: RoomSetup, on: RoomEvents): Promise<Engine> {
  return new Promise((open, fail) => {
    const calls = Object.fromEntries(CALLS.map((n) => [n, (...a: unknown[]) => w.postMessage([n, ...a])])) as unknown as Omit<Engine, "dispose">;
    w.onmessage = ({ data: [name, ...a] }: MessageEvent<[string, ...unknown[]]>) => {
      if (name === "open") open({ ...calls, dispose: () => w.terminate() });
      else if (name === "failed") { w.terminate(); fail(new Error(String(a[0]))); }
      else (on as Record<string, ((...a: unknown[]) => void) | undefined>)[name]?.(...a);
    };
    const off = canvas.transferControlToOffscreen(); w.postMessage(["open", off, setup], [off]);
  });
}

export async function openRoom(canvas: HTMLCanvasElement, o: Pick<RoomSetup, "locale" | "font"> & Omit<RoomEvents, "onCursor">): Promise<Room> {
  const root = document.documentElement; let view: View | null = null, paused = false, timer = 0;
  const stage = canvas.parentElement!, touch = matchMedia("(pointer: coarse)").matches; let wide = 0, tall = 0;
  /** Phone browsers slide their bars in and out, and some resize the page each time. There the picture only ever grows, until the phone is turned: a new size costs a redraw and shifts the view. */
  const size = (): RoomSetup["size"] => {
    const w = stage.clientWidth || innerWidth, h = stage.clientHeight || innerHeight; tall = touch && w === wide && h > tall * 0.7 ? Math.max(tall, h) : h; wide = w;
    if (touch) canvas.style.height = `${tall}px`; return [w, tall, devicePixelRatio || 1];
  };
  const setup: RoomSetup = { locale: o.locale, font: o.font, size: size(), low: matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 560 };
  const on: RoomEvents = { onProgress: o.onProgress, onNav: o.onNav, onLink: o.onLink, onLost: o.onLost, onRadio: o.onRadio, onPages: o.onPages, onExplore: (v) => { view = v; o.onExplore?.(v); }, onCursor: (c) => { root.style.cursor = CURSOR[c] ?? ""; } };
  const w = threaded ? await (early ?? spawn()) : null; early = null;
  const e = w ? await remote(w, canvas, setup, on) : await (await import(".")).createRoom(canvas, { ...setup, ...on });

  const overUi = (q: Event) => !!(q.target as HTMLElement)?.closest?.("a,button,[data-ui]");
  let lastY = 0;
  const move = (q: PointerEvent) => { if (q.pointerType === "touch" && view === "screen") e.wheel(q.clientX, q.clientY, (lastY - q.clientY) * 3.6); lastY = q.clientY; e.pointer("move", q.clientX, q.clientY, overUi(q)); }; // a finger pulls the text of a window
  const down = (q: PointerEvent) => { lastY = q.clientY; const ui = overUi(q) || q.button !== 0; if (view === "screen" && !ui) canvas.setPointerCapture(q.pointerId); e.pointer("down", q.clientX, q.clientY, ui); };
  const up = (q: PointerEvent) => e.pointer(q.type === "pointerup" ? "up" : "cancel", q.clientX, q.clientY, false);
  const wheel = (q: WheelEvent) => { if (!view) return; q.preventDefault(); e.wheel(q.clientX, q.clientY, q.deltaY); };
  const key = (q: KeyboardEvent) => { if (q.key === "Escape" && view) e.setExplore(null); };
  const seen = () => e.setVisible(!document.hidden);
  const stop = new AbortController(), signal = stop.signal, ro = new ResizeObserver(() => e.setSize(...size()));
  addEventListener("pointermove", move, { passive: true, signal }); addEventListener("pointerdown", down, { signal }); addEventListener("pointerup", up, { signal }); addEventListener("pointercancel", up, { signal });
  addEventListener("wheel", wheel, { passive: false, signal }); addEventListener("keydown", key, { signal }); document.addEventListener("visibilitychange", seen, { signal }); seen(); ro.observe(stage);

  return {
    setStory: e.setStory, setLocale: e.setLocale, setExplore: e.setExplore, setRewind: e.setRewind, turn: e.turn,
    setPaused(p) { paused = p; e.setPaused(p); },
    setRadio(air) { clearInterval(timer); e.setRadio(air?.label ?? null); if (!air) return; const bars = new Float32Array(18); timer = window.setInterval(() => { if (!paused) { air.levels(bars); e.setLevels(bars); } }, 40); },
    dispose() { stop.abort(); ro.disconnect(); clearInterval(timer); root.style.cursor = ""; e.dispose(); },
  };
}

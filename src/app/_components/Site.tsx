"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { sendGAEvent } from "@next/third-parties/google";
import { LINKS, OWNER, initials } from "@/_config/owner";
import { LOCALES, portfolio, type Project } from "@/_config/portfolio";
import { POSTER } from "@/_config/room";
import { useLocale } from "@/_i18n/LocaleContext";
import { UI } from "@/_i18n/ui";
import { BEATS, RESTS, START, TAPE, TOTAL, stopsFor, type BeatId } from "@/_room/beats";
import { openRoom, type Room } from "@/_room/open";
import { useRadio } from "./useRadio";

/**
 * room  : the CRT and the tapes show the content; the same HTML stays available to
 *         screen readers, search engines and keyboard focus.
 * text  : no WebGL, reduced motion, or the visitor's own choice. A plain page.
 * The mode is set before first paint by the inline script in layout.tsx.
 */
type Mode = "room" | "text";
const MENU = ["about", "projects", "skills", "contact"] as const;
/** Where a menu link lands inside its section, in screens: past the camera move, on the content. */
const LAND: Record<string, number> = { about: 0.1, projects: 1.0, skills: 0.75, contact: 0.8 };

const len = (id: BeatId) => BEATS.find((b) => b.id === id)!.len;
const beatStyle = (id: BeatId) => ({ "--len": len(id) }) as React.CSSProperties;

const track = (name: string, data: object) => { if (OWNER.gaId) sendGAEvent("event", name, data); };
/** The first window is named after the owner, like a program: YOUR_NAME.exe */
const EXE = `${OWNER.name.toUpperCase().replace(/\s+/g, "_")}.exe`, INI = initials(OWNER.name), LABEL = { linkedin: "LinkedIn", github: "GitHub" };

type WinState = "open" | "min" | "shut";
/** `ctl` makes it a real, worn-out window with working buttons. Without it there are none.
 *  It has to be complete in the served HTML (text view hides the buttons with CSS): anything added later counts as a second, late first paint. */
function Win({ title, children, id, ctl }: { title: string; children: ReactNode; id?: string; ctl?: { min: string; close: string; state: WinState; set: (s: WinState) => void } }) {
  const win = (
    <article className="win" aria-labelledby={id}>
      <div className="win-bar"><span aria-hidden="true">{title}</span><s aria-hidden="true" />{ctl && <><button aria-label={ctl.min} title={ctl.min} onClick={() => ctl.set("min")}>_</button><button aria-label={ctl.close} title={ctl.close} onClick={() => ctl.set("shut")}>×</button></>}</div>
      <div className="win-body">{children}</div>
    </article>
  );
  return ctl ? <div className="tube" hidden={ctl.state !== "open"}>{win}</div> : win;
}
/** A tape running backwards: light grey snow and the rewind sign, drawn as one worn picture on a tiny canvas. */
function Snow() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, W = (c.width = Math.ceil(innerWidth / 5)), H = (c.height = Math.ceil(innerHeight / 5)), g = c.getContext("2d")!, im = g.createImageData(W, H), px = new Uint32Array(im.data.buffer);
    const tw = 16, th = 11, left = Math.round(W / 2) - tw - 1; let raf = 0, last = 0;
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw); if (t - last < 40) return; last = t;
      const bar = ((t / 1100) % 1.3) * H; // a band of lost tracking runs down the picture
      for (let y = 0; y < H; y++) {
        const lost = Math.abs(y - bar) < 5, dy = Math.abs(y - (H >> 1));
        for (let x = 0; x < W; x++) { const v = (Math.random() * 255) | 0; px[y * W + x] = ((lost ? 92 : 34) << 24) | (v << 16) | (v << 8) | v; }
        if (dy > th) continue;
        // the sign slips sideways line by line, and falls apart where the band crosses it
        const slip = Math.round(Math.sin(y * 0.45 + t / 130) * 0.9 + (Math.random() - 0.5) * (lost ? 13 : 1.5)), cut = Math.round((dy / th) * tw);
        for (const x0 of [left, left + tw + 1]) for (let x = cut; x < tw + 2; x++) {
          if (Math.random() < (lost ? 0.45 : 0.07)) continue; const v = x < tw ? 205 + Math.random() * 50 : 150; // two pixels of smear on the right
          px[y * W + x0 + x + slip] = ((x < tw ? 225 : 90) << 24) | (v << 16) | (v << 8) | v;
        }
      }
      g.putImageData(im, 0, 0);
    };
    raf = requestAnimationFrame(draw); return () => cancelAnimationFrame(raf);
  }, []);
  return <div className="snow" data-ui aria-hidden="true"><canvas ref={ref} /></div>;
}
function Ext({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  const out = href.startsWith("http");
  return <a href={href} className={className} {...(out ? { target: "_blank", rel: "noopener noreferrer" } : {})} onClick={() => track("link_click", { url: href, label: "dom" })}>{children}</a>;
}

export default function Site() {
  const { locale, setLocale } = useLocale();
  const t = UI[locale], P = portfolio(locale), mail = LINKS.find((l) => l.id === "email");
  const canvas = useRef<HTMLCanvasElement>(null), room = useRef<Room | null>(null), localeRef = useRef(locale);
  const progress = useRef<HTMLElement>(null), load = useRef<HTMLElement>(null);
  const [mode, setMode] = useState<Mode>("text"), modeRef = useRef<Mode>("text"), building = useRef(false), gone = useRef(false);
  const [ready, setReady] = useState(false), [active, setActive] = useState<string>("home"), [explore, setExplore] = useState(false), [canRoom, setCanRoom] = useState(false);
  const [rewinding, setRewinding] = useState(false), [wins, setWins] = useState<{ home: WinState; end: WinState }>({ home: "open", end: "open" });
  const radio = useRadio(), { toggle: pressRadio, levels } = radio;
  /** Looking around by turning the phone: iPhones have to be asked first, and only from a tap. */
  const [gyro, setGyro] = useState<"none" | "ask" | "on">("none");
  /** The running page glide, and whether the visitor is holding the page. */
  const motion = useRef({ raf: 0, busy: false, locked: false, held: false, goal: 0 });
  const stops = useRef(stopsFor(1));

  /** Scroll offset to story position, section by section, so any layout height works. */
  const storyAt = useCallback((y: number) => {
    let s = 0;
    for (const b of BEATS) { const e = document.getElementById(b.id); if (!e?.offsetHeight) continue; const f = (y - e.offsetTop) / Math.max(1, e.offsetHeight); if (f < 0) break; s = START[b.id] + Math.min(1, f) * b.len; }
    return s;
  }, []);
  /** The way back. Only exact in room mode, where every section is as tall as its beat. */
  const scrollOf = useCallback((s: number) => {
    const b = [...BEATS].reverse().find((q) => s >= START[q.id]) ?? BEATS[0], e = document.getElementById(b.id)!;
    return e.offsetTop + ((s - START[b.id]) / b.len) * e.offsetHeight;
  }, []);
  const stop = useCallback(() => { cancelAnimationFrame(motion.current.raf); motion.current.busy = false; }, []);
  /** Moves the page softly. Any input stops it, except while rewinding. */
  const glide = useCallback((to: number, sec?: number, done?: () => void) => {
    stop(); const m = motion.current, from = scrollY, d = to - from, ms = 1000 * (sec ?? Math.min(1.9, Math.max(0.5, 0.35 + (Math.abs(d) / innerHeight) * 0.9))); let t0 = 0; m.busy = true; m.goal = storyAt(to);
    const run = (t: number) => { t0 ||= t; const k = Math.min(1, (t - t0) / ms), e = k * k * (3 - 2 * k); scrollTo({ top: from + d * e, behavior: "instant" }); if (k < 1) m.raf = requestAnimationFrame(run); else { m.busy = false; done?.(); } };
    m.raf = requestAnimationFrame(run);
  }, [stop, storyAt]);
  const go = useCallback((id: BeatId, smooth = true, tape?: number) => {
    const e = document.getElementById(id); if (!e) return; const m = document.documentElement.dataset.mode;
    const y = id === "home" ? 0 : Math.max(0, m === "room" ? scrollOf(tape === undefined ? START[id] + (LAND[id] ?? 0) : START.projects + tape * TAPE.len + 1.0) : e.offsetTop - 56);
    if (smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches) glide(y); else { stop(); scrollTo({ top: y, behavior: "instant" }); }
  }, [glide, scrollOf, stop]);

  // pick up the mode chosen before paint, follow scroll, keep the address in step
  useEffect(() => {
    const root = document.documentElement, m = (root.dataset.mode as Mode) || "text", mo = motion.current; modeRef.current = m; setMode(m); setCanRoom(root.dataset.gl === "1");
    const hash = location.hash.slice(1) as BeatId; if (hash && hash in START) requestAnimationFrame(() => go(hash, false));
    let raf = 0, timer = 0, lastY = scrollY, dir = 1, cur = "home", kept = 0, keptIn = "";
    // touch screens: one screen of story keeps its height while the browser's bars come and go
    const main = document.querySelector("main")!, touch = matchMedia("(pointer: coarse)").matches; let wide = 0;
    const fit = () => { if (touch && innerWidth !== wide) { wide = innerWidth; main.style.setProperty("--vh", `${innerHeight}px`); } }, sized = () => { fit(); on(); }; fit();
    // Nothing here may write a style on the root: that would restyle the whole page on every frame.
    const tick = () => {
      raf = 0; let s = storyAt(scrollY); const size = `${modeRef.current}${document.getElementById("home")!.offsetHeight}`;
      // the phone was turned or the window resized: the page has another height now, so go back to the same place in the story
      if (size !== keptIn && keptIn.startsWith("room") && size.startsWith("room")) { const moving = mo.busy, goal = mo.goal; s = kept; scrollTo({ top: scrollOf(s), behavior: "instant" }); if (moving && !mo.locked) glide(scrollOf(goal)); }
      keptIn = size; kept = s; if (progress.current) progress.current.style.transform = `scaleX(${(s / TOTAL).toFixed(4)})`; room.current?.setStory(s);
      let c = "home"; for (const b of BEATS) if (s >= START[b.id] - 0.02) c = b.id;
      // history.state carries Next's own marker, which keeps this from re-rendering the router
      if (c !== cur) { cur = c; setActive(c); history.replaceState(history.state, "", (MENU as readonly string[]).includes(c) ? `#${c}` : location.pathname); }
      const at = s < 0.9 ? "start" : s > START.end + 0.7 ? "end" : "mid"; if (root.dataset.at !== at) root.dataset.at = at;
    };
    /** The visitor let go between two resting places: finish the move in the direction they were going. */
    const settle = () => {
      if (modeRef.current !== "room" || mo.busy || mo.locked || mo.held || root.classList.contains("lock")) return; const s = storyAt(scrollY);
      for (let i = 0; i < RESTS.length - 1; i++) { const a = RESTS[i][1], b = RESTS[i + 1][0]; if (s > a + 0.01 && s < b - 0.01) { glide(scrollOf(dir > 0 ? b : a)); return; } }
    };
    const arm = () => { clearTimeout(timer); timer = window.setTimeout(settle, 140); };
    const on = () => { if (!mo.busy && scrollY !== lastY) dir = Math.sign(scrollY - lastY); lastY = scrollY; if (!raf) raf = requestAnimationFrame(tick); arm(); };
    /** Fingers: one swipe, one stop. The page follows a little, then goes on or springs back. Free scrolling ran past projects or stopped half way. */
    const swipes = (e: Event) => modeRef.current === "room" && !!root.dataset.ready && !root.classList.contains("lock") && !mo.locked && (visualViewport?.scale ?? 1) < 1.05 && (e.type.startsWith("touch") || (e as PointerEvent).pointerType === "touch") && !(e.target as HTMLElement).closest?.(".panel");
    let swipe: { x: number; y: number; t: number; from: number; at: number; on: boolean } | null = null, mine = false;
    const finger = (e: TouchEvent) => {
      const q = e.changedTouches[0];
      if (e.type === "touchstart") { mine = swipes(e) && e.touches.length === 1; swipe = mine ? { x: q.clientX, y: q.clientY, t: e.timeStamp, from: scrollY, at: mo.busy ? mo.goal : storyAt(scrollY), on: false } : null; return; }
      if (mine && e.type === "touchmove" && e.cancelable) e.preventDefault(); // the browser would scroll too, and slide its bars in and out
      if (!swipe) return; const dy = swipe.y - q.clientY, dx = Math.abs(swipe.x - q.clientX);
      if (e.type === "touchmove") {
        if (!swipe.on) { if (Math.hypot(dx, dy) < 10) return; if (dx > Math.abs(dy)) { swipe = null; return; } swipe.on = true; stop(); swipe.from = scrollY; }
        const lim = innerHeight * 0.28; scrollTo({ top: swipe.from + lim * Math.tanh((dy * 0.6) / lim), behavior: "instant" }); return;
      }
      const w = swipe; swipe = null; if (!w.on) return; const far = e.type === "touchend" && Math.abs(dy) > (e.timeStamp - w.t < 250 ? 24 : 60), all = stops.current;
      const to = !far ? w.at : dy > 0 ? all.find((s) => s > w.at + 0.06) ?? TOTAL : all.findLast((s) => s < w.at - 0.06) ?? 0; glide(scrollOf(to), far ? Math.min(2.2, 0.5 + 0.3 * Math.abs(to - w.at)) : 0.3);
    };
    const fingers = ["touchstart", "touchmove", "touchend", "touchcancel"] as const; fingers.forEach((n) => addEventListener(n, finger, { passive: false }));
    const input = (e: Event) => {
      if (mo.locked) { if (e.type === "keydown") e.preventDefault(); return; } if (mo.busy && !swipes(e)) stop();
      if (e.type === "pointerdown" || e.type === "touchstart") mo.held = true; else if (e.type === "pointerup" || e.type === "touchend" || e.type === "touchcancel" || e.type === "dragend") mo.held = false; arm();
    };
    const inputs = ["wheel", "touchstart", "touchend", "touchcancel", "keydown", "pointerdown", "pointerup", "dragend"];
    addEventListener("scroll", on, { passive: true }); addEventListener("resize", sized); inputs.forEach((n) => addEventListener(n, input, { passive: n !== "keydown", capture: true })); tick(); arm();
    return () => { removeEventListener("scroll", on); removeEventListener("resize", sized); fingers.forEach((n) => removeEventListener(n, finger)); inputs.forEach((n) => removeEventListener(n, input, { capture: true })); cancelAnimationFrame(raf); clearTimeout(timer); stop(); };
  }, [glide, go, scrollOf, stop, storyAt]);

  // Build the room once the page itself is up. The text view only pauses it, so coming back is quick.
  useEffect(() => {
    const root = document.documentElement; modeRef.current = mode; if (!canvas.current) return;
    const open = (on: boolean) => { setReady(on); if (on) root.dataset.ready = "1"; else delete root.dataset.ready; };
    if (mode === "text") { room.current?.setPaused(true); return; }
    if (room.current) { // back from the text view: the loader covers the canvas until it has drawn again
      open(false); load.current!.style.transform = "scaleX(1)"; room.current.setPaused(false); room.current.setStory(storyAt(scrollY), true);
      const id = window.setTimeout(() => open(true), 500); return () => clearTimeout(id);
    }
    if (building.current) return;
    const text = () => { root.dataset.mode = "text"; setCanRoom(false); setMode("text"); };
    const start = async () => {
      building.current = true;
      try {
        const r = await openRoom(canvas.current!, {
          locale: localeRef.current, font: "VT323",
          onProgress: (p) => { if (load.current) load.current.style.transform = `scaleX(${p})`; },
          onExplore: (view) => { const on = view !== null; setExplore(on); root.classList.toggle("lock", on); if (on) track("window_open", { window_id: view === "screen" ? "computer" : view }); },
          onRadio: pressRadio,
          onPages: (n) => { stops.current = stopsFor(n); },
          onNav: (id, tape) => go(id, true, tape),
          onLink: (url) => { track("link_click", { url, label: "crt" }); const a = document.createElement("a"); a.href = url; if (!url.startsWith("mailto:")) { a.target = "_blank"; a.rel = "noopener noreferrer"; } a.click(); },
          onLost: () => { room.current?.dispose(); room.current = null; root.classList.remove("lock"); setExplore(false); text(); },
        });
        if (gone.current) { r.dispose(); return; } room.current = r; r.setLocale(localeRef.current); r.setStory(storyAt(scrollY), true); open(true); if (modeRef.current === "text") r.setPaused(true);
      } catch (e) { console.error("[room]", e); if (!gone.current) text(); }
      building.current = false;
    };
    const id = window.setTimeout(start, 60); return () => clearTimeout(id);
  }, [mode === "text", go, storyAt, pressRadio]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!isSecureContext || typeof DeviceOrientationEvent === "undefined" || !matchMedia("(pointer: coarse)").matches) return;
    if (!("requestPermission" in DeviceOrientationEvent)) { setGyro("on"); return; }
    // iPhones only ask after a tap. A visitor who agreed before is not asked again, and needs no button.
    setGyro("ask"); (DeviceOrientationEvent as unknown as { requestPermission(): Promise<string> }).requestPermission().then((a) => { if (a === "granted") setGyro("on"); }, () => {});
  }, []);
  const askGyro = () => { (DeviceOrientationEvent as unknown as { requestPermission(): Promise<string> }).requestPermission().then((a) => setGyro(a === "granted" ? "on" : "none"), () => setGyro("none")); };
  useEffect(() => {
    if (gyro !== "on" || active !== "end" || mode === "text") return; let last: number | null = null; const rad = Math.PI / 180;
    /** Compass direction of the back of the phone. Only its changes count, so it does not matter where the visitor sits. */
    const on = (e: DeviceOrientationEvent) => {
      if (e.alpha === null || e.beta === null || e.gamma === null) return; const a = e.alpha * rad, b = e.beta * rad, g = e.gamma * rad;
      const x = -Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g), y = -Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g); if (Math.hypot(x, y) < 0.2) { last = null; return; } // lying flat: no direction
      const now = Math.atan2(x, y); if (last !== null) { const d = Math.atan2(Math.sin(now - last), Math.cos(now - last)); if (Math.abs(d) < 0.5) room.current?.turn(d * 0.7); } last = now;
    };
    addEventListener("deviceorientation", on); return () => removeEventListener("deviceorientation", on);
  }, [gyro, active, mode]);
  useEffect(() => { gone.current = false; return () => { gone.current = true; room.current?.dispose(); room.current = null; delete document.documentElement.dataset.ready; }; }, []);

  useEffect(() => { localeRef.current = locale; document.documentElement.lang = locale; room.current?.setLocale(locale); }, [locale]);

  const label = radio.on ? `${radio.track.title} - ${radio.track.artist}`.toUpperCase() : "";
  useEffect(() => { room.current?.setRadio(label ? { label, levels } : null); if (label) track("radio_play", { track: label }); }, [label, levels, ready]);

  const toggleText = () => { room.current?.setExplore(null); const next: Mode = mode === "text" ? "room" : "text"; const at = next === "text" ? "home" : (active as BeatId); delete document.documentElement.dataset.ready; document.documentElement.dataset.mode = next; modeRef.current = next; setMode(next); go(at, false); };

  const rewind = () => {
    const r = room.current, root = document.documentElement; if (!r || !ready || mode === "text" || matchMedia("(prefers-reduced-motion: reduce)").matches) { go("home"); return; }
    const m = motion.current; m.locked = true; r.setRewind(true); root.classList.add("rewinding"); setRewinding(true);
    glide(0, 2.6, () => { r.setStory(0, true); r.setRewind(false); m.locked = false; root.classList.remove("rewinding"); setRewinding(false); });
  };

  const setWin = (id: "home" | "end", s: WinState) => { setWins((w) => ({ ...w, [id]: s })); requestAnimationFrame(() => document.querySelector<HTMLElement>(s === "open" ? `#${id} .win-bar button` : s === "min" ? `#tab-${id}` : ".logo")?.focus({ preventScroll: true })); };
  const ctl = (id: "home" | "end") => ({ min: t.min, close: t.close, state: mode === "text" ? "open" as const : wins[id], set: (s: WinState) => setWin(id, s) });
  /** The logo brings a closed window back where you are, otherwise it leads to the start. */
  const logo = () => { const id = document.documentElement.dataset.at === "end" ? "end" : "home"; if (mode !== "text" && wins[id] !== "open") { setWin(id, "open"); if (id === "end" || active === "home") return; } go("home"); };

  const project = (p: Project, i: number) => (
    <Win key={i} id={`p-${i}`} title={`${t.win.projects}  ${i + 1}/${P.projects.length}`}>
      <h3 id={`p-${i}`}>{p.name} <small>{p.year}</small></h3>
      <p>{p.text}</p>
      {p.stack && <p className="stack">{p.stack}</p>}
      {(p.demo || p.code) && <p className="links">{p.demo && <Ext className="btn" href={p.demo}>{t.demo} ↗</Ext>}{p.code && <Ext className={p.demo ? "btn ghost" : "btn"} href={p.code}>{t.code}</Ext>}</p>}
    </Win>
  );

  return (
    <>
      <a className="skip" href="#about" onClick={(e) => { e.preventDefault(); if (mode !== "text") toggleText(); requestAnimationFrame(() => { go("about", false); document.getElementById("h-about")?.focus(); }); }}>{t.skip}</a>
      {/* bends each line of the interface by a pixel or so, like a tired tube */}
      <svg className="defs" aria-hidden="true"><filter id="warp" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0 0.09" numOctaves="2" seed="7" /><feColorMatrix values="1 0 0 0 0  0 0 0 0 .5  0 0 0 0 0  0 0 0 0 1" result="n" /><feDisplacementMap in="SourceGraphic" in2="n" scale="1.4" xChannelSelector="R" yChannelSelector="G" /></filter></svg>
      <div className="stage" aria-hidden="true">
        <canvas ref={canvas} />
        <div className="loader"><p>{t.loading}</p><div className="load"><i ref={load} /></div></div>
      </div>

      <header className="bar" data-ui>
        <div className="bar-in">
          <a href="#home" className="logo" onClick={(e) => { e.preventDefault(); logo(); }}>{OWNER.osName.startsWith(INI) ? INI : OWNER.osName}<span>{OWNER.osName.startsWith(INI) && OWNER.osName.slice(INI.length)} 97</span></a>
          <nav aria-label={t.menu}>{MENU.map((id) => <a key={id} href={`#${id}`} aria-current={active === id ? "true" : undefined} onClick={(e) => { e.preventDefault(); go(id); }}>{t.nav[id]}</a>)}</nav>
          {explore ? <button className="mode leave" title={t.exploreTip} onClick={() => room.current?.setExplore(null)}>{t.exit}<span className="esc"> (Esc)</span></button> : canRoom && <button className="mode" onClick={toggleText}>{mode === "text" ? t.roomView : t.textView}</button>}
          {LOCALES.length > 1 && <div className="lang" role="group" aria-label={t.lang}>{LOCALES.map((l) => <button key={l} aria-pressed={locale === l} onClick={() => setLocale(l)}>{l.toUpperCase()}</button>)}</div>}
        </div>
        <i className="tape" ref={progress} aria-hidden="true" />
      </header>

      <main>
        <section id="home" style={beatStyle("home")}>
          <div className="hero" data-ui>
            <Win title={EXE} id="h-home" ctl={ctl("home")}>
              <div><h1 id="h-home">{OWNER.name}</h1><p className="role">{P.role}</p></div>
              <div><p className="lede">{P.intro}</p><p className="place">{P.place}</p></div>
              <p className="links">{LINKS.map((l, i) => <Ext key={l.id} className={i ? "btn ghost" : "btn"} href={l.url}>{l.id === "email" ? t.email : LABEL[l.id]}</Ext>)}</p>
            </Win>
          </div>
          <p className="hint" aria-hidden="true">{t.scroll} <i>▼</i></p>
        </section>

        <section id="boot" style={beatStyle("boot")} aria-hidden="true" />

        <section id="about" style={beatStyle("about")}>
          <div className="panel" data-ui>
            <h2 id="h-about" tabIndex={-1}>{t.nav.about}</h2>
            {P.about.map((s, i) => (
              <Win key={i} id={`a-${i}`} title={t.win.about}>
                <h3 id={`a-${i}`}>{s.title}</h3>
                {s.list ? <ul>{s.body.map((b) => <li key={b}>{b}</li>)}</ul> : s.body.map((b) => <p key={b}>{b}</p>)}
              </Win>
            ))}
          </div>
        </section>

        <section id="projects" style={beatStyle("projects")}>
          <div className="panel" data-ui>
            <h2 id="h-projects">{t.nav.projects}</h2>
            {P.projects.map(project)}
            {P.more && <p className="more"><Ext href={P.more.url}>{P.more.label} ↗</Ext></p>}
          </div>
        </section>

        <section id="skills" style={beatStyle("skills")}>
          <div className="panel" data-ui>
            <h2 id="h-skills">{t.nav.skills}</h2>
            <Win title={t.win.skills} id="h-skills"><dl>{P.skills.map((s) => <div key={s.title}><dt>{s.title}</dt><dd>{s.items}</dd></div>)}</dl></Win>
          </div>
        </section>

        <section id="contact" style={beatStyle("contact")}>
          <div className="panel" data-ui>
            <h2 id="h-contact">{t.nav.contact}</h2>
            <Win title={t.win.contact} id="h-contact"><ul className="contact">{LINKS.map((l) => <li key={l.id}><Ext href={l.url}><small>{l.id === "email" ? t.email : LABEL[l.id]}</small>{l.text}</Ext></li>)}</ul></Win>
          </div>
        </section>

        <section id="end" style={beatStyle("end")}>
          <div className="outro" data-ui>
            <Win title={t.endWin} id="h-end" ctl={ctl("end")}>
              <div><h2 id="h-end">{t.endTitle}</h2><p className="warm">{P.ending}</p>{mode !== "text" && gyro !== "none" && <p className="turn">{t.turn}</p>}</div>
              <div>{mode !== "text" && POSTER.credit && <p className="ps">{t.photo}: <Ext href={POSTER.credit.url}>{POSTER.credit.text}</Ext></p>}</div>
              <p className="links">{mail && <Ext className="btn" href={mail.url}>{t.mail}</Ext>}{mode !== "text" && gyro === "ask" && <button className="btn ghost" onClick={askGyro}>{t.look}</button>}{mode !== "text" && <button className="btn ghost use" onClick={() => room.current?.setExplore("screen")}>{t.use}</button>}<button className="btn ghost" onClick={rewind}><b className="rw" aria-hidden="true" />{t.top}</button></p>
            </Win>
          </div>
        </section>
        <div className="tail" aria-hidden="true" />
      </main>

      {mode !== "text" && (["home", "end"] as const).map((id) => wins[id] === "min" && <button key={id} id={`tab-${id}`} className={`tab tab-${id}`} data-ui onClick={() => setWin(id, "open")}>{id === "home" ? EXE : t.endWin}</button>)}
      {radio.on && (
        <aside className="air" data-ui aria-label={t.radio}>
          <p>{radio.track.url ? <Ext href={radio.track.url}>{radio.track.title}</Ext> : radio.track.title} {radio.track.artist}{radio.track.license && <small><Ext href={radio.track.license.url}>{radio.track.license.text}</Ext></small>}</p>
          <button aria-pressed={radio.muted} onClick={radio.mute}>{radio.muted ? t.unmute : t.mute}</button><button onClick={radio.next}>{t.next}</button><button aria-label={t.stop} onClick={radio.stop}>×</button>
        </aside>
      )}
      {rewinding && <Snow />}
      <footer className="foot" suppressHydrationWarning>© {new Date().getFullYear()} {OWNER.name} · {t.rights}</footer>
    </>
  );
}

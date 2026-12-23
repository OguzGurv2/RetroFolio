import { useCallback, useEffect, useRef, useState } from "react";
import { TRACKS } from "@/_config/room";

const BARS = 18, VOLUME = 0.22;

/** The boombox. Nothing is loaded until somebody switches it on. */
export function useRadio() {
  const [on, setOn] = useState(false), [i, setI] = useState(0), [muted, setMuted] = useState(false);
  const r = useRef<{ audio: HTMLAudioElement; ctx: AudioContext; an: AnalyserNode; vol: GainNode; bins: Uint8Array<ArrayBuffer>; i: number; fails: number } | null>(null);

  const play = useCallback((n: number) => {
    let q = r.current;
    if (!q) {
      const audio = new Audio(), ctx = new AudioContext(), an = ctx.createAnalyser(), vol = ctx.createGain();
      an.fftSize = 2048; an.smoothingTimeConstant = 0.72; vol.gain.value = VOLUME; ctx.createMediaElementSource(audio).connect(an).connect(vol).connect(ctx.destination); // the volume sits behind the meter, so a muted tape still dances
      q = r.current = { audio, ctx, an, vol, bins: new Uint8Array(an.frequencyBinCount), i: -1, fails: 0 };
      audio.onended = () => play(r.current!.i + 1); audio.onplaying = () => { r.current!.fails = 0; };
      audio.onerror = () => { const q = r.current!; if (audio.paused) q.i = -1; else if (++q.fails < TRACKS.length) play(q.i + 1); else { q.i = -1; q.fails = 0; audio.pause(); setOn(false); } }; // i = -1: load again on the next press
    }
    n %= TRACKS.length; if (q.i !== n) { q.i = n; q.audio.src = `/music/${TRACKS[n].file}`; }
    void q.ctx.resume(); setI(n); setOn(true);
    q.audio.play().catch((e: DOMException) => { if (e.name === "NotAllowedError") setOn(false); }); // a missing file arrives at onerror
  }, []);
  const stop = useCallback(() => { r.current?.audio.pause(); setOn(false); }, []);
  const next = useCallback(() => play((r.current?.i ?? -1) + 1), [play]);
  const toggle = useCallback(() => { const q = r.current; if (q && !q.audio.paused) stop(); else play(Math.max(0, q?.i ?? 0)); }, [play, stop]);
  const mute = useCallback(() => setMuted((m) => !m), []);
  useEffect(() => { const q = r.current; q?.vol.gain.setTargetAtTime(muted ? 0 : VOLUME, q.ctx.currentTime, 0.03); }, [muted, on]);
  useEffect(() => () => { const q = r.current; if (q) { q.audio.onerror = null; q.audio.pause(); q.audio.removeAttribute("src"); void q.ctx.close(); r.current = null; } }, []);

  /** Loudness of each bar on the front of the boombox, 0 to 1, low notes left. */
  const levels = useCallback((out: Float32Array) => {
    const q = r.current; if (!q) { out.fill(0); return; } q.an.getByteFrequencyData(q.bins); const hz = q.ctx.sampleRate / q.an.fftSize, edge = (b: number) => (45 * Math.pow(250, b / BARS)) / hz;
    for (let b = 0; b < BARS; b++) { const a = Math.floor(edge(b)), z = Math.max(a + 1, Math.floor(edge(b + 1))); let m = 0; for (let k = a; k < z; k++) m = Math.max(m, q.bins[k]); out[b] = Math.min(1, Math.max(0, (m / 255 - 0.34 + b * 0.008) / 0.52)); }
  }, []);
  return { on, muted, track: TRACKS[i], toggle, stop, next, mute, levels };
}

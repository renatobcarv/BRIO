"use client";
// Efeitos do NOEMA: sons sintetizados na hora (Web Audio, sem arquivos) e um barramento de eventos para o palco
// reagir (dobra de luz nas transições, explosão de partículas no clique). Respeita "movimento reduzido" e o botão de som.

type Fx = "warp" | "burst" | "success" | "theme";
const KEY = "noema-sound", AMB = "noema-ambient";
let ctx: AudioContext | null = null, master: GainNode | null = null, amb: { stop: () => void } | null = null;

const read = (k: string, d: boolean) => { try { const v = localStorage.getItem(k); return v == null ? d : v === "1"; } catch { return d; } };
const write = (k: string, v: boolean) => { try { localStorage.setItem(k, v ? "1" : "0"); } catch {} };
export const soundOn = () => read(KEY, true);
export const ambientOn = () => read(AMB, false);

function ac() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C(); master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

/** Um tom curto com envelope suave. */
function tone(freq: number, dur: number, { type = "sine" as OscillatorType, vol = 0.08, at = 0, glide = 0 } = {}) {
  const c = ac(); if (!c || !master) return;
  const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
}

/** Ruído filtrado: o "sopro" das transições. */
function whoosh(dur = 0.7, vol = 0.12) {
  const c = ac(); if (!c || !master) return;
  const n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / n);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
  f.type = "bandpass"; f.Q.value = 1.2; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3200, t + dur * 0.7);
  g.gain.value = vol; s.buffer = b; s.connect(f).connect(g).connect(master); s.start();
}

let lastHover = 0;
export const sfx = {
  hover() { const n = performance.now(); if (!soundOn() || n - lastHover < 70) return; lastHover = n; tone(1800, 0.05, { vol: 0.018, type: "triangle" }); },
  click() { if (!soundOn()) return; tone(660, 0.09, { vol: 0.06, type: "triangle" }); tone(990, 0.12, { vol: 0.035, at: 0.03 }); },
  step() { if (!soundOn()) return; whoosh(0.8, 0.1); [392, 523.25, 659.25].forEach((f, i) => tone(f, 0.6, { vol: 0.035, at: 0.18 + i * 0.07 })); },
  success() { if (!soundOn()) return; [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.9, { vol: 0.05, at: i * 0.11 })); tone(2093, 1.4, { vol: 0.015, at: 0.45 }); },
  error() { if (!soundOn()) return; tone(220, 0.25, { vol: 0.05, type: "sawtooth", glide: 160 }); },
};

/** Trilha ambiente: um acorde lento de três vozes com leve oscilação, bem baixo. */
export function setAmbient(on: boolean) {
  write(AMB, on);
  if (!on) { amb?.stop(); amb = null; return; }
  const c = ac(); if (!c || !master || amb) return;
  const out = c.createGain(); out.gain.setValueAtTime(0, c.currentTime); out.gain.linearRampToValueAtTime(0.05, c.currentTime + 3);
  const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900; lp.connect(out).connect(master);
  const nodes = [110, 164.81, 220, 277.18].map((f, i) => {
    const o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain();
    o.type = i % 2 ? "triangle" : "sine"; o.frequency.value = f; o.detune.value = (i - 1.5) * 4;
    lfo.frequency.value = 0.05 + i * 0.03; lg.gain.value = 3; lfo.connect(lg).connect(o.detune);
    o.connect(lp); o.start(); lfo.start(); return [o, lfo];
  }).flat();
  amb = { stop: () => { const t = c.currentTime; out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(0, t + 1.2); setTimeout(() => nodes.forEach((n) => n.stop()), 1300); } };
}
export function setSound(on: boolean) { write(KEY, on); if (!on) setAmbient(false); }

/** Avisa o palco: dobra de luz, explosão de partículas, celebração. */
export function fx(kind: Fx, x?: number, y?: number, theme?: string) { if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("noema:fx", { detail: { kind, x, y, theme } })); }

"use client";
// Efeitos sonoros sintetizados com Web Audio: sem arquivos, sem licença, leves. Respeita o "silenciar" do jogador.
type Kind = "hit" | "crit" | "hurt" | "block" | "heal" | "miss" | "defeat" | "victory" | "loss" | "loot" | "click" | "step" | "charge" | "gold";

let ctx: AudioContext | null = null;
const KEY = "brio-sfx-off";
export const sfxOff = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
export const setSfxOff = (off: boolean) => { try { localStorage.setItem(KEY, off ? "1" : "0"); } catch { /* sem storage */ } };

function ac() {
  if (typeof window === "undefined") return null;
  ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}
/** Tom com envelope rápido. */
function tone(c: AudioContext, f0: number, f1: number, dur: number, type: OscillatorType, gain: number, at = 0) {
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
}
/** Ruído filtrado: impacto, poeira, passos. */
function noise(c: AudioContext, dur: number, freq: number, gain: number, at = 0) {
  const len = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at;
  f.type = "lowpass"; f.frequency.value = freq; g.gain.value = gain;
  src.buffer = buf; src.connect(f).connect(g).connect(c.destination); src.start(t);
}

export function sfx(kind: Kind) {
  if (sfxOff()) return;
  const c = ac(); if (!c) return;
  switch (kind) {
    case "hit": noise(c, 0.12, 1800, 0.5); tone(c, 180, 60, 0.12, "triangle", 0.35); break;
    case "crit": noise(c, 0.2, 3200, 0.7); tone(c, 260, 50, 0.25, "sawtooth", 0.3); tone(c, 880, 440, 0.15, "square", 0.08, 0.02); break;
    case "hurt": noise(c, 0.15, 900, 0.45); tone(c, 140, 70, 0.18, "sine", 0.4); break;
    case "block": tone(c, 520, 480, 0.08, "square", 0.12); tone(c, 1040, 900, 0.12, "triangle", 0.1, 0.01); break;
    case "heal": [523, 659, 784].forEach((f, i) => tone(c, f, f * 1.01, 0.22, "sine", 0.12, i * 0.07)); break;
    case "miss": tone(c, 900, 300, 0.18, "sine", 0.08); break;
    case "charge": tone(c, 90, 220, 0.6, "sawtooth", 0.08); break;
    case "defeat": tone(c, 300, 80, 0.5, "triangle", 0.25); noise(c, 0.4, 500, 0.3, 0.05); break;
    case "victory": [392, 523, 659, 784].forEach((f, i) => tone(c, f, f, 0.28, "triangle", 0.16, i * 0.12)); break;
    case "loss": [330, 262, 196].forEach((f, i) => tone(c, f, f * 0.98, 0.35, "sine", 0.14, i * 0.18)); break;
    case "loot": [784, 988, 1319, 1568].forEach((f, i) => tone(c, f, f, 0.18, "sine", 0.1, i * 0.06)); break;
    case "gold": [1319, 1760].forEach((f, i) => tone(c, f, f, 0.1, "square", 0.05, i * 0.05)); break;
    case "click": tone(c, 660, 640, 0.04, "square", 0.04); break;
    case "step": noise(c, 0.08, 400, 0.25); break;
  }
}

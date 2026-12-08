"use client";
// Sons do Recanto, sintetizados na hora (Web Audio, sem arquivos): água caindo no poço, pássaros de dia,
// grilos à noite, e um sino suave para momentos concluídos. Tudo baixo e desligado até a pessoa pedir.
import type { Period } from "./scene";

const KEY = "recanto-natureza";
let ctx: AudioContext | null = null, out: GainNode | null = null, stop: (() => void) | null = null;
const read = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
const write = (v: boolean) => { try { localStorage.setItem(KEY, v ? "1" : "0"); } catch {} };
export const natureOn = read;

function ac() {
  if (typeof window === "undefined") return null;
  if (!ctx) { const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!C) return null; ctx = new C(); out = ctx.createGain(); out.gain.value = 0.6; out.connect(ctx.destination); }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}
function noise(c: AudioContext, sec = 4) { const n = c.sampleRate * sec, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = w * 0.6 + last * 3; } const s = c.createBufferSource(); s.buffer = b; s.loop = true; return s; }

/** Sino suave (dois parciais), para um passo concluído. */
export function chime() {
  const c = ac(); if (!c || !out) return;
  [[880, 0.05], [1320, 0.025], [1760, 0.012]].forEach(([f, v], i) => { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * 0.02; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2); o.connect(g).connect(out!); o.start(t); o.stop(t + 2.3); });
}

export function setNature(on: boolean, period: Period = "dia") {
  write(on);
  stop?.(); stop = null;
  if (!on) return;
  const c = ac(); if (!c || !out) return;
  const bus = c.createGain(); bus.gain.setValueAtTime(0, c.currentTime); bus.gain.linearRampToValueAtTime(1, c.currentTime + 2.5); bus.connect(out);
  // Água: ruído rosado em duas faixas (queda grave + respingo agudo) com leve ondulação.
  const w = noise(c), lp = c.createBiquadFilter(), hp = c.createBiquadFilter(), gw = c.createGain(), gs = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
  lp.type = "lowpass"; lp.frequency.value = 700; hp.type = "bandpass"; hp.frequency.value = 3200; hp.Q.value = 0.6;
  gw.gain.value = 0.11; gs.gain.value = 0.025; lfo.frequency.value = 0.13; lg.gain.value = 0.03; lfo.connect(lg).connect(gw.gain);
  w.connect(lp).connect(gw).connect(bus); w.connect(hp).connect(gs).connect(bus); w.start(); lfo.start();
  const timers: number[] = [];
  const night = period === "noite";
  // Pássaros (dia) ou grilos (noite), em momentos aleatórios.
  const call = () => {
    const t = c.currentTime;
    if (night) {
      for (let k = 0; k < 3; k++) { const o = c.createOscillator(), g = c.createGain(), s = t + k * 0.09; o.frequency.value = 4300 + Math.random() * 200; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.012, s + 0.01); g.gain.linearRampToValueAtTime(0, s + 0.05); o.connect(g).connect(bus); o.start(s); o.stop(s + 0.06); }
    } else {
      const base = 2200 + Math.random() * 1800, notes = 2 + Math.floor(Math.random() * 4);
      for (let k = 0; k < notes; k++) { const o = c.createOscillator(), g = c.createGain(), s = t + k * (0.12 + Math.random() * 0.08), f = base * (0.9 + Math.random() * 0.3);
        o.type = "sine"; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(f * (Math.random() > 0.5 ? 1.35 : 0.75), s + 0.09);
        g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.018, s + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.12); o.connect(g).connect(bus); o.start(s); o.stop(s + 0.14); }
    }
    timers.push(window.setTimeout(call, (night ? 700 : 2500) + Math.random() * (night ? 1500 : 6000)));
  };
  timers.push(window.setTimeout(call, 1500));
  stop = () => { timers.forEach(clearTimeout); const t = c.currentTime; bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(bus.gain.value, t); bus.gain.linearRampToValueAtTime(0, t + 1); setTimeout(() => { try { w.stop(); lfo.stop(); } catch {} bus.disconnect(); }, 1100); };
}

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

// ── Trilha do chefe: sintetizada na hora (bumbo, caixa, baixo ostinato, tema em ré menor). A fase 2 acelera e ganha arpejo. ──
let music: { timer: ReturnType<typeof setInterval>; out: GainNode; next: number; step: number; phase: 1 | 2; root: number; theme: (number | null)[]; bass: number[]; bpm: number } | null = null;
const BASS = [0, 0, 3, 0, -2, 0, -5, 0]; // em semitons a partir da tônica (ré)
const THEME = [12, null, 10, 12, 15, null, 13, 12, 10, null, 8, 10, 7, null, null, null] as (number | null)[];
const ARP = [12, 15, 19, 24, 19, 15];
/** Tema de cada chefe: [melodia de 16 passos, baixo de 8, andamento]. */
const _ = null;
const THEMES: Record<number, [(number | null)[], number[], number]> = {
  1: [[12, _, _, 10, 12, _, _, _, 7, _, _, 8, 7, _, _, _], [0, 0, 0, 0, -5, -5, -2, -2], 108], // Golem: pesado e lento
  2: [[12, 15, 17, _, 15, 12, _, 10, 12, _, 15, _, 19, 17, 15, _], [0, 0, 3, 0, 5, 3, 0, -2], 132], // Alfa: uivo e corrida
  3: [[12, 12, _, 15, 12, 12, _, 17, 15, _, 12, _, 10, _, 12, _], [0, 0, 0, 3, 0, 0, -2, -2], 128], // Javali: investida
  4: [[12, _, 13, _, 12, _, 10, _, 8, _, 7, _, 8, _, _, _], [0, _ as unknown as number, 1, 0, -1, 0, 1, 0].map((x) => x ?? 0), 116], // Serpe: cromática
  5: [[7, _, 10, 12, _, 10, 7, _, 5, _, 7, _, 3, _, _, _], [0, 0, -2, -2, -4, -4, -2, -2], 112], // Rei do Rio: maré
  6: [[19, _, 17, 15, 17, _, 19, 22, 24, _, 22, 19, 17, _, _, _], [0, 5, 7, 5, 0, 5, 3, 2], 138], // Grifo: voo
  7: [[12, 12, 10, 12, 15, 15, 13, 12, 10, 10, 8, 10, 7, _, 7, _], [0, 0, 0, 0, 3, 3, 1, 1], 124], // Titã/Juggernaut: martelo
  8: [[12, _, 15, _, 19, _, 24, _, 22, _, 19, _, 15, 17, 15, _], [0, 0, -4, -4, -2, -2, -5, -5], 120], // Guardião: solene
  9: [[19, _, _, 17, 15, _, _, _, 12, _, 15, _, 17, _, _, _], [0, 0, -5, -5, -3, -3, -7, -7], 100], // Urso: gelo, lento e largo
  10: [[12, 13, 12, _, 10, _, 12, 13, 15, _, 13, _, 12, _, _, _], [0, 1, 0, -2, 0, 1, 0, -1], 118], // Sapo: pântano, sinuoso
  11: [[12, _, 13, 16, 17, _, 16, 13, 12, _, 10, 12, 13, _, _, _], [0, 0, 1, 1, 0, 0, -2, -2], 126], // Escorpião: escala do deserto
  12: [[12, 12, 15, 12, 17, 15, 12, 10, 12, 12, 15, 19, 17, 15, 12, _], [0, 0, 0, 3, 0, 0, 5, 3], 146], // Draco: erupção
};
const hz = (semi: number, root: number) => 73.42 * Math.pow(2, (semi + root) / 12); // ré2

function voice(c: AudioContext, out: AudioNode, f: number, t: number, dur: number, type: OscillatorType, gain: number, cutoff = 0) {
  const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  if (cutoff) { const fl = c.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = cutoff; o.connect(fl).connect(g); } else o.connect(g);
  g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function drum(c: AudioContext, out: AudioNode, t: number, kind: "kick" | "snare" | "hat" | "taiko") {
  if (kind === "kick" || kind === "taiko") {
    const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(kind === "taiko" ? 110 : 150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.25);
    g.gain.setValueAtTime(kind === "taiko" ? 0.9 : 0.7, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o.connect(g).connect(out); o.start(t); o.stop(t + 0.32);
  }
  if (kind !== "kick") {
    const dur = kind === "hat" ? 0.04 : 0.15, len = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    f.type = kind === "hat" ? "highpass" : "bandpass"; f.frequency.value = kind === "hat" ? 7000 : kind === "taiko" ? 300 : 1800; g.gain.value = kind === "hat" ? 0.12 : 0.35;
    s.buffer = buf; s.connect(f).connect(g).connect(out); s.start(t);
  }
}

/** Começa a trilha do chefe (andar muda o tom). Silenciar desliga. */
export function bossMusicStart(floor: number) {
  if (sfxOff() || music) return;
  const c = ac(); if (!c) return;
  const out = c.createGain(); out.gain.setValueAtTime(0.0001, c.currentTime); out.gain.exponentialRampToValueAtTime(0.32, c.currentTime + 1.2); out.connect(c.destination);
  const [theme, bass, bpm] = THEMES[floor] ?? [THEME, BASS, 124];
  const m = { timer: 0 as unknown as ReturnType<typeof setInterval>, out, next: c.currentTime + 0.1, step: 0, phase: 1 as 1 | 2, root: [0, 0, 2, -2, 3, 1, 5, -1, 4, 2, -3, 1, 6][floor] ?? 0, theme, bass, bpm };
  m.timer = setInterval(() => {
    const cc = ac(); if (!cc || !music) return;
    const spb = 60 / (m.phase === 2 ? m.bpm * 1.25 : m.bpm) / 4; // duração de uma semicolcheia
    while (m.next < cc.currentTime + 0.15) {
      const t = m.next, st = m.step % 16, bar = Math.floor(m.step / 16) % 4;
      if (st === 0 || st === 8 || (m.phase === 2 && (st === 6 || st === 14))) drum(cc, out, t, "kick");
      if (st === 4 || st === 12) drum(cc, out, t, "snare");
      if (m.phase === 2 ? true : st % 2 === 0) drum(cc, out, t, "hat");
      if (m.phase === 2 && st === 0 && bar % 2 === 0) drum(cc, out, t, "taiko");
      if (st % 2 === 0) voice(cc, out, hz(m.bass[(st / 2) % 8] + (bar === 3 ? -2 : 0), m.root), t, spb * 1.8, "sawtooth", 0.16, 420);
      const n = m.theme[st]; if (n !== null && (bar % 2 === 1 || m.phase === 2)) voice(cc, out, hz(n + (bar === 3 ? 3 : 0), m.root) * 2, t, spb * 3, "square", 0.05, 1800);
      if (m.phase === 2) voice(cc, out, hz(ARP[st % ARP.length], m.root) * 2, t, spb * 0.9, "triangle", 0.05);
      m.next += spb; m.step++;
    }
  }, 40);
  music = m;
}
/** Fase 2: mais rápida, bumbo dobrado, tambor grave e arpejo. */
export function bossMusicRage() { if (music) music.phase = 2; }
/** Para a trilha com fade. */
export function bossMusicStop() {
  const m = music; if (!m) return; music = null;
  const c = ac(); if (c) { m.out.gain.cancelScheduledValues(c.currentTime); m.out.gain.setValueAtTime(Math.max(0.0001, m.out.gain.value), c.currentTime); m.out.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.8); }
  setTimeout(() => { clearInterval(m.timer); m.out.disconnect(); }, 900);
}

// ── Exploração: um fundo calmo (nota grave longa e gotas de som esparsas), bem baixo. ──
let ambient: { timer: ReturnType<typeof setInterval>; out: GainNode } | null = null;
export function ambientStart(floor: number) {
  if (sfxOff() || ambient) return;
  const c = ac(); if (!c) return;
  const out = c.createGain(); out.gain.setValueAtTime(0.0001, c.currentTime); out.gain.exponentialRampToValueAtTime(0.18, c.currentTime + 2.5); out.connect(c.destination);
  const root = [0, 0, 2, -2, 3, 1, 5, -1, 4][floor] ?? 0, scale = [0, 3, 5, 7, 10, 12, 15];
  const pad = () => { const cc = ac(); if (!cc || !ambient) return; const t = cc.currentTime;
    [0, 7].forEach((st) => { const o = cc.createOscillator(), g = cc.createGain(), f = cc.createBiquadFilter(); o.type = "sawtooth"; o.frequency.value = hz(st - 12, root) * 2;
      f.type = "lowpass"; f.frequency.value = 380; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 2); g.gain.exponentialRampToValueAtTime(0.0001, t + 7.8);
      o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + 8); });
    for (let i = 0; i < 3; i++) if (Math.random() < 0.7) voice(cc, out, hz(scale[Math.floor(Math.random() * scale.length)] + 12, root) * 2, t + 1 + i * 2.2 + Math.random(), 1.6, "sine", 0.05);
  };
  ambient = { timer: setInterval(pad, 7600), out }; pad();
}
export function ambientStop() {
  const a = ambient; if (!a) return; ambient = null;
  const c = ac(); if (c) { a.out.gain.cancelScheduledValues(c.currentTime); a.out.gain.setValueAtTime(Math.max(0.0001, a.out.gain.value), c.currentTime); a.out.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 1); }
  setTimeout(() => { clearInterval(a.timer); a.out.disconnect(); }, 1100);
}

/** Vinheta de vitória: fanfarra curta em ré maior. */
export function victoryJingle() {
  if (sfxOff()) return;
  const c = ac(); if (!c) return;
  const out = c.createGain(); out.gain.value = 0.35; out.connect(c.destination);
  const t = c.currentTime + 0.05, n = (s: number) => 293.66 * Math.pow(2, s / 12);
  const mel: [number, number, number][] = [[0, 0, 0.14], [4, 0.15, 0.14], [7, 0.3, 0.14], [12, 0.45, 0.5], [9, 1.0, 0.14], [11, 1.15, 0.14], [12, 1.3, 0.9]];
  for (const [s, at, d] of mel) { voice(c, out, n(s), t + at, d, "square", 0.08, 2600); voice(c, out, n(s - 12), t + at, d, "triangle", 0.1); }
  [0, 4, 7, 12].forEach((s) => voice(c, out, n(s - 12), t + 1.3, 1.4, "sawtooth", 0.05, 1200));
  drum(c, out, t + 1.3, "taiko"); drum(c, out, t + 0.45, "kick");
  setTimeout(() => out.disconnect(), 3500);
}

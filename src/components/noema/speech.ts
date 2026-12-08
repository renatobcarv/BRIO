"use client";
import { useCallback, useEffect, useRef, useState } from "react";

type Rec = { lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void; onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };

/** Fala → texto pelo reconhecimento do próprio navegador + nível real do microfone (Web Audio). O BRIO não grava nem guarda áudio. */
export function useSpeech() {
  const [supported, setSupported] = useState(false), [listening, setListening] = useState(false), [text, setText] = useState(""), [interim, setInterim] = useState(""), [levels, setLevels] = useState<number[]>(Array(32).fill(0)), [error, setError] = useState("");
  const rec = useRef<Rec | null>(null), want = useRef(false), stream = useRef<MediaStream | null>(null), raf = useRef(0), ctx = useRef<AudioContext | null>(null);
  useEffect(() => { const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }; setSupported(!!(w.SpeechRecognition || w.webkitSpeechRecognition)); }, []);
  const stopMeter = () => { cancelAnimationFrame(raf.current); stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; ctx.current?.close().catch(() => {}); ctx.current = null; setLevels(Array(32).fill(0)); };
  const start = useCallback(async () => {
    setError("");
    const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }, C = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!C) { setError("Seu navegador não reconhece fala. Use a alternativa em texto."); return; }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true }); stream.current = s;
      const ac = new AudioContext(), an = ac.createAnalyser(); an.fftSize = 64; ac.createMediaStreamSource(s).connect(an); ctx.current = ac;
      const buf = new Uint8Array(an.frequencyBinCount);
      const tick = () => { an.getByteFrequencyData(buf); setLevels(Array.from(buf.slice(0, 32), (v) => v / 255)); raf.current = requestAnimationFrame(tick); }; tick();
    } catch { setError("Permissão do microfone negada. Você pode escrever sua explicação."); return; }
    const r = new C(); r.lang = "pt-BR"; r.continuous = true; r.interimResults = true;
    r.onresult = (e) => { let fin = "", mid = ""; for (let i = e.resultIndex; i < e.results.length; i++) { const x = e.results[i]; if (x.isFinal) fin += x[0].transcript + " "; else mid += x[0].transcript; } if (fin) setText((t) => (t + " " + fin).replace(/\s+/g, " ").trimStart()); setInterim(mid); };
    r.onerror = (e) => { if (e.error !== "no-speech" && e.error !== "aborted") setError(`Reconhecimento de voz: ${e.error}`); };
    r.onend = () => { if (want.current) { try { r.start(); } catch { /* já rodando */ } } else { setListening(false); setInterim(""); } };
    rec.current = r; want.current = true; r.start(); setListening(true);
  }, []);
  const stop = useCallback(() => { want.current = false; rec.current?.stop(); setListening(false); stopMeter(); }, []);
  useEffect(() => () => { want.current = false; rec.current?.stop(); stopMeter(); }, []);
  return { supported, listening, text, setText, interim, levels, error, start, stop };
}

/** Leitura em voz alta (TTS do navegador) só para perguntas e feedback; o texto sempre fica visível. */
export function useTTS() {
  const [speaking, setSpeaking] = useState(false);
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  useEffect(() => () => { if (supported) window.speechSynthesis.cancel(); }, [supported]);
  const speak = (text: string) => {
    if (!supported || !text) return;
    const s = window.speechSynthesis; s.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "pt-BR"; u.rate = 1.02;
    const v = s.getVoices().find((x) => x.lang === "pt-BR" && /natural|google|luciana|francisca/i.test(x.name)) ?? s.getVoices().find((x) => x.lang.startsWith("pt"));
    if (v) u.voice = v;
    u.onstart = () => setSpeaking(true); u.onend = u.onerror = () => setSpeaking(false);
    s.speak(u);
  };
  const stop = () => { if (supported) window.speechSynthesis.cancel(); setSpeaking(false); };
  return { supported, speaking, speak, stop };
}

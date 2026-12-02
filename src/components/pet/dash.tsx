"use client";
import { useEffect, useRef } from "react";
import type { DashApi, DashConfig } from "@/game/dungeon-dash";

/** Monta o jogo (Phaser) dentro da tela e devolve os controles para a batalha. Carrega o motor só aqui. */
export function Dash({ cfg, apiRef, paused, onReady }: { cfg: DashConfig; apiRef: React.MutableRefObject<DashApi | null>; paused: boolean; onReady?: () => void }) {
  const readyRef = useRef(onReady); readyRef.current = onReady;
  const host = useRef<HTMLDivElement>(null);
  const cfgRef = useRef(cfg); cfgRef.current = cfg;
  useEffect(() => {
    let alive = true, api: DashApi | null = null;
    import("@/game/dungeon-dash").then(({ startDash }) => startDash(host.current!, { ...cfgRef.current, bridge: {
      onEncounter: (i) => cfgRef.current.bridge.onEncounter(i), onPick: (k) => cfgRef.current.bridge.onPick(k), onSay: (t) => cfgRef.current.bridge.onSay(t), onMinion: () => cfgRef.current.bridge.onMinion?.(), onHurt: () => cfgRef.current.bridge.onHurt?.(), onLoot: (k) => cfgRef.current.bridge.onLoot?.(k), onObjective: (a, b) => cfgRef.current.bridge.onObjective?.(a, b), onEvent: (i) => cfgRef.current.bridge.onEvent?.(i) } }))
      .then((a) => { if (!alive) { a.destroy(); return; } api = a; apiRef.current = a; readyRef.current?.(); });
    return () => { alive = false; api?.destroy(); apiRef.current = null; };
  }, [apiRef]);
  useEffect(() => { apiRef.current?.pause(paused); }, [paused, apiRef]);

  // Joystick virtual: arraste o dedo na tela para andar.
  const origin = useRef<{ x: number; y: number } | null>(null);
  return (
    <div ref={host} className="absolute inset-0 touch-none"
      onPointerDown={(e) => { if (e.pointerType !== "mouse") origin.current = { x: e.clientX, y: e.clientY }; }}
      onPointerMove={(e) => { const o = origin.current; if (!o) return; const dx = e.clientX - o.x, dy = e.clientY - o.y, m = Math.max(24, Math.hypot(dx, dy)); apiRef.current?.joystick(dx / m, dy / m); }}
      onPointerUp={() => { origin.current = null; apiRef.current?.joystick(0, 0); }} onPointerCancel={() => { origin.current = null; apiRef.current?.joystick(0, 0); }} />
  );
}

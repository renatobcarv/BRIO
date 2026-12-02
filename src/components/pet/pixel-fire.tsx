"use client";
import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";

// Fogo em pixel art (o algoritmo clássico do "fogo do Doom"): cada pixel herda o calor de baixo e esfria um pouco.
const PAL = ["#00000000", "#1f0707", "#2f0f07", "#470f07", "#571707", "#671f07", "#771f07", "#8f2707", "#9f2f07", "#af3f07", "#bf4707", "#c74707", "#df4f07", "#df5707", "#df5707", "#d75f07", "#d7670f", "#cf6f0f", "#cf770f", "#cf7f0f", "#cf8717", "#c78717", "#c78f17", "#c7971f", "#bf9f1f", "#bf9f1f", "#bfa727", "#bfa727", "#bfaf2f", "#b7af2f", "#b7b72f", "#b7b737", "#cfcf6f", "#dfdf9f", "#efefc7", "#ffffff"];
const BLUE = PAL.map((c, i) => (i === 0 ? c : `hsl(${200 + i}, 90%, ${Math.min(90, 8 + i * 2.4)}%)`));

/** Fogo pixelado. `heat` de 0 a 1 controla a altura; `tint` "azul" para fogo frio. */
export function PixelFire({ heat = 0.6, w = 64, h = 18, tint, className }: { heat?: number; w?: number; h?: number; tint?: "azul"; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null), reduce = useReducedMotion();
  useEffect(() => {
    const cv = ref.current; if (!cv) return; const g = cv.getContext("2d")!; cv.width = w; cv.height = h;
    const px = new Uint8Array(w * h), max = PAL.length - 1, pal = tint === "azul" ? BLUE : PAL;
    for (let x = 0; x < w; x++) px[(h - 1) * w + x] = Math.round(max * Math.max(0.3, heat));
    const img = g.createImageData(w, h), rgb = pal.map((c) => { const t = document.createElement("canvas").getContext("2d")!; t.fillStyle = c; return t.fillStyle as string; });
    const parse = (c: string) => c.startsWith("#") ? [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)] : (c.match(/\d+/g) ?? ["0", "0", "0"]).map(Number);
    const cols = rgb.map(parse);
    const draw = () => {
      for (let i = 0; i < px.length; i++) { const c = cols[px[i]], k = i * 4; img.data[k] = c[0]; img.data[k + 1] = c[1]; img.data[k + 2] = c[2]; img.data[k + 3] = px[i] ? 255 : 0; }
      g.putImageData(img, 0, 0);
    };
    const tick = () => {
      for (let x = 0; x < w; x++) for (let y = 1; y < h; y++) {
        const src = y * w + x, v = px[src], r = Math.floor(Math.random() * 3), dst = src - w - r + 1;
        if (dst >= 0) px[dst] = Math.max(0, v - (r & 1) - (Math.random() < 0.35 / Math.max(0.3, heat) ? 1 : 0));
      }
      draw();
    };
    if (reduce) { for (let i = 0; i < 40; i++) tick(); return; }
    const t = setInterval(tick, 60); return () => clearInterval(t);
  }, [heat, w, h, tint, reduce]);
  return <canvas ref={ref} aria-hidden className={className} style={{ imageRendering: "pixelated" }} />;
}

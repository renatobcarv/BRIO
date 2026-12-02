"use client";
import { useEffect, useRef, useState } from "react";
import { pixelate } from "@/lib/pixelate";

/** Personagem em pixel art (gerado da arte pintada). Se a imagem não carregar, mostra o substituto. */
export function PixelSprite({ src, size = 150, res = 48, className, fallback = null, flip = false }: { src: string; size?: number; res?: number; className?: string; fallback?: React.ReactNode; flip?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), [fail, setFail] = useState(false);
  useEffect(() => {
    setFail(false); const im = new Image(); im.decoding = "async";
    im.onload = () => { const cv = ref.current; if (!cv) return; const p = pixelate(im, im.naturalWidth, im.naturalHeight, res); cv.width = res; cv.height = res; cv.getContext("2d")!.drawImage(p, 0, 0); };
    im.onerror = () => setFail(true); im.src = src;
  }, [src, res]);
  if (fail) return <>{fallback}</>;
  return <canvas ref={ref} aria-hidden className={className} style={{ width: size, height: size, imageRendering: "pixelated", transform: flip ? "scaleX(-1)" : undefined }} />;
}

/** Fundo em pixel art: reduz a arte e amplia sem suavizar. */
export function PixelBg({ src, className, w = 480, fallback = null }: { src: string; className?: string; w?: number; fallback?: React.ReactNode }) {
  const ref = useRef<HTMLCanvasElement>(null), [fail, setFail] = useState(false);
  useEffect(() => {
    setFail(false); const im = new Image();
    im.onload = () => { const cv = ref.current; if (!cv) return; const h = Math.round((im.naturalHeight / im.naturalWidth) * w); cv.width = w; cv.height = h;
      const g = cv.getContext("2d")!; g.imageSmoothingEnabled = true; g.drawImage(im, 0, 0, w, h); };
    im.onerror = () => setFail(true); im.src = src;
  }, [src, w]);
  if (fail) return <>{fallback}</>;
  return <canvas ref={ref} aria-hidden className={className} style={{ imageRendering: "pixelated" }} />;
}

/** Ícone/carta em pixel art: reduz a arte quadrada para `res` pixels e amplia sem suavizar. */
export function PixelImg({ src, res = 32, className, fallback = null }: { src: string; res?: number; className?: string; fallback?: React.ReactNode }) {
  const ref = useRef<HTMLCanvasElement>(null), [fail, setFail] = useState(false);
  useEffect(() => {
    setFail(false); const im = new Image();
    im.onload = () => { const cv = ref.current; if (!cv) return; cv.width = res; cv.height = res; const g = cv.getContext("2d")!;
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
      const k = Math.max(res / im.naturalWidth, res / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
      g.drawImage(im, (res - w) / 2, (res - h) / 2, w, h);
      // Paleta reduzida para o visual de pixel art.
      const d = g.getImageData(0, 0, res, res), q = (v: number) => Math.min(255, Math.round(v / 32) * 32);
      for (let i = 0; i < d.data.length; i += 4) { d.data[i] = q(d.data[i]); d.data[i + 1] = q(d.data[i + 1]); d.data[i + 2] = q(d.data[i + 2]); }
      g.putImageData(d, 0, 0); };
    im.onerror = () => setFail(true); im.src = src;
  }, [src, res]);
  if (fail) return <>{fallback}</>;
  return <canvas ref={ref} aria-hidden className={className} style={{ imageRendering: "pixelated" }} />;
}

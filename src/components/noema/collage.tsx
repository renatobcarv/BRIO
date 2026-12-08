"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import type { CollageImg } from "@/lib/noema";

/** Posições "jogadas" na mesa, estáveis por índice (o mesmo board sempre abre igual). */
const SPOTS = [
  { x: 2, y: 4, r: -5, w: 34 }, { x: 36, y: 0, r: 3, w: 28 }, { x: 64, y: 6, r: -2, w: 32 },
  { x: 8, y: 34, r: 4, w: 27 }, { x: 34, y: 30, r: -3, w: 31 }, { x: 68, y: 38, r: 6, w: 28 },
  { x: 2, y: 62, r: -2, w: 28 }, { x: 40, y: 64, r: 2, w: 25 }, { x: 66, y: 66, r: -5, w: 28 },
];

/**
 * Board de colagem (blueprint: CollageCanvas / AnnotatedImage): imagens abertas do acervo Wikimedia sobre o tema,
 * espalhadas como numa mesa de pesquisa. Arraste para reorganizar; toque para ver legenda, autoria e licença.
 */
export function Collage({ images }: { images: CollageImg[] }) {
  const board = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState<number[]>(() => images.map((_, i) => i));
  const [open, setOpen] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  useEffect(() => { if (open == null) return; const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [open]);
  if (!images.length) return null;
  const raise = (i: number) => setTop((t) => [...t.filter((k) => k !== i), i]);
  const cur = open == null ? null : images[open];
  return (
    <section aria-label="Board de colagem">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <p className="font-[family-name:var(--nf-mono)] text-[10px] uppercase tracking-[.3em] text-[var(--nv-lav)]">Mesa de pesquisa · {images.length} imagens</p>
        <p className="text-[11px] text-[var(--nv-ivory)]/45">Arraste para organizar · toque para ver a fonte</p>
      </div>
      <div ref={board} className="nv-glass relative h-[560px] overflow-hidden rounded-[28px] sm:h-[640px]"
        style={{ backgroundImage: "radial-gradient(rgba(233,213,255,.08) 1px, transparent 1px)", backgroundSize: "22px 22px" }}>
        {images.map((im, i) => {
          const s = SPOTS[i % SPOTS.length], z = top.indexOf(i) + 1;
          return (
            <motion.button key={im.src} type="button" drag dragConstraints={board} dragMomentum={false} dragElastic={0.08}
              onPointerDown={() => raise(i)} onTap={() => setOpen(i)}
              initial={{ opacity: 0, scale: 0.85, rotate: s.r * 2 }} whileInView={{ opacity: 1, scale: 1, rotate: s.r }} viewport={{ once: true }}
              transition={{ type: "spring", stiffness: 160, damping: 18, delay: i * 0.06 }}
              whileHover={{ scale: 1.03, rotate: 0 }} whileDrag={{ scale: 1.06, rotate: 0, cursor: "grabbing" }}
              className="absolute cursor-grab touch-none bg-[#f5f0ff] p-1.5 pb-6 text-left shadow-[0_18px_40px_-12px_rgba(0,0,0,.7)]"
              style={{ left: `${s.x}%`, top: `${s.y}%`, width: `${s.w}%`, zIndex: z, maxWidth: 260 }}
              aria-label={`Imagem: ${im.caption}. Abrir detalhes`}>
              <span aria-hidden className="absolute -top-2 left-1/2 h-4 w-14 -translate-x-1/2 rotate-[-3deg] bg-[#B794F6]/55 backdrop-blur-sm" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={im.src} alt={im.caption} loading="lazy" draggable={false} className="pointer-events-none block aspect-[4/3] w-full object-cover" />
              <span className="absolute inset-x-2 bottom-1 truncate font-[family-name:var(--nf-serif)] text-[11px] italic text-[#2a1650]">{im.caption}</span>
            </motion.button>
          );
        })}
      </div>
      {/* Portal no <body>: dentro da página, as animações (transform/filter) prendiam o "fixed" na coluna e a ficha abria fora da tela. */}
      {mounted && createPortal(<AnimatePresence>
        {cur && (
          <motion.div className="noema-root fixed inset-0 z-[300] grid place-items-center bg-black/75 p-4 text-[var(--nv-ivory)] backdrop-blur-md" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(null)}>
            <motion.figure initial={{ scale: 0.92, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0 }} transition={{ type: "spring", stiffness: 260, damping: 26 }}
              className="nv-glass max-h-[90dvh] w-full max-w-2xl overflow-auto rounded-[26px] p-3" onClick={(e) => e.stopPropagation()}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={cur.src} alt={cur.caption} className="max-h-[60dvh] w-full rounded-[18px] object-contain" />
              <figcaption className="px-2 pb-1 pt-3">
                <p className="font-[family-name:var(--nf-serif)] text-lg italic">{cur.caption}</p>
                <p className="mt-1 font-[family-name:var(--nf-mono)] text-[11px] text-[var(--nv-ivory)]/60">{cur.credit} · {cur.license} · Wikimedia Commons</p>
                <div className="mt-3 flex gap-2">
                  <a href={cur.page} target="_blank" rel="noreferrer" className="rounded-full border border-[var(--nv-lav)]/40 px-4 py-2 text-sm text-[var(--nv-moon)]">Ver origem ↗</a>
                  <button type="button" onClick={() => setOpen(null)} className="rounded-full bg-[var(--nv-violet)] px-4 py-2 text-sm font-semibold">Fechar</button>
                </div>
              </figcaption>
            </motion.figure>
          </motion.div>
        )}
      </AnimatePresence>, document.body)}
    </section>
  );
}

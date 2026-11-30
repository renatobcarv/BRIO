"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CATS, def, tierOf, type Category, type ChallengeDef, type Finished } from "@/lib/challenges";
import { shareMedal } from "./share";

// Artes da aba Desafios (public/cinema). Cada uma é opcional: se não existir, entra o fallback desenhado em código.
export const ART = {
  hero: "/cinema/hero.webp",
  ceremony: "/cinema/cerimonia.webp",
  category: (c: Category) => `/cinema/categorias/${c}.webp`,
  challenge: (id: string) => `/cinema/desafios/${id}.webp`,
  medal: (days: number) => `/cinema/medalhas/${days}.webp`,
};

const cache = new Map<string, boolean>();
const probe = (src: string) => cache.has(src) ? Promise.resolve(cache.get(src)!) :
  new Promise<boolean>((res) => { const im = new Image(); im.onload = () => { cache.set(src, true); res(true); }; im.onerror = () => { cache.set(src, false); res(false); }; im.src = src; });

/** Primeira imagem que existir entre as candidatas (testa no navegador; no servidor o onError não dispara). */
export function useArt(...candidates: string[]) {
  const key = candidates.join("|");
  const [src, setSrc] = useState<string | null>(() => candidates.find((c) => cache.get(c)) ?? null);
  useEffect(() => {
    let live = true;
    (async () => { for (const c of key.split("|")) if (await probe(c)) { if (live) setSrc(c); return; } if (live) setSrc(null); })();
    return () => { live = false; };
  }, [key]);
  return src;
}

/** Camada de película: vinheta + grão. Dá o ar de cinema sobre qualquer imagem. */
export function Film({ strength = 1 }: { strength?: number }) {
  return (
    <>
      <span aria-hidden className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(120% 90% at 50% 30%, transparent 40%, rgba(0,0,0,${0.75 * strength}) 100%)` }} />
      <span aria-hidden className="pointer-events-none absolute inset-0 film-grain" style={{ opacity: 0.12 * strength }} />
    </>
  );
}

/** Fundo do pôster: arte do desafio → arte da categoria → gradiente da categoria. */
export function PosterArt({ id, cat, className = "" }: { id: string; cat: Category; className?: string }) {
  const src = useArt(ART.challenge(id), ART.category(cat));
  const c = CATS[cat].color;
  return (
    <div className={`absolute inset-0 ${className}`}>
      <div className="absolute inset-0" style={{ background: `radial-gradient(90% 70% at 70% 20%, ${c}55, transparent 60%), linear-gradient(180deg, #1a1a1c, #050505)` }} />
      <AnimatePresence>{src && <motion.img key={src} src={src} alt="" className="absolute inset-0 h-full w-full object-cover" initial={{ opacity: 0, scale: 1.06 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />}</AnimatePresence>
      <span aria-hidden className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(0,0,0,.15) 0%, rgba(0,0,0,.05) 35%, rgba(0,0,0,.92) 100%)" }} />
    </div>
  );
}

/** Medalha: arte em public/cinema/medalhas/{dias}.webp; sem arte, o disco desenhado. */
export function MedalArt({ days, size = 56, locked = false }: { days: number; size?: number; locked?: boolean }) {
  const src = useArt(ART.medal(days)), t = tierOf(days), c = locked ? "#3a3a3c" : t.color;
  if (src && !locked) return <img src={src} alt={`Medalha ${t.name}`} width={size} height={size} className="object-contain" style={{ width: size, height: size, filter: `drop-shadow(0 8px 18px ${t.color}55)` }} />;
  return (
    <span role="img" aria-label={`Medalha ${t.name}${locked ? " bloqueada" : ""}`} className="relative grid place-items-center rounded-full" style={{ width: size, height: size,
      background: locked ? "#1c1c1e" : `radial-gradient(circle at 32% 28%, #fff, ${c} 38%, ${c}99 70%, #000 120%)`, boxShadow: locked ? "inset 0 0 0 1px #2c2c2e" : `inset 0 -4px 10px rgba(0,0,0,.35), 0 8px 22px -8px ${c}` }}>
      <span className="num font-bold" style={{ fontSize: size * 0.3, color: locked ? "#48484a" : "#1a0d00" }}>{locked ? "—" : days}</span>
    </span>
  );
}

/** Cerimônia da medalha: tela escura, a medalha entra girando com reflexo, o nome surge em letras espaçadas e o XP conta. */
export function Ceremony({ items, onClose, custom = [] }: { items: Finished[]; onClose: () => void; custom?: ChallengeDef[] }) {
  const [i, setI] = useState(0);
  const bg = useArt(ART.ceremony);
  const f = items[i];
  if (!f) return null;
  const c = def(f.id, custom), t = tierOf(f.days);
  const next = () => (i + 1 < items.length ? setI(i + 1) : onClose());
  return (
    <AnimatePresence>
      <motion.div key={f.id + f.days} role="dialog" aria-modal aria-label={`Medalha ${t.name}: ${c?.name}`} className="fixed inset-0 z-[90] grid place-items-center overflow-hidden bg-black px-6 text-center"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
        {bg && <motion.img src={bg} alt="" className="absolute inset-0 h-full w-full object-cover" initial={{ scale: 1.15, opacity: 0 }} animate={{ scale: 1, opacity: 0.55 }} transition={{ duration: 2.4, ease: "easeOut" }} />}
        <motion.span aria-hidden className="absolute inset-0" style={{ background: `radial-gradient(45% 35% at 50% 42%, ${t.color}40, transparent 70%)` }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6, duration: 1.2 }} />
        <Film />
        <div className="relative">
          <motion.p className="text-[11px] font-bold tracking-[.5em] text-white/60" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>DESAFIO CONCLUÍDO</motion.p>
          <motion.div className="mx-auto mt-8 w-fit" style={{ perspective: 800 }} initial={{ rotateY: -540, scale: 0.4, opacity: 0 }} animate={{ rotateY: 0, scale: 1, opacity: 1 }} transition={{ delay: 0.7, duration: 1.6, ease: [0.16, 1, 0.3, 1] }}>
            <MedalArt days={f.days} size={168} />
          </motion.div>
          <motion.p className="font-display uppercase mt-8 text-4xl" initial={{ opacity: 0, letterSpacing: "0.5em" }} animate={{ opacity: 1, letterSpacing: "0.04em" }} transition={{ delay: 1.8, duration: 1.1, ease: "easeOut" }}>{c?.name}</motion.p>
          <motion.p className="mt-2 text-[13px] tracking-[.3em]" style={{ color: t.color }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.3 }}>{t.name.toUpperCase()} · {f.days} DIAS</motion.p>
          <motion.p className="num mt-6 text-2xl" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.7 }}>+{t.xp} XP</motion.p>
          <motion.div className="mt-10 flex justify-center gap-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 3.1 }}>
            <button className="btn min-w-36" onClick={() => shareMedal(c?.name ?? "Desafio", f.days)}>Compartilhar</button>
            <button className="btn btn-accent min-w-36" onClick={next}>{i + 1 < items.length ? "Próxima" : "Continuar"}</button>
          </motion.div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

"use client";
import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { addJournal } from "@/app/(app)/espiritual/actions";
import { BOOKS } from "@/lib/bible";
import { chime } from "./sound";

/**
 * Depois de marcar um capítulo como lido: 30 segundos de reflexão. Duas perguntas fixas, que levam do texto
 * para a vida. A resposta vira uma reflexão no diário, com o capítulo no título.
 */
export function ReflectCard({ at, onClose }: { at: { b: number; c: number } | null; onClose: () => void }) {
  const [a, setA] = useState(""), [b, setB] = useState(""), [pending, start] = useTransition(), [saved, setSaved] = useState(false), [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  useEffect(() => { setA(""); setB(""); setSaved(false); if (at) chime(); }, [at]);
  useEffect(() => { if (!at) return; const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [at, onClose]);
  if (!mounted) return null;
  const ref = at ? `${BOOKS[at.b - 1][0]} ${at.c}` : "";
  const save = () => start(async () => {
    await addJournal("reflexao", `## ${ref}\n**O que aprendi sobre Jeová:** ${a.trim() || "—"}\n\n**Como vou aplicar:** ${b.trim() || "—"}`);
    setSaved(true); setTimeout(onClose, 1200);
  });
  return createPortal(
    <AnimatePresence>
      {at && (
        <motion.div className="rc-vars fixed inset-0 z-[90] grid place-items-end p-3 sm:place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button aria-label="Fechar" className="absolute inset-0 bg-black/55 backdrop-blur-sm" onClick={onClose} />
          <motion.section role="dialog" aria-modal aria-label={`Reflexão sobre ${ref}`} initial={{ y: 60, scale: 0.96 }} animate={{ y: 0, scale: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ type: "spring", stiffness: 260, damping: 26 }}
            className="rc-glass relative w-full max-w-lg p-6 text-[var(--rc-ivory)]">
            <button onClick={onClose} aria-label="Fechar" className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full text-white/60 hover:bg-white/10">✕</button>
            <p className="text-[11px] uppercase tracking-[.25em] text-[var(--rc-gold)]/80">Leitura concluída</p>
            <h2 className="rc-serif mt-1 text-[34px] font-semibold leading-tight">{ref}</h2>
            {saved ? <p className="rc-serif mt-6 text-[22px] italic text-[var(--rc-moss)]">Guardado no seu diário. ✓</p> : <>
              <label className="mt-5 block text-[14px] text-white/80">O que este capítulo me mostrou sobre Jeová?
                <textarea value={a} onChange={(e) => setA(e.target.value)} rows={2} className="field mt-1.5 w-full" placeholder="Uma qualidade, uma atitude, uma promessa…" /></label>
              <label className="mt-3 block text-[14px] text-white/80">Como posso aplicar isso esta semana?
                <textarea value={b} onChange={(e) => setB(e.target.value)} rows={2} className="field mt-1.5 w-full" placeholder="Algo concreto e pequeno" /></label>
              <div className="mt-4 flex gap-2">
                <button className="btn btn-accent flex-1" disabled={pending || !(a.trim() || b.trim())} onClick={save}>{pending ? "Guardando…" : "Guardar reflexão"}</button>
                <button className="btn" onClick={onClose}>Agora não</button>
              </div>
            </>}
          </motion.section>
        </motion.div>)}
    </AnimatePresence>, document.body);
}

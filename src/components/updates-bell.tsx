"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { UPDATES } from "@/lib/changelog";

const KEY = "brio:updates-seen";
const fmt = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });

/** Sino de novidades: mostra quantas atualizações você ainda não viu. */
export function UpdatesBell() {
  const [seen, setSeen] = useState<string[] | null>(null), [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { try { setSeen(JSON.parse(localStorage.getItem(KEY) ?? "[]")); } catch { setSeen([]); } }, []);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close); window.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); window.removeEventListener("keydown", esc); };
  }, [open]);
  const unread = seen ? UPDATES.filter((u) => !seen.includes(u.id)).length : 0;
  const toggle = () => {
    setOpen((o) => !o);
    if (!open) { const all = UPDATES.map((u) => u.id); setTimeout(() => { setSeen(all); try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* sem armazenamento */ } }, 1500); }
  };
  return (
    <div ref={box} className="fixed right-4 top-[calc(env(safe-area-inset-top)+12px)] z-40">
      <button onClick={toggle} aria-label={`Novidades${unread ? `: ${unread} não lidas` : ""}`} aria-expanded={open}
        className="relative grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-black/60 backdrop-blur-xl">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
        {unread > 0 && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#ffb21e] px-1 text-[11px] font-bold text-black">{unread}</motion.span>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }}
            className="absolute right-0 mt-2 max-h-[70vh] w-[min(360px,calc(100vw-32px))] overflow-y-auto rounded-2xl border border-white/10 bg-[#0d0d10f5] p-3 shadow-2xl backdrop-blur-xl">
            <p className="px-1 pb-2 text-[11px] font-bold tracking-[.25em] text-white/50">NOVIDADES</p>
            {UPDATES.map((u) => { const isNew = seen && !seen.includes(u.id); return (
              <div key={u.id} className="mb-2 rounded-xl border p-3" style={{ borderColor: isNew ? "#ffb21e55" : "rgba(255,255,255,.06)", background: isNew ? "#ffb21e0d" : "transparent" }}>
                <div className="flex items-baseline justify-between gap-2"><b className="text-[14px]">{u.title}</b><span className="shrink-0 text-[11px] text-white/40">{isNew && <span className="mr-1 font-bold text-[#ffb21e]">NOVO</span>}{fmt(u.date)}</span></div>
                <ul className="mt-1.5 space-y-1">{u.items.map((t, i) => <li key={i} className="flex gap-2 text-[12.5px] leading-snug text-white/70"><span className="text-[#ffb21e]">•</span>{t}</li>)}</ul>
              </div>); })}
          </motion.div>)}
      </AnimatePresence>
    </div>);
}

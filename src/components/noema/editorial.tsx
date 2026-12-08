"use client";
import { Fragment, useEffect, useRef, useState } from "react";
import { motion, useInView } from "motion/react";
import { Collage } from "./collage";
import { FOREIGN, type Block, type CollageImg, type Source, type Video } from "@/lib/noema";
import { Kinetic, Reveal } from "./stage";

const KIND: Record<Source["kind"], string> = { artigo: "Estudo", revisao: "Revisão", preprint: "Preprint", enciclopedia: "Enciclopédia", material: "Seu material" };

export function Cite({ ids, sources }: { ids: string[]; sources: Source[] }) {
  if (!ids.length) return null;
  return <span className="ml-1 inline-flex flex-wrap gap-1 align-middle">{ids.map((id) => { const s = sources.find((x) => x.id === id); return s ? <a key={id} href={s.url} target="_blank" rel="noopener noreferrer" title={`${s.title} — ${s.authors}${s.year ? `, ${s.year}` : ""}`} className="rounded-full border border-[var(--nv-lav)]/40 px-1.5 font-[family-name:var(--nf-mono)] text-[10px] text-[var(--nv-lav)] no-underline hover:bg-[var(--nv-violet)]/20">{id}</a> : null; })}</span>;
}

export function SourceCard({ s }: { s: Source }) {
  return (
    <article className="group relative flex w-[min(19rem,78vw)] shrink-0 snap-start flex-col nv-glass rounded-[24px] p-4 transition hover:-translate-y-1.5">
      <p className="flex justify-between font-[family-name:var(--nf-mono)] text-[10px] uppercase tracking-[.18em] text-[var(--nv-lav)]"><span>{KIND[s.kind]} · {s.id}</span><span>{s.kind === "material" ? "Privado" : s.open ? "Acesso aberto" : "Acesso restrito"}</span></p>
      <a href={s.url} target="_blank" rel="noopener noreferrer" className="mt-2 line-clamp-3 font-[family-name:var(--nf-serif)] text-[17px] leading-snug text-[var(--nv-ivory)] after:absolute after:inset-0 after:rounded-[24px] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-[var(--nv-lav)]">{s.title}</a>
      <p className="mt-2 line-clamp-1 text-[12px] text-[var(--nv-ivory)]/60">{s.authors}{s.year ? ` · ${s.year}` : ""}</p>
      {s.venue && <p className="line-clamp-1 text-[11px] italic text-[var(--nv-ivory)]/45">{s.venue}</p>}
      {s.doi && <p className="mt-2 truncate font-[family-name:var(--nf-mono)] text-[10px] text-[var(--nv-ivory)]/40">doi:{s.doi}</p>}
      {s.excerpt && <p className="mt-2 line-clamp-4 text-[12px] leading-relaxed text-[var(--nv-ivory)]/65">{s.excerpt}</p>}
      {s.pdf && <a href={s.pdf} target="_blank" rel="noopener noreferrer" className="relative z-10 mt-3 w-fit rounded-full border border-[var(--nv-lav)]/50 px-3 py-1 text-[12px] text-[var(--nv-moon)] hover:bg-[var(--nv-violet)]/25">PDF aberto ↓</a>}
    </article>
  );
}

/** Estante de downloads (RB05): só PDFs de acesso aberto; o resto fica no link oficial. */
function DownloadShelf({ sources }: { sources: Source[] }) {
  const open = sources.filter((s) => s.pdf);
  if (!open.length) return null;
  return (
    <section aria-label="Estante de downloads" className="rounded-[28px] border border-[var(--nv-moon)]/12 p-5">
      <p className="font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.25em] text-[var(--nv-lav)]">Estante · {open.length} PDF{open.length > 1 ? "s" : ""} de acesso aberto</p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">{open.map((s) => (
        <li key={s.id}><a href={s.pdf!} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center gap-3 rounded-[16px] bg-[var(--nv-amethyst)]/60 px-4 py-2.5 hover:bg-[var(--nv-violet)]/25">
          <span aria-hidden className="grid h-9 w-8 shrink-0 place-items-center rounded-[6px] bg-[var(--nv-moon)] font-[family-name:var(--nf-mono)] text-[9px] font-bold text-[var(--nv-void)]">PDF</span>
          <span className="min-w-0"><span className="line-clamp-1 text-[14px]">{s.title}</span><span className="block truncate text-[11px] text-[var(--nv-ivory)]/50">{s.authors}{s.year ? ` · ${s.year}` : ""}</span></span>
        </a></li>))}</ul>
      <p className="mt-3 text-[11px] text-[var(--nv-ivory)]/40">Só aparecem textos que os próprios autores ou editoras liberaram. Os demais ficam no link oficial de cada fonte.</p>
    </section>
  );
}

/** Gráfico de barras com alternativa textual (tabela para leitor de tela). */
function DataChart({ b, sources }: { b: Extract<Block, { type: "data" }>; sources: Source[] }) {
  const max = Math.max(...b.items.map((x) => Math.abs(x.value)), 1), fmtN = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  return (
    <figure className="nv-glass rounded-[28px] p-5">
      <figcaption className="font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.25em] text-[var(--nv-lav)]">Dados · {b.title}<Cite ids={b.sourceIds} sources={sources} /></figcaption>
      <ul aria-hidden className="mt-4 space-y-2.5">{b.items.map((x, k) => (
        <li key={k} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-[13px]">
          <span className="truncate text-[var(--nv-ivory)]/75">{x.label}</span>
          <span className="h-3 overflow-hidden rounded-full bg-white/[.06]"><motion.span className="block h-full rounded-full bg-gradient-to-r from-[var(--nv-violet)] to-[var(--nv-lav)] shadow-[0_0_12px_#8B5CF6]" initial={{ width: 0 }} whileInView={{ width: `${(Math.abs(x.value) / max) * 100}%` }} viewport={{ once: true }} transition={{ delay: k * 0.1, duration: 1, ease: [0.16, 1, 0.3, 1] }} /></span>
          <span className="font-[family-name:var(--nf-mono)] tabular-nums">{fmtN(x.value)}{b.unit ? ` ${b.unit}` : ""}</span>
        </li>))}</ul>
      <table className="sr-only"><caption>{b.title}</caption><tbody>{b.items.map((x, k) => <tr key={k}><th>{x.label}</th><td>{fmtN(x.value)} {b.unit}</td></tr>)}</tbody></table>
      {b.note && <p className="mt-3 text-[12px] text-[var(--nv-ivory)]/55">{b.note}</p>}
    </figure>
  );
}

/** Explicação de código: bloco monoespaçado com botão de copiar. */
function CodeBlock({ b }: { b: Extract<Block, { type: "code" }> }) {
  return (
    <figure className="overflow-hidden rounded-[24px] border border-[var(--nv-moon)]/12 bg-[#0b0812]">
      <figcaption className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.2em] text-[var(--nv-lav)]">
        <span>{b.title} · {b.language}</span>
        <button type="button" onClick={() => navigator.clipboard?.writeText(b.code)} className="rounded-full px-2 py-1 normal-case tracking-normal text-[var(--nv-ivory)]/60 hover:bg-white/10 hover:text-white">Copiar</button>
      </figcaption>
      <pre className="overflow-x-auto p-4 font-[family-name:var(--nf-mono)] text-[13px] leading-relaxed text-[var(--nv-moon)]"><code>{b.code}</code></pre>
      <p className="border-t border-white/10 px-4 py-3 font-[family-name:var(--nf-serif)] text-[16px] leading-relaxed text-[var(--nv-ivory)]/85">{b.explanation}</p>
    </figure>
  );
}

/** Texto com citações "[s2]" escritas pela IA: viram etiquetas de fonte clicáveis em vez de colchetes soltos. */
function Inline({ text, sources }: { text: string; sources: Source[] }) {
  const parts = text.split(/\s?[\[(]((?:[swm]\d+)(?:\s*[,;]\s*[swm]\d+)*)[\])]/g);
  return <>{parts.map((x, k) => (k % 2 ? <Cite key={k} ids={x.split(/\s*,\s*/)} sources={sources} /> : x))}</>;
}

/** Imagem anotada na margem (blueprint: AnnotatedImage): legenda, autoria e licença. */
function AnnotatedImage({ im, className = "", tilt = 0 }: { im: CollageImg; className?: string; tilt?: number }) {
  return (
    <figure className={`group ${className}`}>
      <a href={im.page} target="_blank" rel="noopener noreferrer" className="block bg-[#f5f0ff] p-1.5 pb-2 shadow-[0_18px_40px_-14px_rgba(0,0,0,.8)] transition duration-300 group-hover:rotate-0 group-hover:scale-[1.02]" style={{ transform: `rotate(${tilt}deg)` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={im.src} alt={im.caption} loading="lazy" className="block max-h-80 w-full object-cover" />
      </a>
      <figcaption className="mt-3 border-l-2 border-[var(--nv-violet)] pl-3">
        <p className="font-[family-name:var(--nf-serif)] text-[14px] italic leading-snug text-[var(--nv-ivory)]/80">{im.caption}</p>
        <p className="mt-1 font-[family-name:var(--nf-mono)] text-[10px] text-[var(--nv-ivory)]/40">{im.credit} · {im.license}</p>
      </figcaption>
    </figure>
  );
}

function Scroller({ children, label }: { children: React.ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null), by = (d: number) => ref.current?.scrollBy({ left: d * 320, behavior: "smooth" });
  return (
    <div className="relative">
      <div className="mb-3 flex items-center justify-between"><p className="font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.25em] text-[var(--nv-lav)]">{label}</p>
        <div className="flex gap-2"><button aria-label="Anterior" onClick={() => by(-1)} className="h-9 w-9 rounded-full border border-[var(--nv-moon)]/25 hover:bg-[var(--nv-violet)]/25">←</button><button aria-label="Próximo" onClick={() => by(1)} className="h-9 w-9 rounded-full border border-[var(--nv-moon)]/25 hover:bg-[var(--nv-violet)]/25">→</button></div></div>
      <div ref={ref} className="flex snap-x gap-4 overflow-x-auto pb-3 [scrollbar-width:thin]">{children}</div>
      <span aria-hidden className="pointer-events-none absolute inset-y-10 right-0 w-12 bg-gradient-to-l from-[var(--nv-void)] to-transparent" />
    </div>
  );
}

/** Número que conta até o valor quando entra na tela ("40%", "24 h", "1.200"). Texto não numérico aparece direto. */
function CountUp({ v }: { v: string }) {
  const ref = useRef<HTMLSpanElement>(null), seen = useInView(ref, { once: true }), m = v.match(/^(\D*?)(\d+(?:[.,]\d+)*)(.*)$/);
  const [n, setN] = useState(0), target = m ? Number(m[2].replace(/\./g, "").replace(",", ".")) : 0, dec = m && /,\d/.test(m[2]) ? 1 : 0;
  useEffect(() => { if (!seen || !m) return; let raf = 0; const t0 = performance.now(); const tick = (t: number) => { const k = Math.min(1, (t - t0) / 1400); setN(target * (1 - Math.pow(1 - k, 3))); if (k < 1) raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); }, [seen]); // eslint-disable-line react-hooks/exhaustive-deps
  return <span ref={ref}>{m ? <>{m[1]}{n.toLocaleString("pt-BR", { minimumFractionDigits: dec, maximumFractionDigits: dec })}{m[3]}</> : v}</span>;
}

function Stats({ b, sources }: { b: Extract<Block, { type: "stats" }>; sources: Source[] }) {
  return (
    <section aria-label="Números" className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${["", "", "md:grid-cols-2", "md:grid-cols-3", "md:grid-cols-4"][b.items.length]}`}>
      {b.items.map((x, k) => (
        <motion.div key={k} initial={{ opacity: 0, y: 30, scale: 0.9 }} whileInView={{ opacity: 1, y: 0, scale: 1 }} viewport={{ once: true }} transition={{ delay: k * 0.12, type: "spring", stiffness: 140, damping: 16 }}
          className="nv-glass relative overflow-hidden rounded-[26px] p-6">
          <span aria-hidden className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-[var(--nv-violet)]/25 blur-2xl" />
          <p className="nv-shimmer font-[family-name:var(--nf-display)] text-[clamp(2.2rem,4.5vw,3.6rem)] font-bold leading-none tabular-nums whitespace-nowrap"><CountUp v={x.value} /></p>
          <p className="mt-3 text-[14px] leading-snug text-[var(--nv-ivory)]/80">{x.label}</p>
        </motion.div>))}
      <p className="col-span-full -mt-2 text-right text-[11px] text-[var(--nv-ivory)]/45">Fonte<Cite ids={b.sourceIds} sources={sources} /></p>
    </section>
  );
}

/** Processo em etapas: nós ligados por uma linha que se desenha ao rolar. */
function Steps({ b }: { b: Extract<Block, { type: "steps" }> }) {
  return (
    <section aria-label={b.title} className="nv-glass rounded-[30px] p-6 md:p-8">
      <p className="font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.25em] text-[var(--nv-lav)]">Processo · {b.title}</p>
      <ol className="relative mt-6 grid gap-6 md:gap-3" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(140px, 1fr))` }}>
        <motion.span aria-hidden className="absolute left-0 right-0 top-7 hidden h-[2px] origin-left bg-gradient-to-r from-[var(--nv-violet)] via-[var(--nv-lav)] to-[var(--nv-violet)] md:block"
          initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 1.4, ease: [0.65, 0, 0.35, 1] }} />
        {b.items.map((x, k) => (
          <motion.li key={k} className="relative" initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.2 + k * 0.18 }}>
            <span className="relative z-[1] grid h-14 w-14 place-items-center rounded-full border-2 border-[var(--nv-violet)] bg-[var(--nv-void)] font-[family-name:var(--nf-display)] text-xl font-bold shadow-[0_0_24px_#8B5CF680]">{k + 1}</span>
            <p className="mt-3 font-[family-name:var(--nf-display)] text-[17px] font-semibold leading-tight">{x.label}</p>
            {x.detail && <p className="mt-1 text-[13px] leading-snug text-[var(--nv-ivory)]/70">{x.detail}</p>}
          </motion.li>))}
      </ol>
    </section>
  );
}

function Quote({ b, sources }: { b: Extract<Block, { type: "quote" }>; sources: Source[] }) {
  return (
    <figure className="relative mx-auto max-w-4xl py-6 text-center">
      <span aria-hidden className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/3 font-[family-name:var(--nf-serif)] text-[10rem] leading-none text-[var(--nv-violet)]/25">“</span>
      <blockquote className="relative"><Kinetic as="p" text={b.text} className="font-[family-name:var(--nf-display)] text-[clamp(1.7rem,4vw,3rem)] font-semibold leading-[1.1] tracking-tight" /></blockquote>
      {b.sourceIds.length > 0 && <figcaption className="mt-3 text-[12px] text-[var(--nv-ivory)]/50"><Cite ids={b.sourceIds} sources={sources} /></figcaption>}
    </figure>
  );
}

/** Faixa de imagens entre seções: três quadros em alturas diferentes, com paralaxe leve ao entrar. */
function Mosaic({ ims }: { ims: CollageImg[] }) {
  return (
    <section aria-label="Imagens do tema" className="grid grid-cols-2 gap-3 md:grid-cols-3">
      {ims.map((im, k) => (
        <motion.a key={im.src} href={im.page} target="_blank" rel="noreferrer" initial={{ opacity: 0, y: 40 + k * 20, rotate: k % 2 ? 2 : -2 }} whileInView={{ opacity: 1, y: 0, rotate: 0 }} viewport={{ once: true }} transition={{ delay: k * 0.1, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className={`group relative block overflow-hidden rounded-[22px] ${k === 0 ? "col-span-2 md:col-span-1 md:row-span-2" : ""}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={im.src} alt={im.caption} loading="lazy" onError={(e) => { (e.currentTarget.parentElement as HTMLElement).style.display = "none"; }} className={`w-full object-cover transition duration-700 group-hover:scale-105 ${k === 0 ? "aspect-[4/3] md:aspect-auto md:h-full" : "aspect-[4/3]"}`} />
          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-3 pt-10 text-left font-[family-name:var(--nf-serif)] text-[13px] italic leading-snug text-white/90 line-clamp-3">{im.caption}</span>
        </motion.a>))}
    </section>
  );
}

/** Texto longo não vira paredão: o primeiro parágrafo aparece, o resto abre ao tocar. */
function Paras({ ps, sources, deco }: { ps: string[]; sources: Source[]; deco: boolean }) {
  const [open, setOpen] = useState(false), shown = open || ps.length <= 2 ? ps : ps.slice(0, 1);
  const cls = (k: number) => `mt-4 font-[family-name:var(--nf-serif)] text-[18px] leading-[1.7] text-[var(--nv-ivory)]/90 ${k === 0 && deco ? "first-letter:float-left first-letter:mr-2 first-letter:font-[family-name:var(--nf-display)] first-letter:text-6xl first-letter:leading-[.8] first-letter:text-[var(--nv-violet)]" : ""}`;
  return <>
    {shown.map((p, k) => <motion.p key={k} initial={k ? { opacity: 0, y: 10 } : false} animate={{ opacity: 1, y: 0 }} className={cls(k)}><Inline text={p} sources={sources} /></motion.p>)}
    {ps.length > 2 && <button type="button" onClick={() => setOpen(!open)} className="mt-3 rounded-full border border-[var(--nv-lav)]/35 px-4 py-1.5 text-[13px] text-[var(--nv-moon)] hover:bg-[var(--nv-violet)]/20">{open ? "Mostrar menos ↑" : `Continuar lendo (+${ps.length - 1}) ↓`}</button>}
  </>;
}

/** Vídeos do tema: miniatura primeiro (nada do YouTube carrega antes do toque); ao tocar, o player sem cookies entra no lugar. */
function VideoShelf({ videos }: { videos: Video[] }) {
  const [play, setPlay] = useState<string | null>(null);
  return (
    <section aria-label="Vídeos sobre o tema">
      <p className="mb-3 font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.25em] text-[var(--nv-lav)]">▶ Assista · {videos.length} {videos.length === 1 ? "vídeo" : "vídeos"}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {videos.map((v, k) => (
          <motion.figure key={v.id} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: k * 0.08 }}
            className={`nv-glass overflow-hidden rounded-[24px] ${k === 0 && videos.length % 2 ? "sm:col-span-2" : ""}`}>
            <div className="relative aspect-video bg-black">
              {play === v.id ? (v.kind === "youtube"
                ? <iframe src={`https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0&modestbranding=1&hl=pt-BR&cc_lang_pref=pt&cc_load_policy=1`} title={v.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen className="absolute inset-0 h-full w-full" />
                : <video src={v.id} poster={v.thumb} controls autoPlay className="absolute inset-0 h-full w-full" />)
                : <button type="button" onClick={() => setPlay(v.id)} aria-label={`Reproduzir: ${v.title}`} className="group absolute inset-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {v.thumb && <img src={v.thumb} alt="" loading="lazy" className="h-full w-full object-cover opacity-80 transition duration-500 group-hover:scale-105 group-hover:opacity-100" />}
                    <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                    <span className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[var(--nv-violet)] text-2xl text-white shadow-[0_0_40px_#8B5CF6] transition group-hover:scale-110">▶</span>
                  </button>}
            </div>
            <figcaption className="p-4">
              <p className="line-clamp-2 font-[family-name:var(--nf-display)] text-[16px] font-semibold leading-snug">{v.title}</p>
              <p className="mt-1 text-[12px] text-[var(--nv-ivory)]/55">{v.channel}{v.license ? ` · ${v.license}` : ""} · <a href={v.page} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-[var(--nv-moon)]">{v.kind === "youtube" ? "abrir no YouTube ↗" : "ver no Commons ↗"}</a></p>
            </figcaption>
          </motion.figure>))}
      </div>
    </section>
  );
}

function Diagram({ b }: { b: Extract<Block, { type: "diagram" }> }) {
  const n = b.nodes.length, R = 110, cx = 180, cy = 150, pos = b.nodes.map((_, i) => ({ x: cx + Math.cos((i / n) * Math.PI * 2 - Math.PI / 2) * R, y: cy + Math.sin((i / n) * Math.PI * 2 - Math.PI / 2) * R }));
  return (
    <figure className="nv-glass rounded-[28px] p-4 md:p-8">
      <figcaption className="font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.25em] text-[var(--nv-lav)]">Diagrama · {b.title}</figcaption>
      <svg viewBox="0 0 360 300" role="img" aria-label={`${b.title}: ${b.links.map(([a, c, l]) => `${b.nodes[a]} ${l} ${b.nodes[c]}`).join("; ")}`} className="mx-auto mt-2 w-full max-w-xl">
        <circle cx={cx} cy={cy} r={R} fill="none" stroke="var(--nv-violet)" strokeOpacity=".25" strokeDasharray="2 6" />
        {b.links.map(([a, c, l], i) => { const p = pos[a], q = pos[c]; return <g key={i}><motion.line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="var(--nv-lav)" strokeOpacity=".7" strokeWidth="1.3" initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ delay: 0.5 + i * 0.12, duration: 0.8 }} /><text x={(p.x + q.x) / 2} y={(p.y + q.y) / 2 - 4} textAnchor="middle" fontSize="9" fill="var(--nv-moon)">{l}</text></g>; })}
        {b.nodes.map((t, i) => <motion.g key={i} initial={{ opacity: 0, scale: 0.3 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.1, type: "spring", stiffness: 200, damping: 14 }} style={{ transformOrigin: `${pos[i].x}px ${pos[i].y}px` }}><circle cx={pos[i].x} cy={pos[i].y} r="34" fill="var(--nv-void)" stroke="var(--nv-violet)" strokeWidth="1.5" /><circle cx={pos[i].x} cy={pos[i].y} r="38" fill="none" stroke="var(--nv-violet)" strokeOpacity=".25" /><text x={pos[i].x} y={pos[i].y + 3} textAnchor="middle" fontSize="8" fill="var(--nv-ivory)">{t.split(" ").slice(0, 2).map((w, k, a) => <tspan key={k} x={pos[i].x} dy={k === 0 ? (a.length > 1 ? -4 : 0) : 10}>{w.length > 12 ? w.slice(0, 11) + "…" : w}</tspan>)}</text></motion.g>)}
      </svg>
      <ul className="sr-only">{b.links.map(([a, c, l], i) => <li key={i}>{b.nodes[a]} {l} {b.nodes[c]}</li>)}</ul>
    </figure>
  );
}

/** Renderiza o JSON validado em composição editorial (nunca HTML da IA). Ordem semântica preservada no DOM. */
export function Editorial({ blocks, sources, intensity, collage = [], videos = [] }: { blocks: Block[]; sources: Source[]; intensity: "immersive" | "balanced" | "focus"; collage?: CollageImg[]; videos?: Video[] }) {
  const deco = intensity !== "focus", full = intensity === "immersive";
  // Mesa de colagem com as primeiras; as demais (ou as mesmas, se forem poucas) anotam as margens dos artigos.
  const uniq = collage.filter((im) => !FOREIGN.test(`${im.caption} ${im.page}`)).filter((im, i, a) => a.findIndex((o) => o.src === im.src || o.caption.slice(0, 40).toLowerCase() === im.caption.slice(0, 40).toLowerCase()) === i);
  // Mesa com as 5 primeiras; depois cada artigo leva uma na margem e, a cada dois artigos, entra uma faixa de 3 imagens.
  const board = uniq.slice(0, uniq.length > 8 ? 5 : 4), rest = uniq.slice(board.length), pool = rest.length ? rest : uniq;
  let art = 0, used = 0;
  const take = (n: number) => { const out = pool.slice(used, used + n); used += out.length; return out; };
  return (
    <div className="space-y-16">
      {blocks.map((b, i) => <Fragment key={i}><Reveal i={i}>{(() => {
        switch (b.type) {
          case "hero": return (
            <header key={i} className="relative grid min-h-[48vh] place-items-center overflow-hidden rounded-[28px] border border-[var(--nv-moon)]/10 px-6 py-16 text-center">
              {deco && <><span aria-hidden className="absolute -right-24 -top-24 h-80 w-80 rounded-full border border-[var(--nv-violet)]/40" /><span aria-hidden className="absolute -right-10 -top-10 h-52 w-52 rounded-full border border-[var(--nv-lav)]/25" /><span aria-hidden className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-[var(--nv-violet)]/15 blur-3xl" /></>}
              <div className="relative max-w-3xl"><Kinetic text={b.title} delay={0.15} className="font-[family-name:var(--nf-display)] text-[clamp(2.6rem,7vw,5.6rem)] font-bold leading-[.95] tracking-tight" /><p className="mx-auto mt-5 max-w-2xl font-[family-name:var(--nf-serif)] text-[clamp(1.1rem,2vw,1.4rem)] italic text-[var(--nv-moon)]/85">{b.dek}</p></div>
            </header>);
          case "article": { const n = art++, odd = n % 2 === 1, img = deco ? take(1)[0] ?? null : null; return (
            <article key={i} className="grid gap-6 md:grid-cols-12">
              <div className={`md:col-span-8 md:row-start-1 ${odd && full ? "md:col-start-5" : "md:col-start-1"}`}><h2 className="font-[family-name:var(--nf-display)] text-[clamp(1.5rem,3vw,2.2rem)] font-semibold leading-tight">{b.heading}<Cite ids={b.sourceIds} sources={sources} /></h2>
                <Paras ps={b.paragraphs} sources={sources} deco={deco} /></div>
              {img && <AnnotatedImage im={img} className={`md:col-span-4 md:row-start-1 md:self-start ${odd && full ? "md:col-start-1" : "md:col-start-9"} md:mt-12`} tilt={odd ? -2 : 2} />}
            </article>); }
          case "concept": return (
            <aside key={i} className="nv-glass relative rounded-[26px] p-5 md:ml-[16%] md:w-[60%]">
              <p className="font-[family-name:var(--nf-mono)] text-[10px] uppercase tracking-[.3em] text-[var(--nv-lav)]">Conceito</p>
              <p className="mt-1 font-[family-name:var(--nf-display)] text-2xl font-semibold">{b.term}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-[var(--nv-ivory)]/85">{b.definition}<Cite ids={b.sourceIds} sources={sources} /></p>
            </aside>);
          case "evidence": return (
            <figure key={i} className="rounded-[22px] bg-[var(--nv-moon)] p-6 text-[var(--nv-void)] md:w-[70%] md:justify-self-end md:ml-auto">
              <p className="font-[family-name:var(--nf-mono)] text-[10px] uppercase tracking-[.3em] text-[var(--nv-violet)]">Evidência</p>
              <blockquote className="mt-2 font-[family-name:var(--nf-serif)] text-[22px] leading-snug">“{b.claim}”</blockquote>
              <figcaption className="mt-3 text-[14px] leading-relaxed">{b.finding} <span className="[&_a]:border-[var(--nv-violet)] [&_a]:text-[var(--nv-violet)]"><Cite ids={b.sourceIds} sources={sources} /></span></figcaption>
            </figure>);
          case "research": return <section key={i} aria-label="Fontes da pesquisa"><Scroller label="Pesquisas e fontes">{b.sourceIds.map((id) => { const s = sources.find((x) => x.id === id); return s ? <SourceCard key={id} s={s} /> : null; })}</Scroller></section>;
          case "timeline": return (
            <section key={i} aria-label="Linha do tempo"><p className="mb-3 font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.25em] text-[var(--nv-lav)]">Linha do tempo</p>
              <ol className="relative space-y-4 border-l border-[var(--nv-violet)]/50 pl-6">{b.items.map((t, k) => <li key={k}><span aria-hidden className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full bg-[var(--nv-violet)]" /><p className="font-[family-name:var(--nf-mono)] text-[12px] text-[var(--nv-lav)]">{t.when}</p><p className="text-[15px]">{t.what}</p></li>)}</ol></section>);
          case "comparison": return (
            <section key={i} className="overflow-x-auto"><table className="w-full min-w-[480px] border-separate border-spacing-0 overflow-hidden rounded-[18px] border border-[var(--nv-moon)]/15 text-left text-[14px]">
              <caption className="mb-3 text-left font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.25em] text-[var(--nv-lav)]">Comparação</caption>
              <thead><tr className="bg-[var(--nv-amethyst)]"><th className="p-3"></th><th className="p-3 font-[family-name:var(--nf-display)]">{b.left}</th><th className="p-3 font-[family-name:var(--nf-display)]">{b.right}</th></tr></thead>
              <tbody>{b.rows.map((r, k) => <tr key={k} className="odd:bg-white/[.02]"><th className="p-3 font-medium text-[var(--nv-lav)]">{r.aspect}</th><td className="p-3">{r.a}</td><td className="p-3">{r.b}</td></tr>)}</tbody></table></section>);
          case "diagram": return <Diagram key={i} b={b} />;
          case "code": return <CodeBlock key={i} b={b} />;
          case "data": return <DataChart key={i} b={b} sources={sources} />;
          case "stats": return <Stats key={i} b={b} sources={sources} />;
          case "steps": return <Steps key={i} b={b} />;
          case "quote": return <Quote key={i} b={b} sources={sources} />;
          case "reflection": return (
            <section key={i} className="rounded-[28px] border border-dashed border-[var(--nv-lav)]/50 p-8 text-center">
              <p className="font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.3em] text-[var(--nv-lav)]">Antes de explicar</p>
              <p className="mx-auto mt-3 max-w-2xl font-[family-name:var(--nf-serif)] text-[24px] italic leading-snug">{b.prompt}</p>
            </section>);
        }
      })()}</Reveal>{b.type === "hero" && deco && <Collage images={board} />}{b.type === "article" && art === 1 && videos.length > 0 && <VideoShelf videos={videos} />}{b.type === "article" && deco && art % 2 === 0 && (() => { const m = take(3); return m.length === 3 ? <Mosaic ims={m} /> : null; })()}</Fragment>)}
      <DownloadShelf sources={sources} />
    </div>
  );
}

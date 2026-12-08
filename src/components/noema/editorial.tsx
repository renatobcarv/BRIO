"use client";
import { Fragment, useRef } from "react";
import { Collage } from "./collage";
import { FOREIGN, type Block, type CollageImg, type Source } from "@/lib/noema";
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
          <span className="h-3 overflow-hidden rounded-full bg-white/[.06]"><span className="block h-full rounded-full bg-gradient-to-r from-[var(--nv-violet)] to-[var(--nv-lav)] transition-[width] duration-700" style={{ width: `${(Math.abs(x.value) / max) * 100}%` }} /></span>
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

function Diagram({ b }: { b: Extract<Block, { type: "diagram" }> }) {
  const n = b.nodes.length, R = 110, cx = 180, cy = 150, pos = b.nodes.map((_, i) => ({ x: cx + Math.cos((i / n) * Math.PI * 2 - Math.PI / 2) * R, y: cy + Math.sin((i / n) * Math.PI * 2 - Math.PI / 2) * R }));
  return (
    <figure className="nv-glass rounded-[28px] p-4">
      <figcaption className="font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.25em] text-[var(--nv-lav)]">Diagrama · {b.title}</figcaption>
      <svg viewBox="0 0 360 300" role="img" aria-label={`${b.title}: ${b.links.map(([a, c, l]) => `${b.nodes[a]} ${l} ${b.nodes[c]}`).join("; ")}`} className="mx-auto mt-2 w-full max-w-md">
        <circle cx={cx} cy={cy} r={R} fill="none" stroke="var(--nv-violet)" strokeOpacity=".25" strokeDasharray="2 6" />
        {b.links.map(([a, c, l], i) => { const p = pos[a], q = pos[c]; return <g key={i}><line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="var(--nv-lav)" strokeOpacity=".6" /><text x={(p.x + q.x) / 2} y={(p.y + q.y) / 2 - 4} textAnchor="middle" fontSize="9" fill="var(--nv-moon)">{l}</text></g>; })}
        {b.nodes.map((t, i) => <g key={i}><circle cx={pos[i].x} cy={pos[i].y} r="34" fill="var(--nv-void)" stroke="var(--nv-violet)" strokeWidth="1.5" /><text x={pos[i].x} y={pos[i].y + 3} textAnchor="middle" fontSize="8" fill="var(--nv-ivory)">{t.split(" ").slice(0, 2).map((w, k, a) => <tspan key={k} x={pos[i].x} dy={k === 0 ? (a.length > 1 ? -4 : 0) : 10}>{w.length > 12 ? w.slice(0, 11) + "…" : w}</tspan>)}</text></g>)}
      </svg>
      <ul className="sr-only">{b.links.map(([a, c, l], i) => <li key={i}>{b.nodes[a]} {l} {b.nodes[c]}</li>)}</ul>
    </figure>
  );
}

/** Renderiza o JSON validado em composição editorial (nunca HTML da IA). Ordem semântica preservada no DOM. */
export function Editorial({ blocks, sources, intensity, collage = [] }: { blocks: Block[]; sources: Source[]; intensity: "immersive" | "balanced" | "focus"; collage?: CollageImg[] }) {
  const deco = intensity !== "focus", full = intensity === "immersive";
  // Mesa de colagem com as primeiras; as demais (ou as mesmas, se forem poucas) anotam as margens dos artigos.
  const uniq = collage.filter((im) => !FOREIGN.test(`${im.caption} ${im.page}`)).filter((im, i, a) => a.findIndex((o) => o.src === im.src || o.caption.slice(0, 40).toLowerCase() === im.caption.slice(0, 40).toLowerCase()) === i);
  const board = uniq.slice(0, 6), margin = uniq.length > 6 ? uniq.slice(6) : uniq;
  let art = 0;
  return (
    <div className="space-y-16">
      {blocks.map((b, i) => <Fragment key={i}><Reveal i={i}>{(() => {
        switch (b.type) {
          case "hero": return (
            <header key={i} className="relative grid min-h-[48vh] place-items-center overflow-hidden rounded-[28px] border border-[var(--nv-moon)]/10 px-6 py-16 text-center">
              {deco && <><span aria-hidden className="absolute -right-24 -top-24 h-80 w-80 rounded-full border border-[var(--nv-violet)]/40" /><span aria-hidden className="absolute -right-10 -top-10 h-52 w-52 rounded-full border border-[var(--nv-lav)]/25" /><span aria-hidden className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-[var(--nv-violet)]/15 blur-3xl" /></>}
              <div className="relative max-w-3xl"><Kinetic text={b.title} delay={0.15} className="font-[family-name:var(--nf-display)] text-[clamp(2.6rem,7vw,5.6rem)] font-bold leading-[.95] tracking-tight" /><p className="mx-auto mt-5 max-w-2xl font-[family-name:var(--nf-serif)] text-[clamp(1.1rem,2vw,1.4rem)] italic text-[var(--nv-moon)]/85">{b.dek}</p></div>
            </header>);
          case "article": { const n = art++, odd = n % 2 === 1, img = deco && n < margin.length ? margin[n] : null; return (
            <article key={i} className="grid gap-6 md:grid-cols-12">
              <div className={`md:col-span-8 md:row-start-1 ${odd && full ? "md:col-start-5" : "md:col-start-1"}`}><h2 className="font-[family-name:var(--nf-display)] text-[clamp(1.5rem,3vw,2.2rem)] font-semibold leading-tight">{b.heading}<Cite ids={b.sourceIds} sources={sources} /></h2>
                {b.paragraphs.map((p, k) => <p key={k} className={`mt-4 font-[family-name:var(--nf-serif)] text-[19px] leading-[1.7] text-[var(--nv-ivory)]/90 ${k === 0 && deco ? "first-letter:float-left first-letter:mr-2 first-letter:font-[family-name:var(--nf-display)] first-letter:text-6xl first-letter:leading-[.8] first-letter:text-[var(--nv-violet)]" : ""}`}><Inline text={p} sources={sources} /></p>)}</div>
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
          case "reflection": return (
            <section key={i} className="rounded-[28px] border border-dashed border-[var(--nv-lav)]/50 p-8 text-center">
              <p className="font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.3em] text-[var(--nv-lav)]">Antes de explicar</p>
              <p className="mx-auto mt-3 max-w-2xl font-[family-name:var(--nf-serif)] text-[24px] italic leading-snug">{b.prompt}</p>
            </section>);
        }
      })()}</Reveal>{b.type === "hero" && deco && <Collage images={board} />}</Fragment>)}
      <DownloadShelf sources={sources} />
    </div>
  );
}

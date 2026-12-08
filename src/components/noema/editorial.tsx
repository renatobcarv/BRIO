"use client";
import { useRef } from "react";
import type { Block, Source } from "@/lib/noema";
import { Kinetic, Reveal } from "./stage";

const KIND: Record<Source["kind"], string> = { artigo: "Estudo", revisao: "Revisão", preprint: "Preprint", enciclopedia: "Enciclopédia" };

export function Cite({ ids, sources }: { ids: string[]; sources: Source[] }) {
  if (!ids.length) return null;
  return <span className="ml-1 inline-flex flex-wrap gap-1 align-middle">{ids.map((id) => { const s = sources.find((x) => x.id === id); return s ? <a key={id} href={s.url} target="_blank" rel="noopener noreferrer" title={`${s.title} — ${s.authors}${s.year ? `, ${s.year}` : ""}`} className="rounded-full border border-[var(--nv-lav)]/40 px-1.5 font-[family-name:var(--nf-mono)] text-[10px] text-[var(--nv-lav)] no-underline hover:bg-[var(--nv-violet)]/20">{id}</a> : null; })}</span>;
}

export function SourceCard({ s }: { s: Source }) {
  return (
    <a href={s.url} target="_blank" rel="noopener noreferrer" className="group block w-[min(19rem,78vw)] shrink-0 snap-start rounded-[18px] border border-[var(--nv-moon)]/15 bg-[var(--nv-amethyst)] p-4 transition hover:-translate-y-1 hover:border-[var(--nv-violet)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--nv-lav)]">
      <p className="flex justify-between font-[family-name:var(--nf-mono)] text-[10px] uppercase tracking-[.18em] text-[var(--nv-lav)]"><span>{KIND[s.kind]} · {s.id}</span><span>{s.open ? "Acesso aberto" : "Acesso restrito"}</span></p>
      <p className="mt-2 line-clamp-3 font-[family-name:var(--nf-serif)] text-[17px] leading-snug text-[var(--nv-ivory)]">{s.title}</p>
      <p className="mt-2 line-clamp-1 text-[12px] text-[var(--nv-ivory)]/60">{s.authors}{s.year ? ` · ${s.year}` : ""}</p>
      {s.venue && <p className="line-clamp-1 text-[11px] italic text-[var(--nv-ivory)]/45">{s.venue}</p>}
      {s.doi && <p className="mt-2 truncate font-[family-name:var(--nf-mono)] text-[10px] text-[var(--nv-ivory)]/40">doi:{s.doi}</p>}
      {s.excerpt && <p className="mt-2 line-clamp-4 text-[12px] leading-relaxed text-[var(--nv-ivory)]/65">{s.excerpt}</p>}
    </a>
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
    <figure className="rounded-[22px] border border-[var(--nv-moon)]/15 bg-[var(--nv-amethyst)]/60 p-4">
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
export function Editorial({ blocks, sources, intensity }: { blocks: Block[]; sources: Source[]; intensity: "immersive" | "balanced" | "focus" }) {
  const deco = intensity !== "focus", full = intensity === "immersive";
  let art = 0;
  return (
    <div className="space-y-16">
      {blocks.map((b, i) => <Reveal key={i} i={i}>{(() => {
        switch (b.type) {
          case "hero": return (
            <header key={i} className="relative grid min-h-[48vh] place-items-center overflow-hidden rounded-[28px] border border-[var(--nv-moon)]/10 px-6 py-16 text-center">
              {deco && <><span aria-hidden className="absolute -right-24 -top-24 h-80 w-80 rounded-full border border-[var(--nv-violet)]/40" /><span aria-hidden className="absolute -right-10 -top-10 h-52 w-52 rounded-full border border-[var(--nv-lav)]/25" /><span aria-hidden className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-[var(--nv-violet)]/15 blur-3xl" /></>}
              <div className="relative max-w-3xl"><Kinetic text={b.title} delay={0.15} className="font-[family-name:var(--nf-display)] text-[clamp(2.6rem,7vw,5.6rem)] font-bold leading-[.95] tracking-tight" /><p className="mx-auto mt-5 max-w-2xl font-[family-name:var(--nf-serif)] text-[clamp(1.1rem,2vw,1.4rem)] italic text-[var(--nv-moon)]/85">{b.dek}</p></div>
            </header>);
          case "article": { const odd = art++ % 2 === 1; return (
            <article key={i} className={`grid gap-6 md:grid-cols-12 ${odd && full ? "md:[&>div]:col-start-5" : ""}`}>
              <div className="md:col-span-8"><h2 className="font-[family-name:var(--nf-display)] text-[clamp(1.5rem,3vw,2.2rem)] font-semibold leading-tight">{b.heading}<Cite ids={b.sourceIds} sources={sources} /></h2>
                {b.paragraphs.map((p, k) => <p key={k} className={`mt-4 font-[family-name:var(--nf-serif)] text-[19px] leading-[1.7] text-[var(--nv-ivory)]/90 ${k === 0 && deco ? "first-letter:float-left first-letter:mr-2 first-letter:font-[family-name:var(--nf-display)] first-letter:text-6xl first-letter:leading-[.8] first-letter:text-[var(--nv-violet)]" : ""}`}>{p}</p>)}</div>
            </article>); }
          case "concept": return (
            <aside key={i} className="relative rounded-[22px] border-l-4 border-[var(--nv-violet)] bg-[var(--nv-amethyst)] p-5 md:ml-[16%] md:w-[60%]">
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
          case "reflection": return (
            <section key={i} className="rounded-[28px] border border-dashed border-[var(--nv-lav)]/50 p-8 text-center">
              <p className="font-[family-name:var(--nf-mono)] text-[11px] uppercase tracking-[.3em] text-[var(--nv-lav)]">Antes de explicar</p>
              <p className="mx-auto mt-3 max-w-2xl font-[family-name:var(--nf-serif)] text-[24px] italic leading-snug">{b.prompt}</p>
            </section>);
        }
      })()}</Reveal>)}
    </div>
  );
}

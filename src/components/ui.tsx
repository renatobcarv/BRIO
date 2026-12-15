import { Ico } from "@/components/hunt-icons";
import { verseFor, type Area } from "@/lib/verses";

export function PageHeader({ eyebrow, title, color = "#fafafa", line, icon }: { eyebrow: string; title: string; color?: string; line?: string; icon?: React.ReactNode }) {
  return (
    <header className="page-header rise mb-5 span-all">
      <p className="label flex items-center gap-2" style={{ color }}>{icon ? (typeof icon === "string" ? <Ico d={icon} size={13} /> : icon) : <span className="h-1.5 w-1.5 war-pulse" style={{ background: color, boxShadow: `0 0 10px ${color}` }} />}{eyebrow}</p>
      <h1 className="font-display text-5xl mt-2">{title}<span style={{ color: color === "#fafafa" ? "#fafafa" : color }}>.</span></h1>
      {line && <p className="text-sm text-muted mt-2">{line}</p>}
    </header>
  );
}

/** Placar do modo caçador: número grande, barra em segmentos e três colunas. Server-safe. */
export function Board({ icon, label, big, unit, sub, bar, stats = [], note, children, art, accent = "#fafafa", accent2 = "#fafafa" }: {
  accent?: string; accent2?: string;
  icon: React.ReactNode; label: string; big: string; unit?: string; sub?: string; bar?: number;
  stats?: [React.ReactNode, string, string, string?][]; note?: React.ReactNode; children?: React.ReactNode; art?: React.ReactNode;
}) {
  const R = accent;
  return (
    <section className="board-v2 rise relative isolate overflow-hidden mb-5 span-all">
      {art}
      <p className="hh-l !mt-0 flex items-center gap-1.5">{typeof icon === "string" ? <Ico d={icon} size={13} /> : icon}{label}</p>
      <p className="num text-[clamp(36px,6vw,52px)] font-semibold leading-none tracking-[-.03em] mt-2">{big}{unit && <span className="text-xl font-normal text-[#71717a]"> {unit}</span>}</p>
      {sub && <p className="text-[14px] text-[#a1a1aa] mt-2">{sub}</p>}
      {bar != null && <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#27272a]" aria-hidden><i className="block h-full rounded-full" style={{ width: `${Math.max(0, Math.min(1, bar)) * 100}%`, background: R === "#fafafa" ? "#fafafa" : R }} /></div>}
      {stats.length > 0 && (
        <div className="grid gap-2.5 mt-5" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0,1fr))` }}>
          {stats.map(([ic, l, v, u]) => (
            <div key={l} className="min-w-0 rounded-[16px] bg-[#09090b]/60 border border-white/[.06] p-3"><p className="text-[12px] text-[#a1a1aa] flex items-center gap-1">{typeof ic === "string" ? <Ico d={ic} size={11} /> : ic}{l}</p><p className="num text-[20px] font-semibold mt-1 truncate" style={{ color: accent2 === "#fafafa" ? "#fafafa" : accent2 }}>{v}</p>{u && <p className="text-[11px] text-[#71717a] truncate">{u}</p>}</div>))}
        </div>)}
      {note && <div className="text-[13px] text-[#a1a1aa] mt-4">{note}</div>}
      {children}
    </section>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`glass p-5 rise ${className}`}>{children}</section>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="font-display italic text-muted text-lg text-center py-8">{children}</p>;
}

export function Ring({ value, size = 120, stroke = 10, color = "#fafafa", children }:
  { value: number; size?: number; stroke?: number; color?: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v)} className="ring-anim"
          style={{ ["--c" as string]: c, transition: "stroke-dashoffset 900ms cubic-bezier(.34,1.56,.64,1)", filter: v > 0 ? `drop-shadow(0 0 6px ${color}88)` : undefined }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

export function Verse({ area }: { area: Area }) {
  const [text, ref] = verseFor(area);
  return (
    <footer className="mt-12 mb-4 text-center rise">
      <p className="font-display italic text-muted text-lg max-w-md mx-auto">“{text}”</p>
      <p className="label mt-2">{ref}</p>
    </footer>
  );
}

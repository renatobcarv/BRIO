"use client";
import { NoteRead, RichNote } from "@/components/rich-note";
import { Candle } from "@/components/meters";
import { useState, useTransition } from "react";
import { addJournal, addStudy, deleteJournal, deleteStudy, updateJournal } from "@/app/(app)/espiritual/actions";
import { Sheet } from "@/components/kit";
import { Card, Empty } from "@/components/ui";
import { shortDate } from "@/lib/date";

export const STUDY_TYPES = { biblia: "Bíblia", publicacao: "Publicação", meio_semana: "Reunião do meio de semana",
  sentinela: "Sentinela", pesquisa: "Pesquisa de tema", outro: "Outro" } as const;
const KINDS = { oracao: "Motivo de oração", gratidao: "Gratidão", reflexao: "Reflexão" } as const;
type Study = { id: string; date: string; type: keyof typeof STUDY_TYPES; material: string | null; minutes: number; takeaway: string | null };
type Journal = { id: string; date: string; kind: keyof typeof KINDS; text: string };

export function StudyTab({ today, studies }: { today: string; studies: Study[] }) {
  const [pending, start] = useTransition();
  const [f, setF] = useState({ date: today, type: "publicacao" as keyof typeof STUDY_TYPES, material: "", minutes: "30", takeaway: "" });
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  return (
    <>
      {(() => { const from = new Date(Date.parse(today + "T12:00:00Z") - 6 * 864e5).toISOString().slice(0, 10), wk = studies.filter((s) => s.date >= from).reduce((a, s) => a + s.minutes, 0), target = 210; return (
        <Card className="mb-4">
          <div className="flex items-center gap-4">
            <Candle pct={wk / target} size={40} />
            <div className="flex-1"><p className="label">Estudo nos últimos 7 dias</p>
              <p className="mt-1"><span className="num text-3xl">{Math.floor(wk / 60)}h{String(wk % 60).padStart(2, "0")}</span> <span className="text-muted text-sm">de 3h30</span></p>
              <p className="text-xs text-muted mt-0.5">{wk >= target ? "A vela está alta. Constância é luz." : "Cada estudo alimenta a chama."}</p></div>
          </div>
        </Card>); })()}
      <Card>
        <p className="label mb-3">Registrar estudo</p>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(STUDY_TYPES) as (keyof typeof STUDY_TYPES)[]).map((t) =>
            <button key={t} className="chip" aria-pressed={f.type === t} onClick={() => setF({ ...f, type: t })}>{STUDY_TYPES[t]}</button>)}
        </div>
        <div className="grid grid-cols-[1fr_6rem] gap-2 mt-3">
          <input type="date" className="field" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} aria-label="Data" />
          <input className="field text-center num" inputMode="numeric" value={f.minutes} onChange={(e) => setF({ ...f, minutes: e.target.value })} aria-label="Minutos" />
        </div>
        <input className="field mt-2" placeholder="Material / referência" value={f.material} onChange={(e) => setF({ ...f, material: e.target.value })} />
        <div className="mt-2"><RichNote value={f.takeaway} onChange={(v) => { setF({ ...f, takeaway: v }); setOk(false); }} placeholder="O que aprendi / como vou aplicar" /></div>
        {f.takeaway.length > 500 && <p className="text-[11px] text-faint mt-1 num">{f.takeaway.length.toLocaleString("pt-BR")} caracteres</p>}
        {err && <p role="alert" className="text-sm text-[#ff6961] mt-2">{err}</p>}
        {ok && <p className="text-sm text-[#30d158] mt-2">Estudo salvo ✓</p>}
        <button className="btn btn-accent w-full mt-3" disabled={pending}
          onClick={() => start(async () => { const e = await addStudy({ ...f, minutes: Number(f.minutes) || 0 }); setErr(e); if (!e) { setOk(true); setF({ ...f, material: "", takeaway: "" }); } })}>Salvar estudo</button>
      </Card>
      <Card className="mt-4">
        <p className="label mb-2">Estudos recentes</p>
        {studies.length === 0 ? <Empty>Seu primeiro estudo registrado aparecerá aqui.</Empty> : (
          <ul className="divide-y divide-white/5">
            {studies.slice(0, 20).map((s) => (
              <li key={s.id} className="py-3">
                <div className="flex items-center gap-3">
                  <span className="text-sm text-muted w-16">{shortDate(s.date)}</span>
                  <span className="flex-1 text-sm">{STUDY_TYPES[s.type]}{s.material ? ` · ${s.material}` : ""}</span>
                  <span className="num text-sm">{s.minutes} min</span>
                  <button className="btn !min-h-9 !px-3 text-muted" aria-label="Excluir" onClick={() => { if (confirm("Excluir?")) start(() => deleteStudy(s.id)); }}>×</button>
                </div>
                {s.takeaway && <Takeaway text={s.takeaway} />}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

export { BibleTab } from "./bible";

const KCOLOR: Record<keyof typeof KINDS, string> = { oracao: "#64d2ff", gratidao: "#ffb21e", reflexao: "#bf5af2" };
const KICON: Record<keyof typeof KINDS, string> = { oracao: "🙏", gratidao: "💛", reflexao: "💭" };
const plain = (t: string) => t.replace(/<[^>]+>/g, " ").replace(/[#*_>`[\]]/g, "").replace(/\s+/g, " ").trim();
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const longDate = (d: string) => cap(new Date(d + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }));

/** Diário: escrever (com data), ver por dia num calendário, filtrar, buscar, ler inteiro e editar. */
export function JournalTab({ entries }: { entries: Journal[] }) {
  const [pending, start] = useTransition();
  const today = new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10);
  const [kind, setKind] = useState<keyof typeof KINDS>("oracao");
  const [text, setText] = useState(""), [date, setDate] = useState(today);
  const [filter, setFilter] = useState<keyof typeof KINDS | "todos">("todos"), [q, setQ] = useState(""), [day, setDay] = useState<string | null>(null);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [open, setOpen] = useState<Journal | null>(null), [editing, setEditing] = useState<{ kind: keyof typeof KINDS; text: string; date: string } | null>(null);
  const written = new Map<string, Journal[]>(); for (const e of entries) written.set(e.date, [...(written.get(e.date) ?? []), e]);
  const list = entries.filter((e) => (filter === "todos" || e.kind === filter) && (!day || e.date === day) && (!q.trim() || plain(e.text).toLowerCase().includes(q.trim().toLowerCase())));
  const groups: [string, Journal[]][] = []; for (const e of list) { const g = groups.find((x) => x[0] === e.date); if (g) g[1].push(e); else groups.push([e.date, [e]]); }
  // Calendário do mês
  const [yy, mm] = month.split("-").map(Number), first = new Date(Date.UTC(yy, mm - 1, 1)), lead = (first.getUTCDay() + 6) % 7, nDays = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  const cells = Array.from({ length: lead + nDays }, (_, i) => (i < lead ? null : `${month}-${String(i - lead + 1).padStart(2, "0")}`));
  const shift = (n: number) => { const d = new Date(Date.UTC(yy, mm - 1 + n, 1)); setMonth(d.toISOString().slice(0, 7)); };
  const streak = (() => { let n = 0, d = today; while (written.has(d)) { n++; d = new Date(Date.parse(d + "T12:00:00Z") - 864e5).toISOString().slice(0, 10); } return n; })();
  const monthCount = entries.filter((e) => e.date.startsWith(month)).length;

  return (
    <>
      {/* Escrever */}
      <Card>
        <div className="flex flex-wrap items-center gap-2">
          {(Object.keys(KINDS) as (keyof typeof KINDS)[]).map((k) => <button key={k} className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>{KICON[k]} {KINDS[k]}</button>)}
          <span className="flex-1" />
          <label className="flex items-center gap-1.5 text-xs text-muted">Data <input type="date" className="field !min-h-9 !w-auto !py-1" value={date} max={today} onChange={(e) => setDate(e.target.value || today)} /></label>
        </div>
        <div className="mt-3"><RichNote value={text} onChange={setText} placeholder="Escreva com calma… Use os botões para título, destaque e textos bíblicos." /></div>
        <button className="btn btn-accent w-full mt-3" disabled={pending || !text.trim()}
          onClick={() => start(async () => { await addJournal(kind, text, date); setText(""); setDate(today); })}>Guardar{date !== today ? ` em ${shortDate(date)}` : ""}</button>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-[300px_1fr]">
        {/* Calendário dos dias escritos */}
        <Card>
          <div className="flex items-center justify-between">
            <button className="btn !min-h-8 !px-2.5" onClick={() => shift(-1)} aria-label="Mês anterior">‹</button>
            <p className="font-display">{cap(first.toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }))}</p>
            <button className="btn !min-h-8 !px-2.5" onClick={() => shift(1)} aria-label="Próximo mês">›</button>
          </div>
          <div className="mt-2 grid grid-cols-7 gap-1 text-center">
            {["S", "T", "Q", "Q", "S", "S", "D"].map((d, i) => <span key={i} className="text-[10px] text-faint">{d}</span>)}
            {cells.map((c, i) => { if (!c) return <span key={i} />; const es = written.get(c) ?? [], on = day === c;
              return <button key={c} onClick={() => setDay(on ? null : c)} className="relative grid h-9 place-items-center rounded-lg text-sm num"
                style={{ background: on ? "#f5f5f7" : es.length ? KCOLOR[es[0].kind] + "33" : "transparent", color: on ? "#000" : c === today ? "#ffb21e" : undefined, fontWeight: c === today ? 700 : undefined }}>
                {+c.slice(8)}{es.length > 0 && !on && <span className="absolute bottom-1 flex gap-0.5">{es.slice(0, 3).map((e) => <i key={e.id} className="h-1 w-1 rounded-full" style={{ background: KCOLOR[e.kind] }} />)}</span>}
              </button>; })}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-center">
            <div className="rounded-lg bg-white/[.04] p-2"><p className="font-display text-xl">{monthCount}</p><p className="text-[10px] text-muted">entradas no mês</p></div>
            <div className="rounded-lg bg-white/[.04] p-2"><p className="font-display text-xl">{streak}🔥</p><p className="text-[10px] text-muted">dias seguidos</p></div>
          </div>
          {day && <button className="mt-2 w-full text-xs text-muted underline" onClick={() => setDay(null)}>Ver todos os dias</button>}
        </Card>

        {/* Lista por dia */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <input className="field !min-h-9 min-w-0 flex-1" placeholder="Buscar no diário…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar" />
            {(["todos", ...Object.keys(KINDS)] as (keyof typeof KINDS | "todos")[]).map((k) => <button key={k} className="chip !min-h-9 text-xs" aria-pressed={filter === k} onClick={() => setFilter(k)}>{k === "todos" ? "Todos" : `${KICON[k]} ${KINDS[k]}`}</button>)}
          </div>
          {groups.length === 0 ? <Card className="mt-3"><Empty>{entries.length ? "Nada com esse filtro." : "Um coração que agradece começa por escrever."}</Empty></Card> : groups.map(([d, es]) => (
            <div key={d} className="mt-4">
              <p className="mb-2 text-xs font-semibold text-muted">{longDate(d)}</p>
              <div className="grid gap-2">
                {es.map((e) => (
                  <button key={e.id} onClick={() => { setOpen(e); setEditing(null); }} className="glass rounded-[12px] border-l-4 p-3 text-left transition hover:bg-white/[.04]" style={{ borderLeftColor: KCOLOR[e.kind] }}>
                    <span className="text-[11px] font-semibold" style={{ color: KCOLOR[e.kind] }}>{KICON[e.kind]} {KINDS[e.kind]}</span>
                    <span className="mt-1 block line-clamp-3 text-sm text-white/80">{plain(e.text)}</span>
                    <span className="mt-1 block text-[11px] text-muted">Toque para ler ou editar</span>
                  </button>))}
              </div>
            </div>))}
        </div>
      </div>

      {/* Ler / editar */}
      <Sheet open={!!open} onClose={() => { setOpen(null); setEditing(null); }} title={open ? `${KICON[open.kind]} ${KINDS[open.kind]}` : ""} accent={open ? KCOLOR[open.kind] : "#ffb21e"}>
        {open && (editing ? (
          <div className="grid gap-3">
            <div className="flex flex-wrap gap-2">{(Object.keys(KINDS) as (keyof typeof KINDS)[]).map((k) => <button key={k} className="chip" aria-pressed={editing.kind === k} onClick={() => setEditing({ ...editing, kind: k })}>{KICON[k]} {KINDS[k]}</button>)}</div>
            <label className="grid gap-1 text-xs text-muted">Data<input type="date" className="field" value={editing.date} max={today} onChange={(e) => setEditing({ ...editing, date: e.target.value || editing.date })} /></label>
            <RichNote value={editing.text} onChange={(t) => setEditing({ ...editing, text: t })} placeholder="Escreva…" />
            <div className="flex gap-2">
              <button className="btn flex-1" onClick={() => setEditing(null)}>Cancelar</button>
              <button className="btn btn-accent flex-1" disabled={pending || !editing.text.trim()} onClick={() => start(async () => { await updateJournal(open.id, editing.kind, editing.text, editing.date); setOpen(null); setEditing(null); })}>{pending ? "Salvando…" : "Salvar"}</button>
            </div>
          </div>
        ) : (
          <div>
            <p className="text-xs text-muted">{longDate(open.date)}</p>
            <div className="mt-3 text-[15px] leading-relaxed"><NoteRead text={open.text} clamp={100000} /></div>
            <div className="mt-5 flex gap-2">
              <button className="btn text-[#ff6961]" onClick={() => { if (confirm("Excluir esta entrada?")) start(async () => { await deleteJournal(open.id); setOpen(null); }); }}>Excluir</button>
              <span className="flex-1" />
              <button className="btn btn-accent" onClick={() => setEditing({ kind: open.kind, text: open.text, date: open.date })}>✎ Editar</button>
            </div>
          </div>
        ))}
      </Sheet>
    </>
  );
}

/** Anotação longa: mostra o começo e expande. Mantém as quebras de linha. */
function Takeaway({ text }: { text: string }) {
  return <div className="mt-1"><NoteRead text={text} clamp={420} /></div>;
}

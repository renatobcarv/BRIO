"use client";
import { useState, useTransition } from "react";
import { motion } from "motion/react";
import { createCustom } from "@/app/(app)/desafios/actions";
import { LIFE_AREAS, type CItem } from "@/lib/challenges";

type Row = { label: string; target: string; unit: string; check: boolean };
const toRow = (it: CItem): Row => ({ label: it.label, target: String(it.target).replace(".", ","), unit: it.unit, check: !!it.check });

/** "Monte seu desafio": escolha a área da vida, as metas do dia e dê um nome. */
export function Builder({ onDone }: { onDone: (id: string) => void }) {
  const [area, setArea] = useState(LIFE_AREAS[0].key);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [goal, setGoal] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const ideas = LIFE_AREAS.find((a) => a.key === area)!.ideas;
  const valid = name.trim().length >= 2 && rows.length > 0 && rows.every((r) => r.label.trim() && (r.check || Number(r.target.replace(",", ".")) > 0));
  const set = (i: number, patch: Partial<Row>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  return (
    <div className="grid gap-5">
      <div>
        <p className="text-[10px] font-bold tracking-[.35em] text-white/45">1 · ÁREA DA VIDA</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {LIFE_AREAS.map((a) => <button key={a.key} onClick={() => setArea(a.key)} aria-pressed={area === a.key} className="min-h-9 rounded-full border px-3 text-[12.5px]"
            style={area === a.key ? { background: "#bf8cff", color: "#000", borderColor: "transparent" } : { borderColor: "rgba(255,255,255,.14)" }}>{a.label}</button>)}
        </div>
        <p className="mt-3 text-[11px] text-white/45">Ideias para {LIFE_AREAS.find((a) => a.key === area)!.label.toLowerCase()} (toque para adicionar):</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {ideas.map((it) => <button key={it.key} disabled={rows.length >= 8} onClick={() => setRows([...rows, toRow(it)])} className="min-h-9 rounded-full border border-dashed border-white/20 px-3 text-[12px] text-white/75">+ {it.label}{it.check ? "" : ` · ${it.target} ${it.unit}`}</button>)}
        </div>
      </div>

      <div>
        <p className="text-[10px] font-bold tracking-[.35em] text-white/45">2 · METAS DE CADA DIA</p>
        <div className="mt-2 grid gap-2">
          {rows.map((r, i) => (
            <motion.div key={i} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-[1fr_auto] gap-2 rounded-[10px] border border-white/[.08] p-2">
              <input className="field !min-h-10" aria-label="Meta" placeholder="Ex.: Ler a Bíblia" value={r.label} maxLength={40} onChange={(e) => set(i, { label: e.target.value })} />
              <button aria-label="Remover meta" className="h-10 w-10 text-white/50" onClick={() => setRows(rows.filter((_, j) => j !== i))}>✕</button>
              <div className="col-span-2 flex items-center gap-2">
                <button onClick={() => set(i, { check: !r.check })} aria-pressed={r.check} className="min-h-9 rounded-full border border-white/15 px-3 text-[12px]">{r.check ? "Sim/não" : "Quantidade"}</button>
                {!r.check && <>
                  <input className="field !min-h-9 w-20 text-right" inputMode="decimal" aria-label="Quantidade" value={r.target} onChange={(e) => set(i, { target: e.target.value })} />
                  <input className="field !min-h-9 w-20" aria-label="Unidade" placeholder="unid." maxLength={10} value={r.unit} onChange={(e) => set(i, { unit: e.target.value })} />
                </>}
              </div>
            </motion.div>))}
          {rows.length < 8 && <button onClick={() => setRows([...rows, { label: "", target: "1", unit: "", check: true }])} className="min-h-11 rounded-[10px] border border-dashed border-white/20 text-[13px] text-white/70">+ Meta em branco</button>}
        </div>
      </div>

      <div>
        <p className="text-[10px] font-bold tracking-[.35em] text-white/45">3 · NOME</p>
        <input className="field mt-2" placeholder="Ex.: Homem de Palavra" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} aria-label="Nome do desafio" />
        <textarea className="field mt-2" rows={2} maxLength={200} placeholder="Objetivo: o que você vai ganhar? Ex.: corpo forte, mente afiada e disciplina de aço." value={goal} onChange={(e) => setGoal(e.target.value)} aria-label="Objetivo" />
        <textarea className="field mt-2" rows={2} maxLength={160} placeholder="Resumo do desafio (opcional)" value={desc} onChange={(e) => setDesc(e.target.value)} aria-label="Descrição" />
      </div>

      {err && <p role="alert" className="text-[13px] text-[#ff8a80]">{err}</p>}
      <button className="min-h-14 rounded-[12px] bg-white text-[15px] font-semibold text-black disabled:opacity-40" disabled={!valid || pending}
        onClick={() => start(async () => {
          const r = await createCustom({ name, desc, goal, area: LIFE_AREAS.find((a) => a.key === area)!.label, items: rows.map((x) => ({ label: x.label, target: x.check ? 1 : Number(x.target.replace(",", ".")), unit: x.unit, check: x.check })) });
          if (r.error || !r.id) setErr(r.error ?? "Não foi possível criar."); else onDone(r.id);
        })}>Criar desafio</button>
      <p className="text-[11px] text-white/40">Desafios próprios usam exatamente as metas que você definir, em qualquer duração, e também rendem XP e medalha. O dia de descanso (ex.: 1 a cada 3) você escolhe ao começar.</p>
    </div>
  );
}

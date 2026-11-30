"use client";
import { useMemo, useRef, useState, useTransition } from "react";
import { motion } from "motion/react";
import { deleteGoalDoc, goalDocUrl, saveGoalPlan, setPlanDeposit, uploadGoalDoc } from "@/app/(app)/metas/actions";
import { planFromSheet, schedule, type GoalPlan } from "@/lib/goal-plan";
import type { GoalRow } from "@/lib/goals";

const A = "#ffb21e", IN = "#30d158", RED = "#ff453a";
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const lab = (m: string) => `${MES[+m.slice(5, 7) - 1]}/${m.slice(2, 4)}`;
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

/** Gráfico de linhas: saldo planejado (tracejado) × saldo real, com a meta no topo. */
function Chart({ rows, target }: { rows: { m: string; planned: number; actual: number | null; isNow: boolean; note?: string }[]; target: number }) {
  const W = 640, H = 200, P = 8, max = Math.max(target, ...rows.map((r) => r.planned), ...rows.map((r) => r.actual ?? 0)) * 1.05 || 1;
  const x = (i: number) => P + (i / Math.max(1, rows.length - 1)) * (W - P * 2), y = (v: number) => H - P - (v / max) * (H - P * 2);
  const line = (vals: (number | null)[]) => vals.map((v, i) => (v == null ? null : `${x(i)},${y(v)}`)).filter(Boolean).join(" ");
  const now = rows.findIndex((r) => r.isNow);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Saldo planejado e real ao longo do plano">
      <line x1={P} x2={W - P} y1={y(target)} y2={y(target)} stroke={IN} strokeOpacity=".5" strokeDasharray="4 4" />
      <text x={W - P} y={y(target) - 5} textAnchor="end" fontSize="11" fill={IN}>meta {brl(target)}</text>
      {rows.map((r, i) => r.note && <line key={r.m} x1={x(i)} x2={x(i)} y1={P} y2={H - P} stroke="rgba(255,255,255,.08)" />)}
      {now >= 0 && <line x1={x(now)} x2={x(now)} y1={P} y2={H - P} stroke="rgba(255,255,255,.45)" strokeDasharray="2 3" />}
      <polyline points={line(rows.map((r) => r.planned))} fill="none" stroke="rgba(255,255,255,.45)" strokeWidth="2" strokeDasharray="5 4" />
      <motion.polyline points={line(rows.map((r) => r.actual))} fill="none" stroke={A} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2 }} style={{ filter: `drop-shadow(0 0 6px ${A}88)` }} />
    </svg>
  );
}

/** Plano de aportes e documentos dentro de uma meta. */
export function GoalPlanView({ goal, today }: { goal: GoalRow; today: string }) {
  const [plan, setPlan] = useState<GoalPlan | null>(goal.plan ?? null);
  const [tab, setTab] = useState<"plano" | "docs">(goal.plan ? "plano" : "docs");
  const [msg, setMsg] = useState("");
  const [busy, start] = useTransition();
  const sheet = useRef<HTMLInputElement>(null), docIn = useRef<HTMLInputElement>(null);
  const target = Number(goal.target) || 0;
  const s = useMemo(() => (plan ? schedule(plan, target, today) : null), [plan, target, today]);
  const docs = goal.docs ?? [];

  const importSheet = async (f: File) => {
    setMsg("");
    try {
      const readXlsx = (await import("read-excel-file")).default;
      const rows = /\.csv$/i.test(f.name) ? (await f.text()).split(/\r?\n/).map((l) => l.split(/[;,]/)) : ((await readXlsx(f)) as unknown[][]);
      const r = planFromSheet(rows);
      if (!r) { setMsg("Não achei a tabela. A planilha precisa de uma coluna “Mês” e outra de depósito mínimo."); return; }
      setPlan(r.plan);
      start(async () => { const e = await saveGoalPlan(goal.id, r.plan, r.target); setMsg(e ?? `Plano importado: ${r.plan.rows.length} meses${r.target ? `, meta de ${brl(r.target)}` : ""}.`); if (!e) setTab("plano"); });
    } catch { setMsg("Não consegui ler esse arquivo. Use .xlsx ou .csv."); }
  };
  const setReal = (m: string, v: string) => {
    if (!plan) return;
    const real = v.trim() === "" ? null : Number(v.replace(/\./g, "").replace(",", "."));
    if (real != null && !Number.isFinite(real)) return;
    const next = { ...plan, rows: plan.rows.map((r) => (r.m === m ? { ...r, real } : r)) };
    setPlan(next);
    const bal = schedule(next, target, today).balance;
    start(async () => { const e = await setPlanDeposit(goal.id, m, real, bal); if (e) setMsg(e); });
  };
  const open = (path: string) => start(async () => { const u = await goalDocUrl(path); if (u) window.open(u, "_blank", "noopener"); else setMsg("Não foi possível abrir o documento."); });
  const upload = (f: File) => { const fd = new FormData(); fd.set("id", goal.id); fd.set("file", f); start(async () => { const e = await uploadGoalDoc(fd); setMsg(e ?? "Documento anexado."); }); };

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-1 rounded-[12px] bg-white/[.05] p-1">
        {([["plano", "Plano de aportes"], ["docs", `Documentos · ${docs.length}`]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} aria-pressed={tab === k} className="relative min-h-11 rounded-[9px] text-[13px] font-semibold">
            {tab === k && <motion.span layoutId="plan-tab" className="absolute inset-0 rounded-[9px] bg-white" />}
            <span className={`relative ${tab === k ? "text-black" : "text-white/60"}`}>{l}</span>
          </button>))}
      </div>
      {msg && <p role="status" className="text-[13px] text-white/75">{msg}</p>}

      {tab === "plano" && (!plan || !s ? (
        <div className="rounded-[12px] border border-dashed border-white/20 p-5 text-center">
          <p className="font-semibold">Importe o plano da sua planilha</p>
          <p className="text-[13px] text-white/55 mt-1">Uma coluna “Mês” (ex.: dez/2026), uma de depósito mínimo e, se quiser, depósito real e checkpoints. Rendimento e meta podem vir no topo.</p>
          <button className="btn btn-accent mt-4" disabled={busy} onClick={() => sheet.current?.click()}>Importar planilha (.xlsx/.csv)</button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-[10px] bg-white/[.04] p-3"><p className="text-[10px] font-bold tracking-[.2em] text-white/45">SALDO REAL</p><p className="num text-lg mt-1" style={{ color: A }}>{brl(s.balance)}</p></div>
            <div className="rounded-[10px] bg-white/[.04] p-3"><p className="text-[10px] font-bold tracking-[.2em] text-white/45">{s.ahead >= 0 ? "ADIANTADO" : "ATRASADO"}</p><p className="num text-lg mt-1" style={{ color: s.ahead >= 0 ? IN : RED }}>{brl(Math.abs(s.ahead))}</p></div>
            <div className="rounded-[10px] bg-white/[.04] p-3"><p className="text-[10px] font-bold tracking-[.2em] text-white/45">FALTA</p><p className="num text-lg mt-1">{brl(s.left)}</p></div>
          </div>
          <div className="rounded-[12px] border border-white/[.08] p-3">
            <Chart rows={s.rows} target={target} />
            <div className="mt-1 flex flex-wrap gap-3 text-[11px] text-white/55"><span className="flex items-center gap-1.5"><i className="h-0.5 w-4" style={{ background: A }} />saldo real</span><span className="flex items-center gap-1.5"><i className="h-0.5 w-4 border-t border-dashed border-white/60" />planejado</span><span>rendimento {(plan.rate * 100).toFixed(1).replace(".", ",")}% a.m.</span></div>
            {!s.reachesTarget && <p className="mt-2 text-[12px]" style={{ color: RED }}>Só com os mínimos, o plano termina em {brl(s.finalPlanned)}: abaixo da meta. Reveja aportes ou prazo.</p>}
          </div>

          {/* Checkpoints */}
          {s.rows.some((r) => r.note) && (
            <div>
              <p className="label mb-2">Checkpoints</p>
              <ol className="relative ml-2 border-l border-white/[.1]">
                {s.rows.filter((r) => r.note).map((r) => (
                  <li key={r.m} className="relative pl-4 pb-3">
                    <i className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full" style={{ background: r.past ? A : "#070708", border: `2px solid ${r.past ? A : "rgba(255,255,255,.35)"}` }} />
                    <p className="text-[11px] font-bold tracking-[.15em]" style={{ color: r.isNow ? A : "rgba(255,255,255,.5)" }}>{lab(r.m).toUpperCase()}{r.isNow ? " · AGORA" : ""}</p>
                    <p className="text-[14px] mt-0.5">{r.note}</p>
                  </li>))}
              </ol>
            </div>
          )}

          {/* Tabela mês a mês */}
          <div>
            <p className="label mb-2">Depósitos mês a mês</p>
            <div className="overflow-hidden rounded-[10px] border border-white/[.08]">
              <div className="grid grid-cols-[64px_1fr_1fr_1fr] gap-2 bg-white/[.04] px-3 py-2 text-[10px] font-bold tracking-[.1em] text-white/45"><span>MÊS</span><span>MÍNIMO</span><span>REAL</span><span className="text-right">SALDO</span></div>
              <ul className="max-h-[420px] overflow-y-auto">
                {s.rows.map((r) => (
                  <li key={r.m} className={`grid grid-cols-[64px_1fr_1fr_1fr] items-center gap-2 border-t border-white/[.05] px-3 py-1.5 text-[13px] ${r.isNow ? "bg-[#ffb21e14]" : ""}`}>
                    <span className="num" style={{ color: r.isNow ? A : undefined }}>{lab(r.m)}</span>
                    <span className="num text-white/60">{brl(r.min)}</span>
                    <input inputMode="decimal" aria-label={`Depósito real de ${lab(r.m)}`} defaultValue={r.real ?? ""} placeholder={r.past ? "—" : ""} onBlur={(e) => { if (e.target.value !== String(r.real ?? "")) setReal(r.m, e.target.value); }}
                      className="field !min-h-9 !px-2 num text-[13px]" style={r.real != null ? { color: r.real >= r.min ? IN : RED } : undefined} />
                    <span className="num text-right text-white/80">{r.actual != null ? brl(r.actual) : <span className="text-white/35">{brl(r.planned)}</span>}</span>
                  </li>))}
              </ul>
            </div>
            <p className="text-[11px] text-white/40 mt-1.5">Preencha o depósito real de cada mês. Verde: bateu o mínimo; vermelho: ficou abaixo. O progresso da meta passa a ser o saldo real com rendimento.</p>
          </div>
          <button className="btn" disabled={busy} onClick={() => sheet.current?.click()}>Reimportar planilha</button>
        </>
      ))}

      {tab === "docs" && (
        <div className="grid gap-2">
          {docs.length === 0 && <p className="text-[13px] text-white/55">Anexe o PDF do plano, orçamentos de fornecedores ou a planilha. Fica no seu cofre privado.</p>}
          {docs.map((d) => (
            <div key={d.path} className="flex items-center gap-3 rounded-[10px] bg-white/[.04] px-3 py-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[8px] text-[10px] font-bold" style={{ background: /pdf/.test(d.type) || /\.pdf$/i.test(d.name) ? "#ff453a33" : "#30d15833" }}>{(d.name.split(".").pop() ?? "").toUpperCase().slice(0, 4)}</span>
              <button className="min-w-0 flex-1 text-left" onClick={() => open(d.path)}><span className="block truncate text-[14px]">{d.name}</span><span className="block text-[11px] text-white/45">{Math.round(d.size / 1024)} KB · toque para abrir</span></button>
              {/\.(xlsx|xls|csv)$/i.test(d.name) && <span className="text-[11px] text-white/40">planilha</span>}
              <button aria-label={`Remover ${d.name}`} className="h-9 w-9 text-white/40" disabled={busy} onClick={() => { if (confirm(`Remover “${d.name}”?`)) start(async () => { setMsg((await deleteGoalDoc(goal.id, d.path)) ?? "Documento removido."); }); }}>✕</button>
            </div>))}
          <button className="btn btn-accent" disabled={busy} onClick={() => docIn.current?.click()}>{busy ? "Enviando…" : "+ Anexar documento"}</button>
        </div>
      )}

      <input ref={sheet} type="file" accept=".xlsx,.csv" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) { importSheet(f); if (/\.xlsx$/i.test(f.name)) upload(f); } e.target.value = ""; }} />
      <input ref={docIn} type="file" accept=".pdf,.xlsx,.xls,.csv,image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
    </div>
  );
}

"use client";
import { useState } from "react";
import { motion } from "motion/react";
import type { FinCategory } from "@/lib/settings";

type Row = { month: string; kind: string; amount: number; category: string | null };
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const IN = "#30d158", OUT = "#ff9f0a";

function Spark({ values, color }: { values: number[]; color: string }) {
  const max = Math.max(1, ...values), w = 84, h = 26;
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * w},${h - (v / max) * (h - 3) - 1.5}`).join(" ");
  return <svg width={w} height={h} aria-hidden><polyline points={pts} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" /><circle cx={w} cy={h - (values.at(-1)! / max) * (h - 3) - 1.5} r="2.5" fill={color} /></svg>;
}

/** Relatórios: receitas × despesas mês a mês e a tendência de cada categoria. */
export function Reports({ rows, months, cats }: { rows: Row[]; months: string[]; cats: FinCategory[] }) {
  const [sel, setSel] = useState(months.length - 1);
  const byM = months.map((m) => { const l = rows.filter((r) => r.month === m); const inc = l.filter((r) => r.kind === "receita").reduce((a, r) => a + r.amount, 0), exp = l.filter((r) => r.kind !== "receita").reduce((a, r) => a + r.amount, 0); return { m, inc, exp, net: inc - exp }; });
  const max = Math.max(1, ...byM.flatMap((x) => [x.inc, x.exp]));
  const totInc = byM.reduce((a, x) => a + x.inc, 0), totExp = byM.reduce((a, x) => a + x.exp, 0), withData = byM.filter((x) => x.inc || x.exp).length || 1;
  const last6 = months.slice(-6);
  const catRows = cats.filter((c) => c.kind !== "receita").map((c) => { const vals = last6.map((m) => rows.filter((r) => r.month === m && r.category === c.key && r.kind !== "receita").reduce((a, r) => a + r.amount, 0));
    const prev = vals.slice(0, -1).filter(Boolean), avg = prev.length ? prev.reduce((a, v) => a + v, 0) / prev.length : 0, cur = vals.at(-1)!;
    return { c, vals, cur, avg, delta: avg ? (cur - avg) / avg : 0, total: vals.reduce((a, v) => a + v, 0) }; }).filter((x) => x.total > 0).sort((a, b) => b.total - a.total);
  const s = byM[sel];

  return (
    <div className="grid gap-4">
      <section className="glass rise p-5">
        <div className="flex items-baseline justify-between"><p className="label">Receitas × despesas · 12 meses</p><span className="flex gap-3 text-[11px] text-white/55"><span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm" style={{ background: IN }} />receitas</span><span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm" style={{ background: OUT }} />despesas</span></span></div>
        <div className="mt-4 flex h-40 items-end gap-1.5" role="img" aria-label="Gráfico de receitas e despesas por mês">
          {byM.map((x, i) => (
            <button key={x.m} onClick={() => setSel(i)} aria-label={`${MES[+x.m.slice(5, 7) - 1]}: receitas ${brl(x.inc)}, despesas ${brl(x.exp)}`} className="flex h-full flex-1 flex-col justify-end gap-1">
              <span className="flex flex-1 items-end justify-center gap-[2px]">
                <motion.i className="w-1/2 rounded-t-[3px]" style={{ background: IN, opacity: sel === i ? 1 : 0.55 }} initial={{ height: 0 }} animate={{ height: `${(x.inc / max) * 100}%` }} transition={{ delay: i * 0.03, type: "spring", stiffness: 120, damping: 20 }} />
                <motion.i className="w-1/2 rounded-t-[3px]" style={{ background: OUT, opacity: sel === i ? 1 : 0.55 }} initial={{ height: 0 }} animate={{ height: `${(x.exp / max) * 100}%` }} transition={{ delay: i * 0.03 + 0.05, type: "spring", stiffness: 120, damping: 20 }} />
              </span>
              <span className={`text-[9px] ${sel === i ? "text-white" : "text-white/40"}`}>{MES[+x.m.slice(5, 7) - 1]}</span>
            </button>))}
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div><p className="label">Entrou</p><p className="num text-[15px]" style={{ color: IN }}>{brl(s.inc)}</p></div>
          <div><p className="label">Saiu</p><p className="num text-[15px]">{brl(s.exp)}</p></div>
          <div><p className="label">Sobra</p><p className="num text-[15px]" style={{ color: s.net >= 0 ? IN : "#ff453a" }}>{brl(s.net)}</p></div>
        </div>
        <p className="mt-3 text-[12px] text-white/50 text-center">{MES[+s.m.slice(5, 7) - 1]}/{s.m.slice(2, 4)} · média mensal: entra {brl(totInc / withData)}, sai {brl(totExp / withData)} · poupança média {totInc ? Math.round(((totInc - totExp) / totInc) * 100) : 0}%</p>
      </section>

      <section className="glass rise p-5">
        <p className="label">Tendência por categoria · 6 meses</p>
        {catRows.length === 0 ? <p className="mt-3 text-[13px] text-white/50">Sem despesas no período.</p> : (
          <ul className="mt-3 grid gap-2">
            {catRows.map(({ c, vals, cur, avg, delta }) => (
              <li key={c.key} className="flex items-center gap-3">
                <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.color }} />
                <span className="min-w-0 flex-1"><span className="block truncate text-[14px]">{c.label}</span><span className="block text-[11px] text-white/45">média {brl(avg)}</span></span>
                <Spark values={vals} color={c.color} />
                <span className="w-[74px] shrink-0 text-right"><span className="num block text-[13px]">{brl(cur)}</span>
                  {avg > 0 && Math.abs(delta) >= 0.05 && <span className="block text-[11px]" style={{ color: delta > 0 ? "#ff453a" : IN }}>{delta > 0 ? "▲" : "▼"} {Math.round(Math.abs(delta) * 100)}%</span>}</span>
              </li>))}
          </ul>)}
        <p className="mt-3 text-[11.5px] text-white/40">Vermelho: este mês acima da sua média dos meses anteriores. Verde: abaixo.</p>
      </section>
    </div>
  );
}

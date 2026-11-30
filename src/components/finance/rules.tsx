"use client";
import { useEffect, useState, useTransition } from "react";
import { deleteRule, getRules, saveRule } from "@/app/(app)/financas/actions";
import type { FinCategory } from "@/lib/settings";
import type { FinRule } from "@/lib/fin-rules";

/** Regras de categorização: cada linha diz "se a descrição contém X, a categoria é Y". */
export function RulesManager({ cats }: { cats: FinCategory[] }) {
  const [rules, setRules] = useState<FinRule[] | null>(null);
  const [match, setMatch] = useState("");
  const [cat, setCat] = useState(cats.find((c) => c.kind !== "receita")?.key ?? "");
  const [msg, setMsg] = useState("");
  const [busy, start] = useTransition();
  const label = (k: string) => cats.find((c) => c.key === k);
  useEffect(() => { getRules().then(setRules); }, []);
  const add = () => start(async () => {
    const kind = label(cat)?.kind as FinRule["kind"];
    const n = await saveRule({ match, category: cat, kind });
    setMsg(`Regra criada${n ? ` e aplicada em ${n} lançamento${n > 1 ? "s" : ""}` : ""}.`); setMatch(""); setRules(await getRules());
  });
  return (
    <div className="grid gap-4">
      <p className="text-[13px] text-white/60">Quando a descrição contém o trecho, o lançamento entra na categoria certa sozinho: no extrato, no Open Finance e quando você corrige um lançamento.</p>
      <div className="grid gap-2 rounded-[12px] border border-white/[.08] p-3">
        <input className="field" placeholder='Trecho da descrição (ex.: "ifood", "uber", "netflix")' value={match} onChange={(e) => setMatch(e.target.value)} maxLength={60} aria-label="Trecho da descrição" />
        <select className="field" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Categoria">
          {cats.map((c) => <option key={c.key} value={c.key}>{c.label}{c.kind === "receita" ? " (receita)" : ""}</option>)}
        </select>
        <button className="btn btn-accent" disabled={busy || match.trim().length < 2 || !cat} onClick={add}>Criar regra e aplicar nos antigos</button>
        {msg && <p role="status" className="text-[12.5px] text-white/70">{msg}</p>}
      </div>
      <div>
        <p className="label mb-2">Suas regras · {rules?.length ?? 0}</p>
        {rules && rules.length === 0 && <p className="text-[13px] text-white/45">Nenhuma ainda. Dica: ao corrigir a categoria de um lançamento, o BRIO oferece criar a regra.</p>}
        <ul className="grid gap-1.5">
          {(rules ?? []).map((r) => { const c = label(r.category); return (
            <li key={r.match} className="flex items-center gap-3 rounded-[10px] bg-white/[.04] px-3 py-2.5">
              <span className="min-w-0 flex-1 truncate text-[14px]">“{r.match}”</span>
              <span className="text-white/35">→</span>
              <span className="flex items-center gap-1.5 text-[13px]"><i className="h-2 w-2 rounded-full" style={{ background: c?.color ?? "#888" }} />{c?.label ?? r.category}</span>
              <button aria-label={`Apagar regra ${r.match}`} className="h-9 w-9 text-white/40" disabled={busy} onClick={() => start(async () => { await deleteRule(r.match); setRules(await getRules()); })}>✕</button>
            </li>); })}
        </ul>
      </div>
    </div>
  );
}

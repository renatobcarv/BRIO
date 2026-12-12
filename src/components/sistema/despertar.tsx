"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { CATALOG, KINDS, S_RANKS, awakenStats, suggestAnchors, type Lvl, type Profile, type Weak } from "@/lib/sistema";
import { saveProfile } from "@/app/(app)/sistema/actions";

const WEAK: [Weak, string][] = [["manha", "Começo do dia (acordo atrasado)"], ["noite", "À noite (chego cansado e largo)"], ["fds", "Fim de semana"], ["cansaco", "Quando estou cansado ou estressado"], ["celular", "Celular e distrações"], ["comeco", "Começo bem e desisto em dias"]];
const AREAS: [keyof Profile["levels"], string, string[]][] = [
  ["corpo", "Corpo", ["Parado há meses", "Treino às vezes", "Treino 2–3x/semana", "Treino com constância", "Atleta disciplinado"]],
  ["mente", "Mente", ["Não estudo nada", "Estudo raramente", "Algumas vezes por semana", "Quase todo dia", "Estudo profundo diário"]],
  ["espirito", "Espírito", ["Distante", "Leio às vezes", "Leio e oro com alguma regularidade", "Rotina espiritual firme", "Vida espiritual profunda e constante"]],
  ["financas", "Finanças", ["Não sei para onde vai", "Anoto às vezes", "Controlo o básico", "Orçamento em dia", "Patrimônio crescendo com plano"]],
];
type Init = Partial<Profile>;

export function Despertar({ modules = {}, init, onCancel }: { modules?: Partial<Record<string, boolean>>; init?: Init; onCancel?: () => void }) {
  const r = useRouter();
  const [step, setStep] = useState(init ? 1 : 0), [err, setErr] = useState<string | null>(null), [pending, start] = useTransition();
  const [p, setP] = useState<Omit<Profile, "createdAt">>({
    purpose: init?.purpose ?? "", identity: init?.identity ?? "", wake: init?.wake ?? "06:00", sleep: init?.sleep ?? "23:00",
    workStart: init?.workStart === undefined ? "08:00" : init.workStart, workEnd: init?.workEnd === undefined ? "18:00" : init.workEnd, free: init?.free ?? 60,
    levels: init?.levels ?? { corpo: 2, mente: 2, espirito: 3, financas: 2 }, weak: init?.weak ?? [], anchors: init?.anchors ?? [], custom: init?.custom ?? [], tone: init?.tone ?? "firme",
  });
  const [customTxt, setCustomTxt] = useState("");
  const set = <K extends keyof typeof p>(k: K, v: (typeof p)[K]) => setP((x) => ({ ...x, [k]: v }));
  const sugg = useMemo(() => suggestAnchors(p.levels, modules), [p.levels, modules]);
  const total = p.anchors.length + p.custom.length;
  const STEPS = 7;
  const canNext = [true, p.purpose.trim().length >= 3, !!p.wake && !!p.sleep, true, true, total >= 1 && total <= 5, true, true][step];
  const go = (n: number) => { setErr(null); if (n === 5 && !p.anchors.length && !p.custom.length) set("anchors", sugg); setStep(n); };
  const finish = () => start(async () => { const e = await saveProfile(p); if (e) setErr(e); else { onCancel?.(); r.refresh(); } });

  return (
    <div className="sis-win relative mx-auto max-w-2xl overflow-hidden p-5 sm:p-8">
      <div className="mb-5 flex items-center justify-between">
        <p className="sis-mono text-[11px] tracking-[.3em] text-[var(--sis)]">SISTEMA · DESPERTAR</p>
        {step > 0 && step < 7 && <p className="sis-mono text-[11px] text-muted">{step}/{STEPS - 1}</p>}
      </div>
      {step > 0 && step < 7 && <div className="mb-6 h-[3px] overflow-hidden rounded-full bg-white/10"><motion.i className="block h-full bg-[var(--sis)]" animate={{ width: `${(step / (STEPS - 1)) * 100}%` }} /></div>}
      <AnimatePresence mode="wait">
        <motion.div key={step} initial={{ opacity: 0, y: 14, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -10, filter: "blur(6px)" }} transition={{ duration: 0.35 }}>
          {step === 0 && <div className="py-6 text-center">
            <motion.p initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.2 }} className="sis-mono text-xs tracking-[.4em] text-[var(--sis)]">[ NOTIFICAÇÃO ]</motion.p>
            <h1 className="mt-4 text-3xl font-bold leading-tight sm:text-4xl">O Sistema quer conhecer você.</h1>
            <p className="mx-auto mt-4 max-w-md text-[15px] text-muted">Seis perguntas, uns 4 minutos. A partir delas o BRIO monta suas missões todos os dias, cobra quando você falhar e sobe seu rank quando você provar constância.</p>
            <p className="mx-auto mt-3 max-w-md text-[13px] text-faint">Responda com honestidade. O Sistema só é tão bom quanto a verdade que recebe.</p>
            <button onClick={() => go(1)} className="sis-btn mt-8">Aceitar</button>
          </div>}

          {step === 1 && <div className="space-y-5">
            <Q t="Qual é o seu propósito?" s="O que você quer construir no próximo ano. Isso aparece nas suas missões." />
            <textarea className="field min-h-24 w-full" maxLength={300} placeholder="Ex.: Prover bem para minha família, ter um corpo forte e crescer espiritualmente." value={p.purpose} onChange={(e) => set("purpose", e.target.value)} />
            <Q t="Quem você quer ser?" s="Uma frase de identidade. Não o que fazer, mas quem se tornar." />
            <input className="field w-full" maxLength={300} placeholder="Ex.: Um homem disciplinado, que cumpre a palavra." value={p.identity} onChange={(e) => set("identity", e.target.value)} />
          </div>}

          {step === 2 && <div className="space-y-5">
            <Q t="Como é a sua rotina real?" s="Os prazos das missões se encaixam nela." />
            <div className="grid grid-cols-2 gap-3">
              <Lbl t="Acordo às"><input type="time" className="field w-full" value={p.wake} onChange={(e) => set("wake", e.target.value)} /></Lbl>
              <Lbl t="Durmo às"><input type="time" className="field w-full" value={p.sleep} onChange={(e) => set("sleep", e.target.value)} /></Lbl>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.workStart != null} onChange={(e) => { set("workStart", e.target.checked ? "08:00" : null); set("workEnd", e.target.checked ? "18:00" : null); }} /> Tenho horário de trabalho fixo</label>
            {p.workStart != null && <div className="grid grid-cols-2 gap-3">
              <Lbl t="Começo"><input type="time" className="field w-full" value={p.workStart} onChange={(e) => set("workStart", e.target.value)} /></Lbl>
              <Lbl t="Termino"><input type="time" className="field w-full" value={p.workEnd ?? ""} onChange={(e) => set("workEnd", e.target.value)} /></Lbl>
            </div>}
            <Lbl t={`Tempo livre de verdade por dia: ${p.free >= 60 ? `${Math.floor(p.free / 60)}h${p.free % 60 ? String(p.free % 60).padStart(2, "0") : ""}` : `${p.free} min`}`}>
              <input type="range" min={15} max={240} step={15} value={p.free} onChange={(e) => set("free", +e.target.value)} className="w-full accent-[var(--sis)]" />
            </Lbl>
          </div>}

          {step === 3 && <div className="space-y-5">
            <Q t="Seu ponto de partida" s="Seja honesto. Começar abaixo é melhor do que fingir e desistir." />
            {AREAS.map(([k, label, desc]) => <div key={k}>
              <div className="flex items-baseline justify-between"><p className="text-sm font-semibold">{label}</p><p className="text-xs text-muted">{desc[p.levels[k] - 1]}</p></div>
              <div className="mt-2 grid grid-cols-5 gap-1.5">{[1, 2, 3, 4, 5].map((n) => <button key={n} onClick={() => set("levels", { ...p.levels, [k]: n as Lvl })} className={`sis-mono h-9 rounded-md border text-sm transition ${p.levels[k] >= n ? "border-[var(--sis)] bg-[var(--sis)]/20 text-white" : "border-white/10 text-muted"}`}>{n}</button>)}</div>
            </div>)}
          </div>}

          {step === 4 && <div className="space-y-4">
            <Q t="Onde você costuma falhar?" s="O Sistema ajusta prazos e alivia ou reforça nesses pontos." />
            <div className="grid gap-2">{WEAK.map(([k, t]) => { const on = p.weak.includes(k); return <button key={k} onClick={() => set("weak", on ? p.weak.filter((x) => x !== k) : [...p.weak, k])} className={`rounded-xl border px-4 py-3 text-left text-sm transition ${on ? "border-[var(--sis)] bg-[var(--sis)]/15" : "border-white/10 hover:bg-white/5"}`}>{on ? "◆ " : "◇ "}{t}</button>; })}</div>
          </div>}

          {step === 5 && <div className="space-y-4">
            <Q t="Suas missões inegociáveis" s="Até 4 do catálogo + suas próprias, no máximo 5. Poucas e sempre cumpridas vencem muitas e ignoradas." />
            <div className="grid grid-cols-2 gap-2">{KINDS.map((k) => { const c = CATALOG[k], on = p.anchors.includes(k), sug = sugg.includes(k); return (
              <button key={k} onClick={() => set("anchors", on ? p.anchors.filter((x) => x !== k) : p.anchors.length < 4 && total < 5 ? [...p.anchors, k] : p.anchors)} className={`relative rounded-xl border p-3 text-left text-sm transition ${on ? "border-[var(--sis)] bg-[var(--sis)]/15" : "border-white/10 hover:bg-white/5"}`}>
                <span className="text-lg">{c.icon}</span><span className="mt-1 block font-semibold">{c.label}</span>
                {sug && <span className="sis-mono absolute right-2 top-2 text-[9px] text-[var(--sis)]">SUGERIDA</span>}
              </button>); })}</div>
            <div>
              <p className="text-xs text-muted">Missão própria (marcada por você)</p>
              <div className="mt-1 flex gap-2"><input className="field flex-1" maxLength={80} placeholder="Ex.: Orar ao acordar" value={customTxt} onChange={(e) => setCustomTxt(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && customTxt.trim().length > 1 && total < 5) { set("custom", [...p.custom, customTxt.trim()]); setCustomTxt(""); } }} />
                <button className="btn" disabled={customTxt.trim().length < 2 || total >= 5 || p.custom.length >= 3} onClick={() => { set("custom", [...p.custom, customTxt.trim()]); setCustomTxt(""); }}>Adicionar</button></div>
              <div className="mt-2 flex flex-wrap gap-1.5">{p.custom.map((c, i) => <button key={i} onClick={() => set("custom", p.custom.filter((_, j) => j !== i))} className="rounded-full border border-white/15 px-3 py-1 text-xs">{c} ✕</button>)}</div>
            </div>
            <p className={`sis-mono text-xs ${total > 5 ? "text-[#ff6961]" : "text-muted"}`}>{total}/5 missões</p>
          </div>}

          {step === 6 && <div className="space-y-4">
            <Q t="Como o Sistema deve falar com você?" s="Dá para mudar depois." />
            {([["duro", "Duro", "Direto, exigente, sem rodeios. Cobra como um treinador."], ["firme", "Firme e gentil", "Exige, mas encoraja. Cobra como um mentor."]] as const).map(([k, t, d]) =>
              <button key={k} onClick={() => set("tone", k)} className={`w-full rounded-xl border p-4 text-left transition ${p.tone === k ? "border-[var(--sis)] bg-[var(--sis)]/15" : "border-white/10 hover:bg-white/5"}`}><p className="font-semibold">{t}</p><p className="mt-0.5 text-sm text-muted">{d}</p></button>)}
          </div>}

          {step === 7 && <Reveal p={p} />}
        </motion.div>
      </AnimatePresence>
      {err && <p className="mt-4 text-sm text-[#ff6961]">{err}</p>}
      {step > 0 && <div className="mt-8 flex items-center justify-between gap-3">
        <button className="btn text-muted" onClick={() => (step === 1 && onCancel ? onCancel() : go(step - 1))}>{step === 1 && onCancel ? "Cancelar" : "Voltar"}</button>
        {step < 7 ? <button className="sis-btn" disabled={!canNext} onClick={() => go(step + 1)}>{step === 6 ? "Concluir avaliação" : "Continuar"}</button>
          : <button className="sis-btn" disabled={pending} onClick={finish}>{pending ? "Gerando missões…" : "Receber minhas missões"}</button>}
      </div>}
    </div>
  );
}

function Reveal({ p }: { p: Pick<Profile, "levels" | "anchors" | "custom" | "purpose"> }) {
  const st = awakenStats(p), r = S_RANKS[0];
  return (
    <div className="text-center">
      <p className="sis-mono text-xs tracking-[.4em] text-[var(--sis)]">[ AVALIAÇÃO CONCLUÍDA ]</p>
      <motion.p initial={{ scale: 2.4, opacity: 0, filter: "blur(10px)" }} animate={{ scale: 1, opacity: 1, filter: "blur(0px)" }} transition={{ delay: 0.3, type: "spring", stiffness: 160, damping: 14 }}
        className="sis-mono mt-4 text-7xl font-black" style={{ color: r.color, textShadow: `0 0 40px ${r.color}88` }}>E</motion.p>
      <p className="text-sm text-muted">Rank inicial · {r.motto}</p>
      <div className="mx-auto mt-6 grid max-w-sm gap-2.5 text-left">{Object.entries(st).map(([k, v], i) => (
        <div key={k}><div className="flex justify-between text-xs"><span>{k}</span><span className="sis-mono">{v}</span></div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10"><motion.i className="block h-full rounded-full bg-[var(--sis)]" initial={{ width: 0 }} animate={{ width: `${v}%` }} transition={{ delay: 0.6 + i * 0.15, duration: 0.8 }} /></div></div>))}</div>
      <p className="mx-auto mt-6 max-w-sm text-sm text-muted">{p.anchors.length + p.custom.length} missões diárias. Para subir ao Rank D: 5 dias completos seguidos.</p>
    </div>
  );
}
const Q = ({ t, s }: { t: string; s: string }) => <div><h2 className="text-xl font-bold">{t}</h2><p className="mt-1 text-sm text-muted">{s}</p></div>;
const Lbl = ({ t, children }: { t: string; children: React.ReactNode }) => <label className="block"><span className="mb-1 block text-xs text-muted">{t}</span>{children}</label>;

"use client";
import { useTransition } from "react";
import { buySkill, trainAttr } from "@/app/(app)/mascote-actions";
import { ACTS } from "@/lib/combat";
import { SKILL_PRICE, TRAIN, TRAIN_MAX, trainCost, type Training } from "@/lib/upgrades";
import { STAGES } from "@/lib/pet";
import { SkillArt } from "./skill-art";

const A = "#ffb21e";
const Bar = ({ v }: { v: number }) => <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-white/10"><i className="block h-full rounded-full" style={{ width: `${(v / TRAIN_MAX) * 100}%`, background: A }} /></span>;

/** Treino: Ouro vira atributo permanente, com custo que sobe a cada nível. */
export function TrainingShop({ training, gold, ready, onMsg }: { training: Training; gold: number; ready: boolean; onMsg: (m: string) => void }) {
  const [pending, start] = useTransition();
  return (
    <div className="mt-4 grid gap-2 sm:grid-cols-2">
      {TRAIN.map((t) => { const lv = training[t.key] ?? 0, max = lv >= TRAIN_MAX, cost = trainCost(t.key, lv), can = gold >= cost;
        return (
          <div key={t.key} className="rounded-[16px] border border-white/10 bg-[#0c0c0f] p-3">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/[.05] text-xl">{t.icon}</span>
              <span className="min-w-0 flex-1"><span className="flex items-baseline justify-between"><b className="text-[14px]">{t.name}</b><span className="text-[11px] text-white/50">Nível {lv}/{TRAIN_MAX}</span></span>
                <span className="block text-[11.5px] text-white/55">{t.desc} · hoje <b className="text-white/80">+{lv * t.per}{t.unit}</b></span><Bar v={lv} /></span>
            </div>
            <button disabled={pending || !ready || max || !can} className="btn btn-accent mt-3 w-full !min-h-10 text-[13px] disabled:opacity-40"
              onClick={() => start(async () => onMsg((await trainAttr(t.key)) ?? `${t.name} subiu para o nível ${lv + 1}!`))}>
              {max ? "Nível máximo" : can ? `Treinar · ◉ ${cost}` : `◉ ${cost} · faltam ${cost - gold}`}
            </button>
          </div>); })}
      <p className="text-[12px] text-white/40 sm:col-span-2">O treino é permanente e soma com a fase e os itens. Cada nível custa mais que o anterior.</p>
    </div>);
}

/** Habilidades: liberam sozinhas quando o mascote evolui, ou antes, comprando com Ouro. */
export function SkillShop({ owned, stage, gold, ready, onMsg }: { owned: string[]; stage: number; gold: number; ready: boolean; onMsg: (m: string) => void }) {
  const [pending, start] = useTransition();
  return (
    <div className="mt-4 grid gap-3 xl:grid-cols-2">
      {ACTS.map((a) => { const byStage = a.stage <= stage, bought = owned.includes(a.key), price = SKILL_PRICE[a.key], can = !!price && gold >= price, have = byStage || bought;
        return (
          <div key={a.key} className="flex flex-wrap items-center gap-3 rounded-2xl border p-3" style={{ borderColor: have ? A + "55" : "rgba(255,255,255,.08)", background: have ? "linear-gradient(100deg,#ffb21e12,transparent 60%)" : "#0c0c0f" }}>
            <SkillArt skill={a.key} icon={a.icon} className={`size-16 border border-white/10 sm:size-20 ${have ? "" : "saturate-50 opacity-80"}`} />
            <span className="min-w-0 flex-1"><b className="block text-[14px]">{a.name}</b>
              <span className="block text-[12px] text-white/60">{a.desc}{a.cd > 0 && a.cd < 99 ? ` Recarga ${a.cd} turnos.` : ""}</span>
              <span className="block text-[11px] text-white/40">{a.stage === 0 ? "Desde o início" : a.stage > 5 ? "Exclusiva da loja" : `Libera grátis na fase ${STAGES[a.stage]?.name ?? a.stage + 1}`}</span></span>
            {have ? <span className="shrink-0 text-[12px] font-semibold" style={{ color: A }}>✓ Liberada</span>
              : <button disabled={pending || !ready || !can} className="btn btn-accent shrink-0 !min-h-10 !px-3 text-[12px] disabled:opacity-40"
                  onClick={() => start(async () => onMsg((await buySkill(a.key)) ?? `${a.name} liberada! Já vale na próxima masmorra.`))}>◉ {price}</button>}
          </div>); })}
    </div>);
}

"use client";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { CATALOG, S_RANKS, fullDay, valueOf, type Day, type Facts, type Mission, type Profile } from "@/lib/sistema";
import { regenerate, savePush, sendFeedback, toggleManual } from "@/app/(app)/sistema/actions";
import { Despertar } from "./despertar";

type Rank = { idx: number; total: number; best: number; streak: number; trial: { streak: number; needStreak: number; total: number; needTotal: number; pct: number } | null };
const SRC: Record<Mission["source"], [string, string]> = { base: ["DIÁRIA", "var(--sis)"], correcao: ["CORREÇÃO", "#ff453a"], oculta: ["OCULTA", "#bf5af2"], prova: ["PROVA", "#ffd60a"] };
const nowMinSP = () => { const p = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()); return +p.slice(0, 2) * 60 + +p.slice(3, 5); };
const toMin = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const fmtLeft = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}` : `${m} min`);
const fmtVal = (m: Mission, v: number) => (m.kind === "manual" ? "" : m.kind === "agua" ? `${(v / 1000).toLocaleString("pt-BR")}/${(m.target / 1000).toLocaleString("pt-BR")} L` : `${Math.min(v, m.target).toLocaleString("pt-BR")}/${m.target.toLocaleString("pt-BR")} ${m.unit}`);

export function Painel({ profile, day, facts, rank, rate, difficulty, needFeedback, push, vapid, modules }: {
  profile: Profile; day: Day | null; facts: Facts; rank: Rank; rate: number | null; difficulty: number; needFeedback: boolean; push: boolean; vapid: string | null; modules: Partial<Record<string, boolean>>;
}) {
  const r = useRouter();
  const [now, setNow] = useState<number | null>(null), [editing, setEditing] = useState(false), [pending, start] = useTransition(), [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { setNow(nowMinSP()); const id = setInterval(() => setNow(nowMinSP()), 30000); return () => clearInterval(id); }, []);
  if (editing) return <Despertar modules={modules} init={profile} onCancel={() => setEditing(false)} />;
  const R = S_RANKS[rank.idx], N = S_RANKS[rank.idx + 1];
  const ms = day?.missions ?? [], req = ms.filter((m) => m.source !== "oculta"), doneN = req.filter((m) => day!.done.includes(m.id)).length, complete = fullDay(day ?? undefined);
  const act = (fn: () => Promise<string | null>) => start(async () => { const e = await fn(); setMsg(e); if (!e) r.refresh(); });

  return (
    <div className="space-y-4 pb-10">
      {/* Cabeçalho: rank, sequência, cumprimento */}
      <section className="sis-win relative overflow-hidden p-5 sm:p-6">
        <div className="sis-scan pointer-events-none absolute inset-0" aria-hidden />
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="sis-mono text-[11px] tracking-[.35em] text-[var(--sis)]">SISTEMA</p>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{complete ? "Missões do dia concluídas." : `${doneN} de ${req.length} missões cumpridas`}</h1>
            <p className="mt-1 text-sm text-muted">{profile.identity || profile.purpose}</p>
          </div>
          <div className="shrink-0 text-center">
            <p className="sis-mono text-5xl font-black leading-none sm:text-6xl" style={{ color: R.color, textShadow: `0 0 28px ${R.color}77` }}>{R.id}</p>
            <p className="sis-mono mt-1 text-[10px] tracking-widest text-muted">RANK</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2">
          <Stat k="Sequência" v={`${rank.streak} ${rank.streak === 1 ? "dia" : "dias"}`} />
          <Stat k="Cumprimento 7d" v={rate == null ? "—" : `${Math.round(rate * 100)}%`} />
          <Stat k="Dificuldade" v={`${Math.round(difficulty * 100)}%`} />
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10"><motion.i className="block h-full rounded-full" style={{ background: complete ? "#30d158" : "var(--sis)" }} initial={{ width: 0 }} animate={{ width: `${req.length ? (doneN / req.length) * 100 : 0}%` }} transition={{ type: "spring", stiffness: 80, damping: 18 }} /></div>
      </section>

      {/* Briefing */}
      {day?.briefing && <section className="sis-win p-4">
        <p className="sis-mono text-[10px] tracking-[.3em] text-[var(--sis)]">[ BRIEFING ]</p>
        <Typed text={day.briefing} />
      </section>}

      {/* Missões */}
      <section className="space-y-2.5">
        <AnimatePresence>{ms.map((m, i) => {
          const v = valueOf(m, facts, day!.manual), ok = day!.done.includes(m.id), pct = Math.min(1, v / m.target), left = now == null ? null : toMin(m.deadline) - now;
          const late = !ok && left != null && left < 0, [badge, color] = SRC[m.source], icon = m.kind === "manual" ? "◆" : CATALOG[m.kind].icon;
          return (
            <motion.article key={m.id} layout initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.06 }}
              className={`sis-win relative overflow-hidden p-4 ${ok ? "sis-done" : ""}`} style={{ borderColor: ok ? "#30d15866" : late ? "#ff453a66" : undefined }}>
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/5 text-lg">{ok ? "✓" : icon}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="sis-mono rounded px-1.5 py-0.5 text-[9px] tracking-widest" style={{ color, border: `1px solid ${color}66` }}>{badge}</span>
                    <span className={`sis-mono text-[10px] ${late ? "text-[#ff6961]" : "text-muted"}`}>{ok ? "CONCLUÍDA" : late ? `PRAZO ${m.deadline} ENCERRADO` : left != null ? `até ${m.deadline} · faltam ${fmtLeft(left)}` : `até ${m.deadline}`}</span>
                    <span className="sis-mono ml-auto text-[10px] text-[var(--sis)]">+{m.xp} XP</span>
                  </div>
                  <h3 className={`mt-1.5 font-semibold leading-snug ${ok ? "text-white/60 line-through decoration-white/30" : ""}`}>{m.title}</h3>
                  <p className="mt-0.5 text-[13px] text-muted">{m.detail}</p>
                  {m.kind !== "manual" && <div className="mt-2.5 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10"><motion.i className="block h-full rounded-full" style={{ background: ok ? "#30d158" : color }} initial={{ width: 0 }} animate={{ width: `${pct * 100}%` }} /></div>
                    <span className="sis-mono text-[11px] text-muted">{fmtVal(m, v)}</span>
                  </div>}
                </div>
              </div>
              <div className="mt-3 flex justify-end gap-2">
                {m.kind === "manual"
                  ? <button disabled={pending} onClick={() => act(() => toggleManual(m.id))} className={ok ? "btn text-muted" : "sis-btn !py-1.5 text-sm"}>{ok ? "Desfazer" : "Concluir"}</button>
                  : !ok && m.href && <Link href={m.href} className="sis-btn !py-1.5 text-sm">Registrar →</Link>}
              </div>
            </motion.article>);
        })}</AnimatePresence>
        {!ms.length && <p className="sis-win p-4 text-sm text-muted">Nenhuma missão hoje. Abra o perfil e escolha suas missões inegociáveis.</p>}
      </section>

      {complete && <motion.section initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="sis-win border-[#30d15855] p-5 text-center">
        <p className="sis-mono text-[11px] tracking-[.35em] text-[#30d158]">[ DIA COMPLETO ]</p>
        <p className="mt-2 text-lg font-semibold">+30 XP de Disciplina. Fiel no pouco hoje.</p>
      </motion.section>}

      {/* Prova de promoção */}
      {N && rank.trial && <section className="sis-win p-5">
        <div className="flex items-baseline justify-between"><p className="sis-mono text-[11px] tracking-[.3em]" style={{ color: N.color }}>[ PROVA DE PROMOÇÃO · {N.id} ]</p><p className="sis-mono text-xs text-muted">{Math.round(rank.trial.pct * 100)}%</p></div>
        <p className="mt-1 text-sm text-muted">{N.motto}</p>
        <Bar label={`Dias completos seguidos`} v={rank.trial.streak} max={rank.trial.needStreak} c={N.color} />
        <Bar label={`Dias completos no total`} v={rank.trial.total} max={rank.trial.needTotal} c={N.color} />
        <p className="mt-2 text-xs text-faint">Melhor sequência até hoje: {rank.best} dias.</p>
      </section>}
      {!N && <section className="sis-win p-5 text-center"><p className="sis-mono text-sm" style={{ color: R.color }}>RANK MÁXIMO</p><p className="text-sm text-muted">{R.motto}</p></section>}

      {/* Recalibração semanal */}
      {needFeedback && <section className="sis-win p-5">
        <p className="sis-mono text-[11px] tracking-[.3em] text-[var(--sis)]">[ RECALIBRAÇÃO SEMANAL ]</p>
        <p className="mt-1 font-semibold">Como foi a dificuldade desta semana?</p>
        <p className="text-sm text-muted">Amanhã o Sistema ajusta as metas com base nisso e no seu cumprimento.</p>
        <div className="mt-3 grid grid-cols-3 gap-2">{(["leve", "justa", "pesada"] as const).map((f) => <button key={f} disabled={pending} onClick={() => act(() => sendFeedback(f))} className="btn capitalize">{f}</button>)}</div>
      </section>}

      <PushCard on={push} vapid={vapid} />

      <section className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-faint">
        <span>Missões {day?.gen === "ia" ? "personalizadas pela IA" : "geradas pelas regras do seu perfil"} · conferidas com seus registros.</span>
        <span className="flex gap-2">
          <button className="underline" disabled={pending} onClick={() => { if (confirm("Gerar as missões de hoje de novo?")) act(regenerate); }}>Gerar de novo</button>
          <button className="underline" onClick={() => setEditing(true)}>Refazer avaliação</button>
        </span>
      </section>
      {msg && <p className="text-sm text-[#ff6961]">{msg}</p>}
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) { return <div className="rounded-lg border border-white/10 bg-white/[.03] px-3 py-2"><p className="sis-mono text-[9.5px] uppercase tracking-widest text-faint">{k}</p><p className="sis-mono mt-0.5 text-lg font-bold">{v}</p></div>; }
function Bar({ label, v, max, c }: { label: string; v: number; max: number; c: string }) {
  return <div className="mt-3"><div className="flex justify-between text-xs"><span className="text-muted">{label}</span><span className="sis-mono">{v}/{max}</span></div>
    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10"><motion.i className="block h-full rounded-full" style={{ background: c }} initial={{ width: 0 }} animate={{ width: `${Math.min(1, v / max) * 100}%` }} /></div></div>;
}
function Typed({ text }: { text: string }) {
  const [n, setN] = useState(0);
  useEffect(() => { setN(0); const id = setInterval(() => setN((x) => (x >= text.length ? (clearInterval(id), x) : x + 2)), 18); return () => clearInterval(id); }, [text]);
  return <p className="mt-1.5 text-[15px] leading-relaxed">{text.slice(0, n)}<span className="sis-caret" aria-hidden>{n < text.length ? "▍" : ""}</span></p>;
}

const b64 = (s: string) => { const p = "=".repeat((4 - (s.length % 4)) % 4), raw = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from([...raw].map((c) => c.charCodeAt(0))); };
function PushCard({ on, vapid }: { on: boolean; vapid: string | null }) {
  const [state, setState] = useState<"?" | "on" | "off" | "denied" | "unsupported">("?"), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !vapid) { setState("unsupported"); return; }
    if (Notification.permission === "denied") { setState("denied"); return; }
    navigator.serviceWorker.register("/sw.js").then((reg) => reg.pushManager.getSubscription()).then((s) => setState(s && on ? "on" : "off")).catch(() => setState("unsupported"));
  }, [on, vapid]);
  const toggle = async () => {
    setBusy(true); setErr(null);
    try {
      const reg = await navigator.serviceWorker.register("/sw.js"); await navigator.serviceWorker.ready;
      if (state === "on") { const s = await reg.pushManager.getSubscription(); if (s) { const e = await savePush(s.toJSON(), false); await s.unsubscribe(); if (e) setErr(e); } setState("off"); }
      else {
        if ((await Notification.requestPermission()) !== "granted") { setState("denied"); return; }
        const s = (await reg.pushManager.getSubscription()) ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(vapid!) });
        const e = await savePush(s.toJSON(), true); if (e) setErr(e); else setState("on");
      }
    } catch { setErr("Não foi possível ativar neste aparelho."); } finally { setBusy(false); }
  };
  return (
    <section className="sis-win flex flex-wrap items-center justify-between gap-3 p-4">
      <div className="min-w-0"><p className="font-semibold">Notificações do Sistema</p>
        <p className="text-sm text-muted">{state === "unsupported" ? (vapid ? "No iPhone, instale o BRIO na tela inicial (Compartilhar → Adicionar à Tela de Início) para receber." : "Ainda não configurado no servidor.") : state === "denied" ? "Bloqueadas no navegador. Libere nas configurações do site." : "7h30: missões do dia. 19h30: o que ainda falta antes do prazo."}</p>
        {err && <p className="text-xs text-[#ff6961]">{err}</p>}</div>
      {(state === "on" || state === "off") && <button disabled={busy} onClick={toggle} className={state === "on" ? "btn" : "sis-btn"}>{busy ? "…" : state === "on" ? "Desativar" : "Ativar"}</button>}
    </section>
  );
}

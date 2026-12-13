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

export function Painel({ profile, day, facts, rank, rate, difficulty, needFeedback, push, vapid, modules, rotina }: {
  rotina?: React.ReactNode; profile: Profile; day: Day | null; facts: Facts; rank: Rank; rate: number | null; difficulty: number; needFeedback: boolean; push: boolean; vapid: string | null; modules: Partial<Record<string, boolean>>;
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
      {/* Cabeçalho no padrão da Home: resumo + cartões de vidro */}
      <section>
        <h2 className="text-[clamp(24px,4vw,34px)] font-semibold tracking-[-.03em]">{complete ? "Dia completo." : `${doneN} de ${req.length} missões cumpridas`}</h2>
        {(profile.identity || profile.purpose) && <p className="mt-1 text-[15px] text-muted">{profile.identity || profile.purpose}</p>}
        <div className="hh-cards !mt-5 lg:!grid-cols-4">
          <div className="hh-card"><div className="hh-vis"><span className="text-5xl font-semibold leading-none tracking-[-.04em]">{R.id}</span></div><p className="hh-l">Rank atual</p><p className="hh-v">{R.name}</p><p className="hh-s">{N ? `Próximo: ${N.id}` : "Rank máximo"}</p></div>
          <div className="hh-card"><div className="hh-vis"><span className="hh-bars !mb-0">{Array.from({ length: 7 }, (_, i) => <i key={i} style={{ background: i < Math.min(7, rank.streak) ? "#fafafa" : "#27272a", flexGrow: 1 }} />)}</span></div><p className="hh-l">Sequência</p><p className="hh-v num">{rank.streak} {rank.streak === 1 ? "dia" : "dias"}</p><p className="hh-s">Melhor: {rank.best}</p></div>
          <div className="hh-card"><div className="hh-vis" /><p className="hh-l">Cumprimento · 7 dias</p><p className="hh-v num">{rate == null ? "—" : `${Math.round(rate * 100)}%`}</p><p className="hh-s">Dificuldade {Math.round(difficulty * 100)}%</p></div>
          <div className="hh-card"><div className="hh-vis"><div className="h-2 w-full overflow-hidden rounded-full bg-[#27272a]"><motion.i className="block h-full rounded-full" style={{ background: complete ? "#30d158" : "#fafafa" }} initial={{ width: 0 }} animate={{ width: `${req.length ? (doneN / req.length) * 100 : 0}%` }} transition={{ type: "spring", stiffness: 80, damping: 18 }} /></div></div><p className="hh-l">Hoje</p><p className="hh-v num">{doneN}/{req.length}</p><p className="hh-s">missões</p></div>
        </div>
      </section>

      {/* O Sistema diz: avisos e cobranças autônomas */}
      {day?.vigia && day.vigia.notes.length > 0 && <section className="space-y-2.5" aria-label="O Sistema diz">
        <div className="flex items-baseline justify-between"><h2 className="text-[20px] font-semibold tracking-[-.02em]">O Sistema diz</h2>
          <span className="text-[12px] text-muted">atualizado às {new Date(day.vigia.at).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" })}</span></div>
        {day.vigia.notes.map((n, i) => (
          <Link key={i} href={n.href} className="hh-card !min-h-0 !flex-row items-center gap-3 !p-4">
            <span className="h-10 w-1 shrink-0 rounded-full" style={{ background: n.level === "cobranca" ? "#ff453a" : n.level === "alerta" ? "#ff9f0a" : "#30d158" }} />
            <span className="min-w-0 flex-1"><span className="block text-[12px] text-muted">{n.area} · {n.level === "cobranca" ? "Cobrança" : n.level === "alerta" ? "Atenção" : "Reconhecimento"}</span>
              <span className="mt-0.5 block text-[15px] leading-snug">{n.text}</span></span>
            <span className="text-lg text-muted">›</span>
          </Link>))}
      </section>}

      {/* Briefing */}
      {day?.briefing && <section className="sis-win p-4">
        <p className="hh-l !mt-0">Briefing do dia</p>
        <Typed text={day.briefing} />
      </section>}

      {/* Missões */}
      <section className="space-y-2.5">
        <AnimatePresence>{ms.map((m, i) => {
          const v = valueOf(m, facts, day!.manual), ok = day!.done.includes(m.id), pct = Math.min(1, v / m.target), left = now == null ? null : toMin(m.deadline) - now;
          const late = !ok && left != null && left < 0, [badge, color] = SRC[m.source], icon = m.kind === "manual" ? "◆" : CATALOG[m.kind].icon;
          return (
            <motion.article key={m.id} layout initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.06 }}
              className={`sis-win relative overflow-hidden p-5 ${ok ? "sis-done" : ""}`} style={{ borderColor: ok ? "#30d15866" : late ? "#ff453a66" : undefined }}>
              <div className="flex items-start gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#27272a] text-lg">{ok ? "✓" : icon}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full px-2.5 py-0.5 text-[11px] font-medium" style={{ color: m.source === "base" ? "#d4d4d8" : color, background: m.source === "base" ? "#27272a" : `${color}1f` }}>{badge[0] + badge.slice(1).toLowerCase()}</span>
                    <span className={`text-[12px] ${late ? "text-[#ff6961]" : "text-muted"}`}>{ok ? "Concluída" : late ? `Prazo ${m.deadline} encerrado` : left != null ? `até ${m.deadline} · faltam ${fmtLeft(left)}` : `até ${m.deadline}`}</span>
                    <span className="ml-auto text-[12px] text-muted num">+{m.xp} XP</span>
                  </div>
                  <h3 className={`mt-2 text-[16px] font-semibold leading-snug ${ok ? "text-white/60 line-through decoration-white/30" : ""}`}>{m.title}</h3>
                  <p className="mt-0.5 text-[13px] text-muted">{m.detail}</p>
                  {m.kind !== "manual" && <div className="mt-2.5 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10"><motion.i className="block h-full rounded-full" style={{ background: ok ? "#30d158" : "#fafafa" }} initial={{ width: 0 }} animate={{ width: `${pct * 100}%` }} /></div>
                    <span className="text-[12px] text-muted num">{fmtVal(m, v)}</span>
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

      {/* Hábitos e rotina do dia: parte do mesmo pacote do Sistema */}
      {rotina && <section id="rotina" className="pt-2"><h2 className="mb-3 text-[20px] font-semibold tracking-[-.02em]">Hábitos e rotina</h2>{rotina}</section>}

      {complete && <motion.section initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="sis-win border-[#30d15855] p-5 text-center">
        <p className="hh-l !mt-0 !text-[#30d158]">Dia completo</p>
        <p className="mt-2 text-lg font-semibold">+30 XP de Disciplina. Fiel no pouco hoje.</p>
      </motion.section>}

      {/* Prova de promoção */}
      {N && rank.trial && <section className="sis-win p-5">
        <div className="flex items-baseline justify-between"><p className="font-semibold">Prova de promoção · Rank {N.id}</p><p className="text-sm text-muted">{Math.round(rank.trial.pct * 100)}%</p></div>
        <p className="mt-1 text-sm text-muted">{N.motto}</p>
        <Bar label={`Dias completos seguidos`} v={rank.trial.streak} max={rank.trial.needStreak} c={N.color} />
        <Bar label={`Dias completos no total`} v={rank.trial.total} max={rank.trial.needTotal} c={N.color} />
        <p className="mt-2 text-xs text-faint">Melhor sequência até hoje: {rank.best} dias.</p>
      </section>}
      {!N && <section className="sis-win p-5 text-center"><p className="font-semibold">Rank máximo</p><p className="text-sm text-muted">{R.motto}</p></section>}

      {/* Recalibração semanal */}
      {needFeedback && <section className="sis-win p-5">
        <p className="hh-l !mt-0">Recalibração semanal</p>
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

function Bar({ label, v, max, c }: { label: string; v: number; max: number; c: string }) {
  return <div className="mt-3"><div className="flex justify-between text-xs"><span className="text-muted">{label}</span><span className="num">{v}/{max}</span></div>
    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10"><motion.i className="block h-full rounded-full" style={{ background: c === "" ? c : "#fafafa" }} initial={{ width: 0 }} animate={{ width: `${Math.min(1, v / max) * 100}%` }} /></div></div>;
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

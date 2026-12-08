"use client";
import Image from "next/image";
import { useEffect, useRef, useState, useTransition, type CSSProperties } from "react";
import { createFromConsult, previewProgram } from "@/app/(app)/treino/coach-actions";
import { previewDiet, saveDietPlan } from "@/app/(app)/corpo/diet-actions";
import { ExerciseThumb } from "@/components/body/exercise-media";
import { FOCUS, REFS, type Focus, type TrainAnswers } from "@/lib/coach";
import { GREET, GREET_DIET, HANDOFF, reactTo } from "@/lib/consult-talk";
import { MESTRE, NUTRI } from "@/lib/personas";
import { GOALS, MUSCLES, PHASE_KINDS, type Goal, type Muscle } from "@/lib/training";

const A = "#ffb21e";
type Diet = { sex: "m" | "f"; age: number; cm: number; kg: number; meals: number; likes: string; dislikes: string; restrictions: string; budget: "economico" | "normal" | "livre"; cook: "pouco" | "medio" | "muito"; dietGoal?: "perder" | "manter" | "ganhar" | "recomp"; targetKg?: number; weeks?: number };
type Opt<T> = { v: T; l: string; d?: string };
type Q = { who: "treino" | "dieta"; key: string; ask: string; why?: string; opts?: Opt<unknown>[]; multi?: number; input?: "number" | "text"; unit?: string; skip?: boolean; when?: (a: Record<string, unknown>) => boolean };

/** O plano começa JÁ: semana 1 = esta semana (segunda-feira atual, no horário de Brasília). */
const GOAL_D: Record<Goal, string> = {
  powerbuilding: "Ficar mais forte e mais bonito ao mesmo tempo", forca: "Subir a carga nos básicos", hipertrofia: "Ganhar músculo visível",
  recomposicao: "Perder gordura e ganhar músculo juntos", emagrecimento: "Perder gordura sem perder músculo", condicionamento: "Fôlego e disposição", hibrido: "Correr bem e treinar força",
};
const thisMonday = () => { const d = new Date(Date.now() - 3 * 36e5); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
const Qs: Q[] = [
  { who: "treino", key: "goal", ask: "Daqui a 3 meses, o que você quer ver de diferente?", why: "Um objetivo principal por vez. Ele decide repetições, volume e se a dieta vai em déficit ou superávit.", opts: (Object.keys(GOALS) as Goal[]).map((g) => ({ v: g, l: GOALS[g], d: GOAL_D[g] })) },
  { who: "treino", key: "runs", when: (a) => a.goal === "hibrido", ask: "Quantas corridas por semana você consegue?", why: "Maioria leve, uma forte. Corrida e força convivem bem quando bem distribuídas.", opts: [2, 3, 4, 5].map((n) => ({ v: n, l: `${n} corridas` })) },
  { who: "treino", key: "runGoal", when: (a) => a.goal === "hibrido", ask: "E na corrida, qual o objetivo?", opts: [{ v: "saude", l: "Saúde e fôlego" }, { v: "5k", l: "Correr 5 km bem" }, { v: "10k", l: "10 km" }, { v: "21k", l: "Meia maratona (21 km)" }] },
  { who: "treino", key: "style", ask: "Que tipo de treino te faz querer voltar amanhã?", why: "Os dois funcionam; o melhor é o que você segue com vontade.", opts: [{ v: "moderno", l: "Moderno", d: "Máquinas, polias e variedade" }, { v: "oldschool", l: "Old school", d: "Barra, básicos pesados, poucos exercícios, séries retas" }] },
  { who: "treino", key: "focus", ask: "Quer um foco nos levantamentos básicos?", why: "Especializar = treinar o levantamento mais vezes por semana, com pesado, volume e técnica.", opts: (Object.keys(FOCUS) as Focus[]).map((f) => ({ v: f, l: FOCUS[f].label, d: FOCUS[f].hint })) },
  { who: "treino", key: "level", ask: "Há quanto tempo você treina sem parar mais de um mês?", why: "Conta o tempo de treino contínuo, não desde a primeira matrícula. Define o volume inicial: quem está começando cresce com menos.", opts: [{ v: "iniciante", l: "Menos de 1 ano", d: "Ainda ganho carga quase toda semana" }, { v: "intermediario", l: "1 a 3 anos", d: "A carga sobe, mas mês a mês" }, { v: "avancado", l: "Mais de 3 anos", d: "Cada quilo na barra custa um bloco inteiro" }] },
  { who: "treino", key: "days", ask: "Numa semana difícil, quantos dias você ainda treinaria?", why: "Responda pela semana ruim, não pela ideal. Plano que você cumpre vence plano perfeito que você abandona.", opts: [2, 3, 4, 5, 6].map((n) => ({ v: n, l: `${n} dias` })) },
  { who: "treino", key: "minutes", ask: "Quanto tempo você tem por treino, do aquecimento ao fim?", why: "Conto uns 3 minutos por série com descanso. Treino curto bem feito vence treino longo pela metade.", opts: [
    { v: 30, l: "30 min · executivo", d: "Só o essencial: 4 exercícios, básicos primeiro" }, { v: 45, l: "45 min · enxuto", d: "5 exercícios" },
    { v: 60, l: "60 min · padrão", d: "6 exercícios" }, { v: 75, l: "75 min · completo", d: "7 exercícios" }, { v: 90, l: "90 min · longo", d: "8 exercícios" }] },
  { who: "treino", key: "bench", skip: true, input: "text", ask: "Qual o máximo que você já fez no supino?", why: "Pode ser 1 repetição (ex.: 100) ou carga × repetições (ex.: 80x5). Uso para avaliar seu nível com sinceridade e calcular suas primeiras cargas." },
  { who: "treino", key: "squat", skip: true, input: "text", ask: "E no agachamento, qual o máximo?", why: "Ex.: 140 ou 110x5. Não fez? É só pular." },
  { who: "treino", key: "deadlift", skip: true, input: "text", ask: "E no levantamento terra?", why: "Ex.: 160 ou 130x5." },
  { who: "treino", key: "equipment", ask: "Onde você vai treinar na maior parte das vezes?", opts: [{ v: "academia", l: "Academia completa" }, { v: "halteres", l: "Halteres e banco" }, { v: "casa", l: "Em casa (peso do corpo)" }] },
  { who: "treino", key: "priority", ask: "Qual grupo você olha no espelho e acha que ficou pra trás?", why: "Marque no máximo 2 para o extra fazer diferença: com mais, as séries extras se dividem e rendem menos.", multi: 99, opts: (["peito", "costas", "ombro_anterior", "ombro_lateral", "ombro_posterior", "biceps", "triceps", "quadriceps", "posteriores", "gluteos", "panturrilhas", "abdomen"] as Muscle[]).map((m) => ({ v: m, l: MUSCLES[m] })) },
  { who: "treino", key: "sleep", ask: "Quantas horas você dorme de verdade, na média da semana?", why: "Conta o sono, não o tempo na cama. Menos de 6,5 h reduz a recuperação, então o volume começa menor.", opts: [5, 6, 7, 8, 9].map((n) => ({ v: n, l: `${n}h${n === 9 ? "+" : ""}` })) },
  { who: "treino", key: "stress", ask: "Como está a pressão do dia a dia: trabalho, família, contas?", why: "Estresse também gasta recuperação. Não é fraqueza, é fisiologia.", opts: [{ v: "baixo", l: "Tranquilo" }, { v: "medio", l: "Normal, com picos" }, { v: "alto", l: "Pesado quase todo dia" }] },
  { who: "treino", key: "injuries", ask: "Alguma dor ou lesão? Diga onde e em qual movimento dói.", why: "Ex.: “ombro direito no supino” me ajuda mais que “ombro”. Sem nada? É só pular.", input: "text", skip: true },
  { who: "treino", key: "weeks", ask: "Quanto tempo de campanha até a próxima reavaliação?", why: "Ao fim dela a gente refaz a consulta com seus números novos.", opts: [{ v: 8, l: "8 semanas", d: "1 ciclo e deload" }, { v: 12, l: "12 semanas", d: "2 ciclos: o padrão para ver diferença" }, { v: 16, l: "16 semanas", d: "3 ciclos com rodízio de exercícios" }] },
  { who: "dieta", key: "dietGoal", ask: "Se a dieta der certo, o que muda no espelho e na balança?", why: "Isso decide se você come abaixo, acima ou no seu gasto. Um objetivo por vez rende mais.", opts: [
    { v: "perder", l: "Emagrecer", d: "Perder gordura com déficit moderado e proteína alta" }, { v: "ganhar", l: "Ganhar músculo", d: "Superávit pequeno para crescer com pouca gordura" },
    { v: "recomp", l: "Shape estético", d: "Secar e definir mantendo (ou ganhando) músculo" }, { v: "manter", l: "Manter", d: "Comer para render e recuperar" }] },
  { who: "dieta", key: "sex", ask: "Sexo biológico?", why: "Só entra na fórmula do gasto calórico (Mifflin–St Jeor): o corpo masculino e o feminino gastam diferente em repouso.", opts: [{ v: "m", l: "Masculino" }, { v: "f", l: "Feminino" }] },
  { who: "dieta", key: "age", ask: "Quantos anos você tem?", why: "O gasto em repouso cai um pouco a cada década.", input: "number", unit: "anos" },
  { who: "dieta", key: "cm", ask: "Qual a sua altura?", why: "Em centímetros. Ex.: 1,75 m = 175.", input: "number", unit: "cm" },
  { who: "dieta", key: "kg", ask: "Quanto você pesa hoje?", why: "De preferência de manhã, em jejum, depois do banheiro. É o número mais estável do dia.", input: "number", unit: "kg" },
  { who: "dieta", key: "targetKg", skip: true, input: "number", unit: "kg", ask: "Qual peso faria você se sentir bem?", why: "Opcional. Com ele eu calculo o déficit (ou superávit) pelo ritmo seguro: perder 0,5–1% do peso por semana, ganhar 0,25–0,5%." },
  { who: "dieta", key: "dietWeeks", skip: true, input: "number", unit: "semanas", when: (a) => Number(a.targetKg) > 0, ask: "Tem uma data em mente? Em quantas semanas?", why: "Opcional. Se for rápido demais, eu seguro no ritmo seguro e te mostro o prazo real." },
  { who: "dieta", key: "meals", ask: "Num dia normal, quantas vezes você consegue parar pra comer?", why: "O número de refeições quase não muda o resultado. O que importa é o total do dia e a proteína dividida entre elas, então escolha o que cabe na sua rotina.", opts: [{ v: 3, l: "3", d: "Café, almoço e jantar" }, { v: 4, l: "4", d: "Mais um lanche" }, { v: 5, l: "5", d: "Dois lanches" }, { v: 6, l: "6", d: "Comer de 3 em 3 horas" }] },
  { who: "dieta", key: "likes", ask: "Quais comidas você comeria toda semana sem enjoar?", why: "Dieta boa é a que você aguenta seguir. Vou montar o cardápio em volta delas.", input: "text", skip: true },
  { who: "dieta", key: "dislikes", ask: "E o que não desce de jeito nenhum?", why: "Fica fora do cardápio, sem discussão.", input: "text", skip: true },
  { who: "dieta", key: "restrictions", ask: "Tem alergia, intolerância ou alguma comida que você não come por escolha?", why: "Ex.: lactose, glúten, frutos do mar, vegetariano. Respeito tudo e troco a fonte de proteína se precisar.", input: "text", skip: true },
  { who: "dieta", key: "budget", ask: "Como está o orçamento pra comida no mês?", why: "Dá pra bater a meta de proteína em qualquer faixa. Muda só a fonte.", opts: [{ v: "economico", l: "Apertado", d: "Ovo, frango, feijão, arroz, aveia" }, { v: "normal", l: "Normal", d: "Inclui carne vermelha, iogurte, frutas variadas" }, { v: "livre", l: "Sem aperto", d: "Peixe, whey, castanhas e mais variedade" }] },
  { who: "dieta", key: "cook", ask: "Quanto tempo você tem pra cozinhar?", why: "Se for pouco, monto receitas de marmita pra fazer uma vez e comer a semana toda.", opts: [{ v: "pouco", l: "Quase nenhum", d: "Marmita do domingo e coisas prontas" }, { v: "medio", l: "Uns 30 min por dia", d: "Receitas simples" }, { v: "muito", l: "Gosto de cozinhar", d: "Pode variar à vontade" }] },
];
const WHO = {
  treino: { name: MESTRE.short, role: MESTRE.role, art: "/cards/mestre.webp", avatar: "/cards/mestre-avatar.webp", pos: "78% 20%", color: "#ffc369" },
  dieta: { name: NUTRI.short, role: NUTRI.role, art: "/cards/nutricionista.webp", avatar: "/cards/nutricionista-avatar.webp", pos: "77% 30%", color: "#9de3ac" },
};
const FIRST_DIET_STEP = Qs.findIndex((q) => q.who === "dieta");
/** Conversa só da dieta (página Dieta): a Helena pergunta tudo, inclusive a rotina de treino. */
const DIET_QS: Q[] = [
  { who: "dieta", key: "trainDays", ask: "Quantos dias por semana você treina ou pratica esporte?", why: "Entra no seu gasto calórico. Conte só os dias com pelo menos 30 minutos de esforço.", opts: [0, 1, 2, 3, 4, 5, 6].map((n) => ({ v: n, l: n ? `${n} dia${n > 1 ? "s" : ""}` : "Nenhum" })) },
  ...Qs.filter((q) => q.who === "dieta"),
];
type Msg = { id: number; from: "treino" | "dieta" | "me"; text: string };
let msgId = 0;
/** Texto da resposta como a pessoa "falaria" no chat. */
const said = (q: Q, val: unknown) => {
  if (q.opts) { const l = (Array.isArray(val) ? val : [val]).map((v) => q.opts!.find((o) => o.v === v)?.l).filter(Boolean); return l.length ? l.join(", ") : "Sem prioridade"; }
  const t = String(val ?? "").trim(); return t ? `${t}${q.unit ? ` ${q.unit}` : ""}` : "Pular";
};
const TEXT_HINTS: Record<string, string> = {
  injuries: "Ex.: dor no joelho ao agachar",
  likes: "Ex.: arroz, feijão e frango",
  dislikes: "Ex.: batata-doce e beterraba",
  restrictions: "Ex.: intolerância à lactose",
};

/** Cartão visual de um dia do plano: exercício, séries×reps em destaque e técnicas marcadas. */
function WeekDayCard({ name, wd, list }: { name: string; wd: string; list: { name: string; sets: number; reps: string; notes: string }[] }) {
  const sets = list.reduce((a, e) => a + e.sets, 0);
  return (
    <div className="chat-in min-w-0 overflow-hidden rounded-[14px] border border-white/10 bg-white/[.03] p-3">
      <div className="flex items-baseline justify-between"><p className="font-semibold">{name}</p><p className="text-[11px] text-white/45">{wd} · {list.length} exerc. · {sets} séries</p></div>
      <ul className="mt-2 grid gap-1.5">{list.map((e, i) => {
        const biset = e.notes.startsWith("Superset"), drop = /drop set/.test(e.notes), cluster = /cluster/.test(e.notes), heavy = e.notes.startsWith("Dia pesado");
        return (
          <li key={i} className={`flex min-w-0 items-center gap-2 rounded-[10px] px-2.5 py-1.5 ${biset ? "border-l-2 border-[var(--consult-accent)] bg-white/[.04]" : "bg-white/[.02]"}`}>
            <ExerciseThumb name={e.name} size={28} />
            <span className="min-w-0 flex-1 truncate text-[13px]">{e.name}</span>
            {(biset || drop || heavy || cluster) && <span className="shrink-0 rounded-full px-1.5 text-[9.5px] font-bold uppercase" style={{ background: "var(--consult-accent)", color: "#141414" }}>{biset ? "Superset" : cluster ? "Cluster" : drop ? "Drop" : "Pesado"}</span>}
            <span className="w-[68px] shrink-0 text-right font-mono text-[12px] text-white/80">{e.sets}×{e.reps}</span>
          </li>); })}</ul>
    </div>);
}

export function Consult({ kind = "completo" }: { kind?: "completo" | "dieta" }) {
  const QS = kind === "dieta" ? DIET_QS : Qs, FDS = kind === "dieta" ? 0 : FIRST_DIET_STEP, first: "treino" | "dieta" = kind === "dieta" ? "dieta" : "treino";
  const [dietRes, setDietRes] = useState<Awaited<ReturnType<typeof previewDiet>> | null>(null);
  const [open, setOpen] = useState(false), [i, setI] = useState(0), [ans, setAns] = useState<Record<string, unknown>>({ priority: [], injuries: "", likes: "", dislikes: "", restrictions: "" });
  const [txt, setTxt] = useState(""), [res, setRes] = useState<Awaited<ReturnType<typeof previewProgram>> | null>(null), [msg, setMsg] = useState(""), [busy, start] = useTransition();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const q = QS[i];
  const specialist = WHO[q.who];
  const [chat, setChat] = useState<Msg[]>([]), [typing, setTyping] = useState<"treino" | "dieta" | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const moving = useRef(false), [locked, setLocked] = useState(false);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [chat, typing]);
  const say = (from: Msg["from"], text: string) => setChat((c) => [...c, { id: ++msgId, from, text }]);
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const value = Number(txt.trim().replace(",", "."));
  const valid = q.input === "number" ? Number.isFinite(value) && value > 0 : txt.trim().length > 0;
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    dialog.current?.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [open, i, res]);
  const goBack = () => {
    let k = i - 1; while (k > 0 && QS[k].when && !QS[k].when!(ans)) k--;
    const previous = QS[k];
    if (!previous || typing || moving.current) return;
    setTxt(previous.input ? String(ans[previous.key] ?? "") : "");
    // Some com a última resposta e o que veio depois dela no chat.
    setChat((c) => { const at = c.map((m) => m.from).lastIndexOf("me"); return at >= 0 ? c.slice(0, at) : c; });
    setRes(null); setI(k);
  };
  const train = (): TrainAnswers => ({ goal: ans.goal as Goal, level: ans.level as TrainAnswers["level"], days: ans.days as number, minutes: ans.minutes as number, equipment: ans.equipment as TrainAnswers["equipment"], weeks: ans.weeks as number, priority: ans.priority as Muscle[], injuries: String(ans.injuries ?? ""), sleep: ans.sleep as number, stress: ans.stress as TrainAnswers["stress"], bench: String(ans.bench ?? "") || undefined, squat: String(ans.squat ?? "") || undefined, deadlift: String(ans.deadlift ?? "") || undefined, start: thisMonday(), focus: (ans.focus as Focus) ?? "geral", style: (ans.style as TrainAnswers["style"]) ?? "moderno", runs: ans.goal === "hibrido" ? (ans.runs as number) : undefined, runGoal: ans.goal === "hibrido" ? (ans.runGoal as TrainAnswers["runGoal"]) : undefined });
  const diet = (): Diet => ({ sex: ans.sex as "m", age: +String(ans.age), cm: +String(ans.cm), kg: +String(ans.kg), meals: ans.meals as number, likes: String(ans.likes), dislikes: String(ans.dislikes), restrictions: String(ans.restrictions), budget: ans.budget as "normal", cook: ans.cook as "medio", dietGoal: ans.dietGoal as Diet["dietGoal"], targetKg: Number(ans.targetKg) || undefined, weeks: Number(ans.dietWeeks) || undefined });
  const next = async (val: unknown) => {
    // Trava até a próxima pergunta aparecer: sem ela, um toque durante a reação respondia a mesma pergunta de novo.
    if (typing || moving.current) return;
    moving.current = true; setLocked(true);
    try { await advance(val); } finally { moving.current = false; setLocked(false); }
  };
  const advance = async (val: unknown) => {
    const a = { ...ans, [q.key]: val }; setAns(a); setTxt(String(a[QS[i + 1]?.key] ?? ""));
    say("me", said(q, val));
    let ni = i + 1; while (QS[ni]?.when && !QS[ni].when!(a)) ni++;
    const nq = QS[ni], r = reactTo(q.key, val, a);
    setTyping(q.who); await wait(r ? 650 + Math.min(900, r.length * 12) : 450); setTyping(null);
    if (r) say(q.who, r);
    if (nq && nq.who !== q.who) {
      await wait(350); setTyping(q.who); await wait(700); setTyping(null); say(q.who, HANDOFF);
      await wait(400); setTyping(nq.who); await wait(1100); setTyping(null); say(nq.who, GREET[nq.who]);
    }
    if (nq) { await wait(250); setI(ni); }
    else if (kind === "dieta") start(async () => setDietRes(await previewDiet({ ...diet(), trainDays: Number(a.trainDays ?? 3), dietGoal: a.dietGoal as Diet["dietGoal"], targetKg: Number(a.targetKg) || undefined, weeks: Number(a.dietWeeks) || undefined })));
    else start(async () => setRes(await previewProgram({ ...train(), ...{ goal: a.goal } }, { ...diet(), sex: a.sex, kg: Number(a.kg) || undefined })));
  };
  const finish = () => start(async () => {
    const r = await createFromConsult(train(), diet(), true);
    if (r.error) return setMsg(r.error);
    setMsg(`Campanha ativada${r.diet ? ` e plano alimentar de ${r.diet.kcal} kcal / ${r.diet.protein} g de proteína salvo` : ""}.${r.dietError ? ` Dieta: ${r.dietError}` : ""}`);
    setTimeout(() => { dialog.current?.close(); location.reload(); }, 1800);
  });
  return (
    <>
      <button type="button" onClick={() => { setOpen(true); setI(0); setTxt(""); setRes(null); setMsg(""); setChat([]); setDietRes(null); setTyping(first); setTimeout(() => { setTyping(null); setChat([{ id: ++msgId, from: first, text: kind === "dieta" ? GREET_DIET : GREET[first] }]); }, 1300); }}
        className="press mt-4 flex w-full items-center gap-3 rounded-2xl border border-[#ffb21e55] bg-[linear-gradient(120deg,#2d2111,#111111_72%)] p-4 text-left">
        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#ffc369] text-xl font-bold text-[#211400]">+</span>
        <span className="min-w-0"><span className="block font-semibold">{kind === "dieta" ? `Conversar com a ${NUTRI.short}` : "Criar plano com especialistas"}</span><span className="block text-xs text-white/70">{kind === "dieta" ? "Refazer ou ajustar sua dieta numa conversa: objetivo, peso alvo, rotina e gostos" : "Treinador e nutricionista montam seu plano a partir das suas respostas."}</span></span>
        <span aria-hidden="true" className="ml-auto text-xl text-[#ffc369]">↗</span>
      </button>
      {open && (
        <dialog ref={dialog} onClose={() => setOpen(false)} aria-label="Consulta com especialistas"
          style={{ "--consult-accent": specialist.color } as CSSProperties}
          className="fixed inset-0 m-auto h-dvh max-h-dvh w-full max-w-none overflow-y-auto bg-[#101011] text-white backdrop:bg-black/80 sm:h-auto sm:max-h-[92dvh] sm:w-[min(42rem,calc(100%_-_2rem))] sm:rounded-2xl sm:border sm:border-white/15">
          <div className="mx-auto max-w-2xl px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:pt-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[.16em] text-white/70">{kind === "dieta" ? `Conversa com a ${NUTRI.short}` : "Consulta com especialistas"}</p>
              <button type="button" className="min-h-11 rounded-xl border border-white/15 px-3 text-sm font-medium text-white/85 hover:bg-white/10" onClick={() => dialog.current?.close()}>Fechar</button>
            </div>
            {!res && !dietRes && (
              <div className="mt-3 grid grid-cols-2 gap-3" role="progressbar" aria-label="Progresso da consulta" aria-valuemin={0} aria-valuemax={QS.length} aria-valuenow={i + 1} aria-valuetext={`Pergunta ${i + 1} de ${QS.length}`}>
                {(kind === "dieta" ? [[0, QS.length, "Nutrição"]] as const : [[0, FDS, "Treino"], [FDS, QS.length, "Nutrição"]] as const).map(([from, to, label]) => (
                  <div key={label}>
                    <div className="mb-1.5 flex justify-between gap-1 text-xs font-medium">
                      <span className={i >= from && i < to ? "text-[var(--consult-accent)]" : "text-white/65"}>{label}</span>
                      {i >= from && i < to && <span className="tabular-nums text-white/75">{i + 1}/{QS.length}</span>}
                    </div>
                    <div className="flex gap-[3px]" aria-hidden="true">
                      {Qs.slice(from, to).map((item, index) => <span key={item.key} className="h-1 flex-1 rounded-full"
                        style={{ background: index + from <= i ? WHO[item.who].color : "#38383a" }} />)}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {!res && !dietRes && q && (
              <div className="mt-4">
                <div className="relative isolate flex min-h-[138px] flex-col justify-end overflow-hidden rounded-xl border border-white/10 p-4 sm:min-h-[168px] sm:p-5">
                  <Image src={specialist.art} fill alt="" unoptimized sizes="(max-width: 640px) 100vw, 630px" className="-z-20 object-cover" style={{ objectPosition: specialist.pos }} />
                  <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#0b0b0a_2%,#0b0b0abf_36%,transparent_80%),linear-gradient(0deg,#0b0b0a_0%,transparent_55%)]" />
                  <p className="text-xs font-semibold text-[var(--consult-accent)]">{specialist.role}</p>
                  <p className="font-display text-2xl font-bold sm:text-3xl">{specialist.name}</p>
                </div>
                {/* Conversa: histórico animado + "digitando…" */}
                <div className="consult-chat mt-3 grid gap-2" aria-live="polite">
                  {chat.slice(-8).map((m) => m.from === "me"
                    ? <p key={m.id} className="chat-in justify-self-end max-w-[82%] rounded-2xl rounded-br-md px-3.5 py-2 text-[14px] font-medium text-[#141414]" style={{ background: "var(--consult-accent)" }}>{m.text}</p>
                    : <div key={m.id} className="chat-in flex items-end gap-2 max-w-[90%]">
                        <span className="relative size-10 shrink-0 overflow-hidden rounded-full border-2" style={{ borderColor: WHO[m.from].color }}><Image src={WHO[m.from].avatar} alt="" fill unoptimized sizes="40px" className="object-cover" /></span>
                        <p className="rounded-2xl rounded-bl-md bg-[#232325] px-3.5 py-2 text-[14px] leading-snug text-white/90"><span className="block text-[10px] font-semibold uppercase tracking-wider" style={{ color: WHO[m.from].color }}>{WHO[m.from].name}</span>{m.text}</p>
                      </div>)}
                  {typing && <div className="chat-in flex items-end gap-2">
                    <span className="relative size-10 shrink-0 overflow-hidden rounded-full border-2" style={{ borderColor: WHO[typing].color }}><Image src={WHO[typing].avatar} alt="" fill unoptimized sizes="40px" className="object-cover" /></span>
                    <span className="rounded-2xl rounded-bl-md bg-[#232325] px-4 py-2.5" aria-label={`${WHO[typing].name} está digitando`}><span className="block text-[10px] font-semibold uppercase tracking-wider" style={{ color: WHO[typing].color }}>{WHO[typing].name} está digitando</span><span className="typing-dots mt-1.5"><i /><i /><i /></span></span>
                  </div>}
                  <div ref={endRef} />
                </div>
                {!typing && <div key={i} className="chat-in mt-3 rounded-xl border border-white/10 bg-[#18181a] p-4 sm:p-5">
                  <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--consult-accent)]">
                    <span>Pergunta {i + 1} de {QS.length}</span>
                    {q.skip && <span className="rounded-full border border-white/15 px-2 py-0.5 text-white/75">Opcional</span>}
                  </div>
                  <h2 ref={heading} tabIndex={-1} className="text-balance text-[clamp(1.35rem,4vw,1.85rem)] font-semibold leading-tight outline-none">{q.ask}</h2>
                  {q.why && <p className="mt-2 text-sm text-white/70">{q.why}</p>}
                  {q.opts && !q.multi && <div className="mt-4 grid gap-2 sm:grid-cols-2">{q.opts.map((o) => (
                    <button key={String(o.v)} type="button" disabled={busy || locked} onClick={() => next(o.v)}
                      className="flex min-h-12 items-center justify-between gap-2 rounded-xl border border-white/15 bg-white/[.04] px-3 py-2 text-left text-sm font-medium hover:border-[var(--consult-accent)] hover:bg-white/[.08] focus-visible:outline-2 focus-visible:outline-[var(--consult-accent)] disabled:opacity-50">
                      <span>{o.l}{o.d && <span className="block text-[12px] font-normal text-white/55 mt-0.5">{o.d}</span>}</span><span aria-hidden="true" className="text-[var(--consult-accent)]">→</span>
                    </button>
                  ))}</div>}
                  {q.opts && q.multi && <>
                    <div className="mt-4 flex flex-wrap gap-2">{q.opts.map((o) => { const sel = (ans[q.key] as unknown[]).includes(o.v); return <button key={String(o.v)} type="button" aria-pressed={sel} onClick={() => setAns({ ...ans, [q.key]: sel ? (ans[q.key] as unknown[]).filter((x) => x !== o.v) : [...(ans[q.key] as unknown[]), o.v].slice(-q.multi!) })} className={`min-h-11 rounded-full border px-3 text-sm ${sel ? "border-transparent bg-[var(--consult-accent)] font-semibold text-[#141414]" : "border-white/15 bg-white/[.04]"}`}>{o.l}</button>; })}</div>
                    <button type="button" className="mt-4 min-h-11 w-full rounded-xl bg-[var(--consult-accent)] px-4 font-bold text-[#141414]" disabled={locked} onClick={() => next(ans[q.key])}>{(ans[q.key] as unknown[]).length ? `Continuar (${(ans[q.key] as unknown[]).length})` : "Nenhum ponto fraco"}</button>
                  </>}
                  {q.input && <form className="mt-4" onSubmit={(e) => { e.preventDefault(); if (valid && !busy && !locked) next(q.input === "number" ? value : txt.trim()); }}>
                    <label htmlFor="consult-answer" className="mb-1.5 block text-sm font-medium text-white/80">Sua resposta</label>
                    <div className="flex items-center gap-2 rounded-xl border border-white/20 bg-[#101011] px-3 focus-within:border-[var(--consult-accent)] focus-within:ring-1 focus-within:ring-[var(--consult-accent)]">
                      <input key={q.key} id="consult-answer" inputMode={q.input === "number" ? "decimal" : "text"} value={txt} onChange={(e) => setTxt(e.target.value)} className="min-h-12 min-w-0 flex-1 bg-transparent text-base !text-white !outline-none placeholder:text-white/55" placeholder={q.input === "number" ? "0" : TEXT_HINTS[q.key]} />
                      {q.unit && <span className="text-sm text-white/65">{q.unit}</span>}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="submit" disabled={!valid || busy} className="min-h-11 flex-1 rounded-xl bg-[var(--consult-accent)] px-4 font-bold text-[#141414] disabled:opacity-45">Continuar <span aria-hidden="true">→</span></button>
                      {q.skip && <button type="button" disabled={busy || locked} className="min-h-11 rounded-xl border border-white/20 px-4 text-sm font-medium text-white/80 hover:bg-white/10" onClick={() => next("")}>Pular</button>}
                    </div>
                  </form>}
                </div>}
                {i > 0 && <button type="button" className="mt-2 min-h-11 px-1 text-sm font-medium text-white/75 hover:text-white" disabled={busy} onClick={goBack}>← Voltar</button>}
                {busy && <p role="status" className="mt-2 text-sm text-[var(--consult-accent)]">Os especialistas estão montando seu plano…</p>}
              </div>)}
            {res && "program" in res && res.program && (
              <div className="mt-6 grid gap-4">
                <div><p className="text-[12px]" style={{ color: A }}>Treinador · plano proposto <button type="button" className="ml-2 text-white/60 underline underline-offset-2" onClick={() => setRes(null)}>← mudar respostas</button></p><h2 ref={heading} tabIndex={-1} className="font-display text-3xl leading-tight outline-none">{res.program.name}</h2><p className="text-[13px] text-white/55">Começa {res.program.start_date.split("-").reverse().join("/")} · o Mestre ajusta cada semana pelo seu registro</p></div>
                {"assessment" in res && res.assessment && <p className="chat-in rounded-[14px] border p-3 text-[13.5px]" style={{ borderColor: res.assessment.changed ? "#ffb21e88" : "rgba(255,255,255,.1)", background: res.assessment.changed ? "#ffb21e12" : undefined }}><b className="block text-[11px] uppercase tracking-wider" style={{ color: "#ffb21e" }}>Avaliação do treinador</b>{res.assessment.msg}</p>}
                <div className="flex gap-1">{res.program.phases.map((p) => <div key={p.id} className="rounded-[8px] py-2 text-center text-[11px]" style={{ flex: p.weeks, background: PHASE_KINDS[p.kind].color + "22", color: PHASE_KINDS[p.kind].color }}>{p.name}<br />{p.weeks}s</div>)}</div>
                <div className="min-w-0"><p className="label mb-2">Semana tipo</p><div className="grid min-w-0 gap-3">
                  {Object.entries(res.program.phases[0].days).map(([d, l]) => <WeekDayCard key={d} name={res.program.phases[0].dayNames?.[d] ?? ""} wd={["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"][+d]} list={l} />)}</div></div>
                <div className="rounded-[14px] bg-white/[.04] p-4"><p className="label mb-2">Por que assim</p>
                  <ul className="grid gap-2">{res.why.map((w, k) => <li key={k} className="text-[13px]"><span>{w.text}</span><span className="block text-[11px] text-white/40 mt-0.5">{REFS[w.ref]}</span></li>)}</ul></div>
                <div className="rounded-[14px] bg-white/[.04] p-4"><p className="text-[12px]" style={{ color: A }}>Nutricionista</p><p className="text-[13px] text-white/70 mt-1">Ao ativar, eu calculo seu gasto pela fórmula de Mifflin–St Jeor, defino a proteína pela meta (até ~2,2 g/kg) e monto um cardápio brasileiro com o que você gosta. As calorias acompanham as fases do treino, e o Mestre corrige pela tendência do seu peso.</p>
                  <p className="text-[11px] text-white/40 mt-2">{REFS.bmr}<br />{REFS.protein}<br />{REFS.diets}</p></div>
                <button className="btn btn-accent w-full" disabled={busy} onClick={finish}>{busy ? "Montando treino e dieta…" : "Ativar plano (treino + dieta)"}</button>
                <p className="text-[11.5px] text-white/40">Isto é orientação geral baseada em estudos, não substitui avaliação médica ou de um nutricionista. Com lesão, dor ou condição de saúde, consulte um profissional.</p>
                {msg && <p className="text-sm" style={{ color: A }}>{msg}</p>}
              </div>)}
            {dietRes && (dietRes.plan ? (() => { const pl = dietRes.plan!, pr = pl.profile as { targetKg?: number | null; rate?: number | null; weeks?: number | null; kg?: number };
              const phase = pl.goal === "perder" ? "Cutting" : pl.goal === "ganhar" ? "Bulking limpo" : pl.goal === "recomp" ? "Recomposição" : "Manutenção";
              return (
              <div className="mt-6 grid gap-4 chat-in">
                <div><p className="text-[12px]" style={{ color: WHO.dieta.color }}>{NUTRI.short} · plano proposto <button type="button" className="ml-2 text-white/60 underline underline-offset-2" onClick={() => setDietRes(null)}>← mudar respostas</button></p>
                  <h2 ref={heading} tabIndex={-1} className="font-display text-3xl leading-tight outline-none">{phase} · {pl.kcal.toLocaleString("pt-BR")} kcal</h2>
                  {pr.targetKg ? <p className="text-[13px] text-white/60">{pr.kg} kg → {pr.targetKg} kg{pr.rate ? ` · ${String(pr.rate).replace(".", ",")} kg/semana` : ""}{pr.weeks ? ` · ~${pr.weeks} semanas` : ""}</p> : null}</div>
                <div className="grid grid-cols-3 gap-2 text-center">{([["Proteína", pl.protein_g], ["Carboidrato", pl.carbs_g], ["Gordura", pl.fat_g]] as const).map(([l, v]) => <div key={l} className="rounded-[12px] bg-white/[.05] py-3"><p className="text-[20px] font-bold">{v} g</p><p className="text-[11px] text-white/50">{l}</p></div>)}</div>
                <div className="grid gap-2">{pl.meals.map((m) => <div key={m.key} className="rounded-[12px] bg-white/[.03] p-3"><p className="text-[13px] font-semibold">{m.label}{m.time ? ` · ${m.time}` : ""} <span className="text-white/45 font-normal">· {m.items.reduce((a, x) => a + x.kcal, 0)} kcal</span></p><p className="text-[12px] text-white/60 mt-0.5">{m.items.map((x) => `${x.name} (${x.qty})`).join(" · ")}</p></div>)}</div>
                {!dietRes.ai && <p className="text-[12px] text-white/45">Cardápio-base (sem IA no momento): ajuste os alimentos depois na tela de Dieta.</p>}
                <button type="button" className="min-h-14 rounded-xl font-bold text-[#141414]" style={{ background: WHO.dieta.color }} disabled={busy} onClick={() => start(async () => { const e = await saveDietPlan(pl); if (e) return setMsg(e); setMsg("Plano alimentar ativado."); setTimeout(() => { dialog.current?.close(); location.reload(); }, 1200); })}>{busy ? "Salvando…" : "Ativar este plano"}</button>
                <p className="text-[11.5px] text-white/45">Orientação baseada em estudos; não substitui avaliação de um nutricionista.</p>
                {msg && <p className="text-sm" style={{ color: WHO.dieta.color }}>{msg}</p>}
              </div>); })() : <div className="mt-6" role="alert"><p className="text-sm" style={{ color: A }}>{dietRes.error ?? "Não consegui montar o plano."}</p><button type="button" className="btn mt-3" onClick={() => setDietRes(null)}>Voltar</button></div>)}
            {res && "error" in res && res.error && <div className="mt-6" role="alert"><p className="text-sm" style={{ color: A }}>{res.error}</p><button type="button" className="btn mt-3" onClick={() => setRes(null)}>Voltar à última pergunta</button></div>}
          </div>
        </dialog>)}
    </>
  );
}

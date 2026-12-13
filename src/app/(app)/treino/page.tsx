import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/settings";
import { todayISO } from "@/lib/date";
import { loadTrainingView } from "./load";
import { ExerciseLibrary, GymTools } from "@/components/body/gym";
import { FireLayer } from "@/components/events/event-ui";
import { HI, Ico } from "@/components/hunt-icons";

export const dynamic = "force-dynamic";
const TABS = [["treino", "Treino", HI.dumbbell], ["exercicios", "Exercícios", HI.list], ["ferramentas", "Ferramentas", HI.target]] as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const sp = await searchParams;
  const openProgram = sp.aba === "programa";
  const tab = openProgram ? "treino" : TABS.some(([k]) => k === sp.aba) ? sp.aba! : "treino";
  const sb = await createClient();
  const s = await getSettings(sb);
  const today = todayISO();
  const tv = await loadTrainingView(sb, s, today, openProgram);
  const week = new Date(Date.parse(today + "T12:00:00Z") - 6 * 864e5).toISOString().slice(0, 10);
  const wk = tv.workouts.filter((w) => w.date >= week);
  const vol = wk.reduce((a, w) => a + w.sets.reduce((b, x) => b + x.kg * x.reps, 0), 0);

  return (
    <div className={`treino-page war ${tv.onFire ? "war-fire" : ""}`}>
      {tv.onFire && <FireLayer />}
      <header className="rise treino-hero mb-4">
        <img src="/pantera/sentada.webp" alt="" aria-hidden className="panther-img !opacity-80" />
        <div className="relative">
          <h2 className="text-[clamp(24px,4vw,34px)] font-semibold tracking-[-.03em]">{new Set(wk.map((w) => w.date)).size} treinos nos últimos 7 dias</h2>
          <p className="mt-1 text-[15px] text-muted">{vol >= 1000 ? `${(vol / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} t` : `${Math.round(vol)} kg`} de volume · {tv.workouts.length} sessões registradas</p>
        </div>
      </header>
      <nav aria-label="Seções do treino" className="sticky top-0 z-30 -mx-4 px-4 py-2 mb-4 bg-[#09090b]/85 backdrop-blur-xl md:static md:mx-0 md:px-0 md:bg-transparent md:backdrop-blur-none">
        <div className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
          {TABS.map(([k, l, ic]) => { const on = tab === k; return (
            <Link key={k} href={`/treino?aba=${k}`} aria-current={on ? "page" : undefined} className={`flex shrink-0 items-center gap-2 rounded-full border px-4 min-h-11 text-[14px] font-medium ${on ? "bg-[#fafafa] text-[#09090b] border-[#fafafa]" : "bg-[#18181b] text-[#d4d4d8] border-white/[.08] hover:bg-[#27272a]"}`}>
              <Ico d={ic} size={15} />{l}</Link>); })}
        </div>
      </nav>
      {tab === "treino" && <>{tv.warEvent}{tv.content}</>}
      {tab === "exercicios" && <ExerciseLibrary history={tv.workouts} />}
      {tab === "ferramentas" && <GymTools />}
    </div>
  );
}

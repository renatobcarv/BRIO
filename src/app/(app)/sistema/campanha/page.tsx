import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/settings";
import { todayISO } from "@/lib/date";
import { loadCampaign } from "@/lib/sistema-data";
import type { Campaign } from "@/lib/campaign";
import { Forja } from "@/components/campanha/forja";
import { CampanhaPainel } from "@/components/campanha/painel";
import "./campanha.css";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ nova?: string }> }) {
  const sp = await searchParams, sb = await createClient(), s = await getSettings(sb), today = todayISO();
  const current = ((s.prefs as { sistema?: { campaign?: Campaign } }).sistema)?.campaign;
  const v = await loadCampaign(sb, s, today);
  const w = await sb.from("weight_logs").select("date,kg").order("date", { ascending: false }).limit(200);
  const all = ((w.error ? [] : w.data ?? []) as { date: string; kg: number }[]).map((x) => ({ date: x.date, kg: Number(x.kg) }));
  const kg = all[0]?.kg ?? null;
  if (!v || sp.nova) return <div className="cp-page"><Forja kg={kg} initial={sp.nova && current ? { name: current.name, identity: current.identity, weeks: current.weeks as 12 | 16 | 26, mode: current.mode, goals: current.goals } : undefined} /></div>;
  return <div className="cp-page"><CampanhaPainel v={v} weights={all.filter((x) => x.date >= v.c.startDate)} today={today} /></div>;
}

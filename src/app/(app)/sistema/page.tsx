import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/settings";
import { todayISO } from "@/lib/date";
import { loadCampaign, loadSistema } from "@/lib/sistema-data";
import { CampanhaCard } from "@/components/campanha/card";
import { Despertar } from "@/components/sistema/despertar";
import { Painel } from "@/components/sistema/painel";
import { Rotina } from "@/components/sistema/rotina";
import "./sistema.css";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function Page() {
  const sb = await createClient();
  const s = await getSettings(sb), today = todayISO();
  const v = await loadSistema(sb, s, today);
  const camp = v ? await loadCampaign(sb, s, today).catch(() => null) : null;
  const modules = (s.prefs?.modules ?? {}) as Partial<Record<string, boolean>>;
  return (
    <div className="sis">
      {v && <div className="mb-4"><CampanhaCard v={camp} /></div>}
      {!v ? <Despertar modules={modules} /> :
        <Painel profile={v.profile} day={v.today} facts={v.facts} rank={v.rank} rate={v.rate} difficulty={v.difficulty} needFeedback={v.needFeedback}
          push={!!v.sp.push} vapid={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null} modules={modules}
          rotina={<Rotina sb={sb} s={s} today={today} />} />}
    </div>
  );
}

import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/date";
import { settle, type ChallengesPrefs } from "@/lib/challenges";
import { ChallengesView } from "@/components/challenges/view";

export const metadata = { title: "Desafios · BRIO" };

export default async function Desafios() {
  const sb = await createClient(), today = todayISO();
  const { data } = await sb.from("settings").select("prefs").maybeSingle();
  const prefs = (data?.prefs ?? {}) as Record<string, unknown>;
  // Fecha desafios encerrados (medalha ou fim por falta de escudos) ao abrir a aba.
  const s = settle((prefs.challenges ?? {}) as ChallengesPrefs, today);
  if (s.changed) await sb.from("settings").update({ prefs: { ...prefs, challenges: s.p } }).not("id", "is", null);
  return <ChallengesView data={s.p} today={today} earned={s.earned} />;
}

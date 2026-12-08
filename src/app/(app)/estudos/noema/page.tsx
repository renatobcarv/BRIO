import { NoemaHome, type Due, type MasteryRow, type SessionCard } from "@/components/noema/home";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/date";
import type { Status } from "@/lib/noema";

export const dynamic = "force-dynamic";
// Sessões densas: pesquisa em várias APIs + texto longo da IA. As server actions desta página herdam o limite.
export const maxDuration = 180;

export default async function Page() {
  const sb = await createClient();
  const cols = "id,topic,level,created_at,state,score:assessment->knowledgeScore,xp:report->xp";
  // "favorite" vem da migração 20261210000000_noema_extras.sql; sem ela, a lista funciona sem favoritos.
  let s = await sb.from("noema_sessions").select(`${cols},favorite`).order("created_at", { ascending: false }).limit(60);
  const favReady = !s.error;
  if (s.error) s = (await sb.from("noema_sessions").select(cols).order("created_at", { ascending: false }).limit(60)) as typeof s;
  const [r, all] = await Promise.all([
    sb.from("noema_reviews").select("id,concept,due_at,step,noema_sessions(topic)").lte("due_at", todayISO()).order("due_at").limit(12),
    sb.from("noema_reviews").select("concept,step,last_status,due_at,noema_sessions(topic)").order("due_at").limit(400),
  ]);
  type Row = { id: string; topic: string; level: SessionCard["level"]; created_at: string; state: string; score: number | null; xp: number | null; favorite?: boolean };
  const sessions: SessionCard[] = ((s.data ?? []) as unknown as Row[]).map((x) => ({ id: x.id, topic: x.topic, level: x.level, created_at: x.created_at, state: x.state, score: x.state === "completed" ? (x.score ?? null) : null, xp: x.xp ?? 0, favorite: !!x.favorite }));
  const topic = (x: unknown) => ((x as { topic?: string } | null)?.topic) ?? "";
  const due: Due[] = (r.data ?? []).map((x) => ({ id: x.id, concept: x.concept, due_at: x.due_at, step: x.step, topic: topic(x.noema_sessions) }));
  const mastery: MasteryRow[] = (all.data ?? []).map((x) => ({ concept: x.concept, step: x.step, last: (x.last_status as Status | null) ?? null, due: x.due_at, topic: topic(x.noema_sessions) }));
  return <NoemaHome sessions={sessions} due={due} mastery={mastery} favReady={favReady} ready={!s.error} />;
}

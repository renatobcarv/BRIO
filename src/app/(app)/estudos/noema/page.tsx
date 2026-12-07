import { StudyNav } from "@/components/study/nav";
import { NoemaHome, type Due, type SessionCard } from "@/components/noema/home";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/date";

export const dynamic = "force-dynamic";

export default async function Page() {
  const sb = await createClient();
  const [s, r] = await Promise.all([
    sb.from("noema_sessions").select("id,topic,level,created_at,state,assessment").order("created_at", { ascending: false }).limit(40),
    sb.from("noema_reviews").select("id,concept,due_at,step,noema_sessions(topic)").lte("due_at", todayISO()).order("due_at").limit(12),
  ]);
  const sessions: SessionCard[] = (s.data ?? []).map((x) => ({ id: x.id, topic: x.topic, level: x.level, created_at: x.created_at, state: x.state, score: x.state === "completed" ? ((x.assessment as { knowledgeScore?: number } | null)?.knowledgeScore ?? null) : null }));
  const due: Due[] = (r.data ?? []).map((x) => ({ id: x.id, concept: x.concept, due_at: x.due_at, step: x.step, topic: ((x.noema_sessions as unknown as { topic?: string } | null)?.topic) ?? "" }));
  return <><StudyNav current="/estudos/noema" /><NoemaHome sessions={sessions} due={due} ready={!s.error} /></>;
}

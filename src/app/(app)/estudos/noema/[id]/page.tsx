import { notFound } from "next/navigation";
import { NoemaSession, type NoemaRow } from "@/components/noema/session";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await createClient();
  const { data } = await sb.from("noema_sessions").select("id,topic,level,goal,minutes,intensity,sources,plan,checkpoint,transcript,assessment,report").eq("id", id).maybeSingle();
  if (!data) notFound();
  return <NoemaSession row={data as unknown as NoemaRow} />;
}

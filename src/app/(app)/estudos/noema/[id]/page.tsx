import { notFound } from "next/navigation";
import { NoemaSession, type NoemaRow } from "@/components/noema/session";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await createClient();
  const { data } = await sb.from("noema_sessions").select("id,topic,level,goal,minutes,intensity,sources,plan,checkpoint,transcript,assessment,report").eq("id", id).maybeSingle();
  if (!data) notFound();
  return <div className="-mx-4 -my-4 md:mx-0 md:my-0"><NoemaSession row={data as unknown as NoemaRow} /></div>;
}

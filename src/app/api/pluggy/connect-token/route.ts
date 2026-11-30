import { createClient } from "@/lib/supabase/server";
import { connectToken } from "@/lib/pluggy";

export const dynamic = "force-dynamic";

/** Token de curta duração para abrir o Pluggy Connect (widget). Só para quem está logado; itemId reabre um banco para reconectar. */
export async function POST(req: Request) {
  const sb = await createClient();
  const { data } = await sb.auth.getUser();
  if (!data.user) return Response.json({ error: "Entre na sua conta." }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { itemId?: unknown };
  const itemId = typeof body.itemId === "string" && /^[\w-]{8,64}$/.test(body.itemId) ? body.itemId : undefined;
  try {
    return Response.json({ accessToken: await connectToken(data.user.id, itemId) });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Falha no Pluggy." }, { status: 502 });
  }
}

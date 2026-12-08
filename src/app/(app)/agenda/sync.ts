import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { upsert, type GEvent } from "@/lib/google";

type SB = Awaited<ReturnType<typeof createClient>>;
type Row = { id: string; title: string; date: string; start_time: string | null; end_time: string | null; location: string | null; notes: string | null; remind_min: number | null; google_id: string | null; updated_at: string };
const hm = (t: string | null) => (t ? t.slice(0, 5) : null);

/**
 * Sincronia nos dois sentidos dos compromissos criados no BRIO e espelhados no Google.
 * Quem mudou por último vence: editou no Google (celular), o BRIO atualiza; editou no BRIO e o envio tinha falhado,
 * o Google recebe de novo. Apagou no Google, apaga no BRIO. Devolve quantos foram atualizados em cada sentido.
 */
export async function reconcile(sb: SB, token: string, cal: string, g: GEvent[], from: string, to: string) {
  const mine = g.filter((e) => e.fromBrio);
  const { data } = await sb.from("calendar_events").select("id,title,date,start_time,end_time,location,notes,remind_min,google_id,updated_at").gte("date", from).lte("date", to).not("google_id", "is", null);
  const rows = (data ?? []) as Row[], byG = new Map(mine.map((e) => [e.id, e]));
  let pulled = 0, pushed = 0, removed = 0;
  for (const r of rows) {
    const e = byG.get(r.google_id!);
    if (!e) continue; // fora do intervalo pedido ao Google: não mexe
    const gT = e.updated ? Date.parse(e.updated) : 0, bT = Date.parse(r.updated_at);
    if (e.cancelled) {
      if (gT > bT) { await sb.from("calendar_events").delete().eq("id", r.id); removed++; }
      continue;
    }
    const same = e.title === r.title && e.date === r.date && e.start_time === hm(r.start_time) && e.end_time === hm(r.end_time) && (e.location ?? null) === (r.location ?? null);
    if (same) continue;
    if (gT > bT + 2000) {
      await sb.from("calendar_events").update({ title: e.title.slice(0, 120), date: e.date, start_time: e.start_time, end_time: e.end_time, location: e.location?.slice(0, 200) ?? null, notes: e.notes?.slice(0, 2000) ?? r.notes, updated_at: e.updated }).eq("id", r.id);
      pulled++;
    } else {
      try { await upsert(token, cal, { ...r, start_time: hm(r.start_time), end_time: hm(r.end_time) }, r.google_id); pushed++; } catch { /* tenta na próxima abertura */ }
    }
  }
  return { pulled, pushed, removed };
}

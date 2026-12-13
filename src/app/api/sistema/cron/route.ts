// Notificações agendadas do Sistema (Vercel Cron). Manhã: missões prontas. Noite: o que ainda falta.
// Usa a chave service_role SÓ aqui no servidor, para ler as inscrições de todos; cada mensagem vai só para o dono.
import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";
import { todayISO } from "@/lib/date";
import { fullDay, type SistemaPrefs } from "@/lib/sistema";
import { loadSistema } from "@/lib/sistema-data";
import { getSettings } from "@/lib/settings";
import { scopedDb } from "@/lib/scoped-db";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("não autorizado", { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  if (!url || !key || !pub || !priv) return Response.json({ ok: false, falta: [!key && "SUPABASE_SERVICE_ROLE_KEY", !pub && "NEXT_PUBLIC_VAPID_PUBLIC_KEY", !priv && "VAPID_PRIVATE_KEY"].filter(Boolean) });
  webpush.setVapidDetails("https://brio-steel.vercel.app", pub, priv);
  const q = new URL(req.url).searchParams.get("slot"), slot = q === "noite" ? "noite" : q === "tarde" ? "tarde" : "manha";
  const sb = createClient(url, key, { auth: { persistSession: false } });
  const { data: subs } = await sb.from("push_subscriptions").select("user_id,endpoint,p256dh,auth");
  if (!subs?.length) return Response.json({ ok: true, sent: 0 });
  const users = [...new Set(subs.map((s) => s.user_id as string))];
  const { data: sets } = await sb.from("settings").select("user_id,prefs").in("user_id", users);
  const by = new Map((sets ?? []).map((s) => [s.user_id as string, ((s.prefs as { sistema?: SistemaPrefs } | null)?.sistema ?? {}) as SistemaPrefs]));
  const today = todayISO();
  // Análise no servidor, mesmo com o app fechado: gera as missões do dia (se faltar), confere os registros e o Vigia fala de novo.
  await Promise.all(users.filter((u) => by.get(u)?.profile).map(async (u) => {
    try {
      const db = scopedDb(sb, u);
      const v = await loadSistema(db, await getSettings(db), today, { generate: true, forceVigia: true });
      if (v) by.set(u, v.sp);
    } catch { /* falha de um usuário não derruba os outros */ }
  }));
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    const sp = by.get(s.user_id as string);
    if (!sp?.profile || sp.push === false) return;
    const d = sp.days?.[today];
    let title: string, body: string;
    if (slot === "manha") {
      title = "SISTEMA · Novo dia";
      body = d ? `${d.missions.filter((m) => m.source !== "oculta").length} missões aguardando. ${d.briefing.slice(0, 120)}` : "Suas missões de hoje estão prontas. Abra para recebê-las.";
    } else if (slot === "tarde") {
      // Cobrança do meio da tarde: a fala mais urgente do Vigia (área parada ou missão em risco).
      const n = d?.vigia?.notes.find((x) => x.level === "cobranca") ?? d?.vigia?.notes.find((x) => x.level === "alerta");
      if (!n && d && fullDay(d)) return;
      title = n ? `SISTEMA · ${n.area}` : "SISTEMA · Acompanhamento";
      body = n?.text ?? (d ? `${d.done.length} de ${d.missions.filter((m) => m.source !== "oculta").length} missões feitas. Ainda dá tempo.` : "Você ainda não abriu o Sistema hoje. Ele está esperando.");
    } else {
      if (d && fullDay(d)) return;
      const cob = d?.vigia?.notes.find((x) => x.level === "cobranca");
      const pend = d ? d.missions.filter((m) => m.source !== "oculta" && !d.done.includes(m.id)) : [];
      title = "SISTEMA · Prazo se encerrando";
      body = d ? `Faltam ${pend.length}: ${pend.slice(0, 3).map((m) => m.title).join(" · ")}. O que ficar pendente volta amanhã como Correção.${cob ? ` ${cob.text}` : ""}`.slice(0, 230) : "Você ainda não abriu suas missões hoje. O dia não acabou.";
    }
    try { await webpush.sendNotification({ endpoint: s.endpoint as string, keys: { p256dh: s.p256dh as string, auth: s.auth as string } }, JSON.stringify({ title, body, url: "/sistema", tag: `sistema-${slot}` })); sent++; }
    catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 404 || c === 410) await sb.from("push_subscriptions").delete().eq("endpoint", s.endpoint); }
  }));
  return Response.json({ ok: true, sent });
}

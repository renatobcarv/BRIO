// Google Agenda (OAuth 2.0 + Calendar API v3) via fetch. Só no servidor: usa GOOGLE_CLIENT_SECRET.
import "server-only";

// Client ID é público (aparece na tela do Google); o secret fica só na Vercel.
const ID = process.env.GOOGLE_CLIENT_ID ?? "", SECRET = process.env.GOOGLE_CLIENT_SECRET ?? "";
export const googleReady = () => !!ID && !!SECRET;
export const SCOPES = "openid email https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.readonly";

export function authUrl(redirect: string, state: string) {
  const p = new URLSearchParams({ client_id: ID, redirect_uri: redirect, response_type: "code", scope: SCOPES, access_type: "offline", prompt: "consent", include_granted_scopes: "true", state });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}
export async function exchangeCode(code: string, redirect: string) {
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: ID, client_secret: SECRET, redirect_uri: redirect, grant_type: "authorization_code" }) });
  if (!r.ok) throw new Error("Google recusou o código.");
  const j = await r.json() as { refresh_token?: string; access_token: string; id_token?: string };
  let email: string | null = null;
  if (j.id_token) { try { email = JSON.parse(Buffer.from(j.id_token.split(".")[1], "base64url").toString()).email ?? null; } catch { /* sem e-mail */ } }
  return { refresh: j.refresh_token ?? null, access: j.access_token, email };
}
export async function accessToken(refresh: string) {
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ refresh_token: refresh, client_id: ID, client_secret: SECRET, grant_type: "refresh_token" }) });
  if (!r.ok) throw new Error("Conexão com o Google expirou. Conecte de novo.");
  return ((await r.json()) as { access_token: string }).access_token;
}
export async function revoke(refresh: string) { await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(refresh)}`, { method: "POST" }).catch(() => {}); }

type Ev = { title: string; date: string; start_time: string | null; end_time: string | null; location: string | null; notes: string | null; remind_min: number | null };
const TZ = "America/Sao_Paulo";
const plus1 = (iso: string) => new Date(Date.parse(iso + "T12:00:00Z") + 864e5).toISOString().slice(0, 10);
function body(e: Ev) {
  const t = (x: string) => x.slice(0, 5) + ":00";
  const end = e.end_time ?? (e.start_time ? `${String(Math.min(23, +e.start_time.slice(0, 2) + 1)).padStart(2, "0")}:${e.start_time.slice(3, 5)}` : null);
  return {
    summary: e.title, location: e.location ?? undefined, description: e.notes ?? undefined,
    start: e.start_time ? { dateTime: `${e.date}T${t(e.start_time)}`, timeZone: TZ } : { date: e.date },
    end: e.start_time ? { dateTime: `${e.date}T${t(end!)}`, timeZone: TZ } : { date: plus1(e.date) },
    reminders: e.remind_min != null ? { useDefault: false, overrides: [{ method: "popup", minutes: e.remind_min }] } : { useDefault: true },
    extendedProperties: { private: { brio: "1" } },
  };
}
const base = (cal: string) => `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(cal)}/events`;
export async function upsert(token: string, cal: string, e: Ev, googleId?: string | null) {
  const r = await fetch(googleId ? `${base(cal)}/${googleId}` : base(cal), { method: googleId ? "PUT" : "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(body(e)) });
  if (r.status === 404 && googleId) return upsert(token, cal, e, null);
  if (!r.ok) throw new Error("Não foi possível enviar ao Google.");
  return ((await r.json()) as { id: string }).id;
}
export async function remove(token: string, cal: string, googleId: string) {
  await fetch(`${base(cal)}/${googleId}`, { method: "DELETE", headers: { authorization: `Bearer ${token}` } });
}
export type GEvent = { id: string; title: string; date: string; start_time: string | null; end_time: string | null; location: string | null; fromBrio: boolean; link: string | null; updated: string | null; cancelled: boolean; notes: string | null; color: string | null; cal: string };
/**
 * Eventos do Google num intervalo, incluindo os apagados (status "cancelled"), para a sincronia nos dois sentidos.
 * Falha de rede ou de permissão LANÇA erro (nunca devolve lista vazia), para não confundir "falhou" com "apagaram tudo".
 */
export async function list(token: string, cal: string, from: string, to: string, calColor: string | null = null, palette: Record<string, string> = EVENT_COLORS): Promise<GEvent[]> {
  const out: GEvent[] = []; let page: string | undefined;
  const hm = (dt?: string) => (dt ? new Date(new Date(dt).getTime() - 3 * 36e5).toISOString().slice(11, 16) : null);
  const day = (s?: { date?: string; dateTime?: string }) => (s ? s.date ?? new Date(new Date(s.dateTime!).getTime() - 3 * 36e5).toISOString().slice(0, 10) : "");
  for (let guard = 0; guard < 6; guard++) {
    const p = new URLSearchParams({ timeMin: `${from}T00:00:00-03:00`, timeMax: `${to}T23:59:59-03:00`, singleEvents: "true", showDeleted: "true", maxResults: "500" });
    if (page) p.set("pageToken", page);
    const r = await fetch(`${base(cal)}?${p}`, { headers: { authorization: `Bearer ${token}` }, cache: "no-store" });
    if (!r.ok) throw new Error(`Google respondeu ${r.status}`);
    const j = (await r.json()) as { nextPageToken?: string; items?: { id: string; colorId?: string; status?: string; updated?: string; summary?: string; description?: string; location?: string; htmlLink?: string; start?: { date?: string; dateTime?: string }; end?: { date?: string; dateTime?: string }; extendedProperties?: { private?: { brio?: string } } }[] };
    for (const i of j.items ?? []) out.push({ id: i.id, title: i.summary ?? "(sem título)", date: day(i.start), start_time: hm(i.start?.dateTime), end_time: hm(i.end?.dateTime), location: i.location ?? null, notes: i.description ?? null,
      fromBrio: i.extendedProperties?.private?.brio === "1", link: i.htmlLink ?? null, updated: i.updated ?? null, cancelled: i.status === "cancelled", color: (i.colorId && palette[i.colorId]) || calColor, cal });
    page = j.nextPageToken; if (!page) break;
  }
  return out.sort((a, b) => (a.date + (a.start_time ?? "")).localeCompare(b.date + (b.start_time ?? "")));
}

/** Cores de evento padrão do Google (colorId 1–11), usadas se /colors não responder. */
export const EVENT_COLORS: Record<string, string> = { "1": "#7986cb", "2": "#33b679", "3": "#8e24aa", "4": "#e67c73", "5": "#f6bf26", "6": "#f4511e", "7": "#039be5", "8": "#616161", "9": "#3f51b5", "10": "#0b8043", "11": "#d50000" };
export type GCal = { id: string; name: string; color: string; primary: boolean };
/** Todas as agendas marcadas como visíveis na conta (ROTINA, TRABALHO...). Precisa do escopo calendar.readonly. */
export async function calendars(token: string): Promise<GCal[]> {
  const r = await fetch("https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=reader&maxResults=100", { headers: { authorization: `Bearer ${token}` }, cache: "no-store" });
  if (!r.ok) throw new Error(`calendarList ${r.status}`);
  const j = (await r.json()) as { items?: { id: string; summary?: string; summaryOverride?: string; backgroundColor?: string; selected?: boolean; primary?: boolean; hidden?: boolean }[] };
  return (j.items ?? []).filter((c) => (c.selected || c.primary) && !c.hidden && !/#(holiday|contacts)@/.test(c.id))
    .map((c) => ({ id: c.id, name: c.summaryOverride ?? c.summary ?? "", color: c.backgroundColor ?? "#039be5", primary: !!c.primary }));
}
export async function eventPalette(token: string): Promise<Record<string, string>> {
  try {
    const r = await fetch("https://www.googleapis.com/calendar/v3/colors", { headers: { authorization: `Bearer ${token}` }, cache: "force-cache" });
    if (!r.ok) return EVENT_COLORS;
    const j = (await r.json()) as { event?: Record<string, { background: string }> };
    return Object.fromEntries(Object.entries(j.event ?? {}).map(([k, v]) => [k, v.background]));
  } catch { return EVENT_COLORS; }
}
/** Eventos de todas as agendas visíveis, com a cor de cada uma. Sem o escopo novo, cai só na agenda do BRIO. */
export async function listAll(token: string, brioCal: string, from: string, to: string) {
  let cals: GCal[] = [], needsScope = false;
  try { cals = await calendars(token); } catch { needsScope = true; }
  if (!cals.some((c) => c.id === brioCal || (brioCal === "primary" && c.primary))) cals.push({ id: brioCal, name: "BRIO", color: "#039be5", primary: brioCal === "primary" });
  const pal = needsScope ? EVENT_COLORS : await eventPalette(token);
  const lists = await Promise.all(cals.map((c) => list(token, c.primary && brioCal === "primary" ? "primary" : c.id, from, to, c.color, pal).catch((e) => { if (c.id === brioCal || c.primary) throw e; return [] as GEvent[]; })));
  return { events: lists.flat(), needsScope };
}

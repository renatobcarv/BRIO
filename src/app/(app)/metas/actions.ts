"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const Area = z.enum(["espiritual", "financeira", "fisica", "carreira", "pessoal"]);
const done = () => { revalidatePath("/metas"); revalidatePath("/"); };

export async function saveObjective(input: { title: string; area: string; description: string }, id?: string) {
  const p = z.object({ title: z.string().trim().min(1).max(200), area: Area, description: z.string().max(2000) }).parse(input);
  const sb = await createClient();
  const row = { ...p, description: p.description || null };
  if (id) await sb.from("objectives").update(row).eq("id", z.string().uuid().parse(id));
  else await sb.from("objectives").insert(row);
  done();
}
export async function deleteObjective(id: string) {
  const sb = await createClient(); await sb.from("objectives").delete().eq("id", z.string().uuid().parse(id)); done();
}

const Goal = z.object({
  title: z.string().trim().min(1).max(200), area: Area, unit: z.string().max(20),
  start_value: z.number(), target: z.number(), current: z.number(),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(), objective_id: z.string().uuid().nullable(),
  featured: z.boolean(), auto_source: z.enum(["pioneer_month", "weight", "savings_box", "bible_chapters", "books_year"]).nullable(),
  auto_ref: z.string().uuid().nullable(),
});
export async function saveGoal(input: z.infer<typeof Goal>, id?: string) {
  const p = Goal.parse(input);
  const sb = await createClient();
  if (p.featured) await sb.from("goals").update({ featured: false }).eq("featured", true);
  if (id) await sb.from("goals").update(p).eq("id", z.string().uuid().parse(id));
  else await sb.from("goals").insert(p);
  done();
}
export async function setGoalCurrent(id: string, current: number) {
  const goalId = z.string().uuid().parse(id);
  const value = z.number().finite().parse(current);
  const sb = await createClient();
  const { data, error } = await sb.from("goals").update({ current: value })
    .eq("id", goalId).is("auto_source", null).select("current").maybeSingle();
  if (error || !data) return { ok: false as const };
  done();
  return { ok: true as const, current: Number(data.current) };
}
export async function deleteGoal(id: string) {
  const sb = await createClient(); await sb.from("goals").delete().eq("id", z.string().uuid().parse(id)); done();
}

// ── Plano de aportes e documentos da meta ──
const MISSING_PLAN = "Rode a migração 20261206000000_meta_plano.sql no Supabase.";
const PlanIn = z.object({ rate: z.number().min(0).max(0.05), rows: z.array(z.object({ m: z.string().regex(/^\d{4}-\d{2}$/), min: z.number().min(0).max(1e9), real: z.number().min(0).max(1e9).nullable(), note: z.string().max(200).optional() })).min(1).max(240) });

/** Guarda (ou substitui) o plano da meta; opcionalmente ajusta o alvo e o prazo pelo plano. */
export async function saveGoalPlan(id: string, plan: z.input<typeof PlanIn>, target?: number | null): Promise<string | null> {
  const gid = z.string().uuid().parse(id), p = PlanIn.parse(plan);
  const sb = await createClient();
  const row: Record<string, unknown> = { plan: p, deadline: `${p.rows.at(-1)!.m}-28` };
  if (target && target > 0) row.target = target;
  const { error } = await sb.from("goals").update(row).eq("id", gid);
  done();
  return error ? (/plan|column/i.test(error.message) ? MISSING_PLAN : error.message) : null;
}

/** Registra o depósito real de um mês e atualiza o progresso da meta com o saldo real (com rendimento). */
export async function setPlanDeposit(id: string, month: string, real: number | null, balance: number): Promise<string | null> {
  const gid = z.string().uuid().parse(id), m = z.string().regex(/^\d{4}-\d{2}$/).parse(month);
  const v = real == null ? null : z.number().min(0).max(1e9).parse(real), bal = z.number().min(0).max(1e10).parse(balance);
  const sb = await createClient();
  const { data, error } = await sb.from("goals").select("plan").eq("id", gid).maybeSingle();
  if (error) return error.message;
  const plan = data?.plan as { rate: number; rows: { m: string; min: number; real: number | null; note?: string }[] } | null;
  if (!plan) return "Esta meta não tem plano.";
  plan.rows = plan.rows.map((r) => (r.m === m ? { ...r, real: v } : r));
  const { error: e2 } = await sb.from("goals").update({ plan, current: Math.round(bal * 100) / 100 }).eq("id", gid);
  done();
  return e2?.message ?? null;
}

/** Anexa um documento à meta (PDF, planilha ou imagem) no cofre privado. */
export async function uploadGoalDoc(form: FormData): Promise<string | null> {
  const gid = z.string().uuid().parse(form.get("id"));
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return "Escolha um arquivo.";
  if (file.size > 15 * 1024 * 1024) return "Arquivo de até 15 MB.";
  const okType = /^(application\/pdf|image\/|application\/vnd\.openxmlformats|application\/vnd\.ms-excel|text\/csv)/.test(file.type) || /\.(pdf|xlsx|xls|csv|png|jpe?g|webp)$/i.test(file.name);
  if (!okType) return "Envie PDF, planilha (xlsx/csv) ou imagem.";
  const sb = await createClient();
  const { data: me } = await sb.auth.getUser();
  if (!me.user) return "Entre na sua conta.";
  const { data: g, error } = await sb.from("goals").select("docs").eq("id", gid).maybeSingle();
  if (error) return /docs|column/i.test(error.message) ? MISSING_PLAN : error.message;
  if (!g) return "Meta não encontrada.";
  const safe = file.name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w.-]+/g, "_").slice(-80);
  const path = `${me.user.id}/metas/${gid}/${Date.now()}-${safe}`;
  const up = await sb.storage.from("privado").upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
  if (up.error) return up.error.message;
  const docs = [...((g.docs as unknown[]) ?? []), { name: file.name.slice(0, 120), path, type: file.type, size: file.size, at: new Date().toISOString() }].slice(-20);
  await sb.from("goals").update({ docs }).eq("id", gid);
  done();
  return null;
}

/** Link temporário (1 h) para abrir um documento da meta. Só caminhos da própria conta. */
export async function goalDocUrl(path: string): Promise<string | null> {
  const sb = await createClient();
  const { data: me } = await sb.auth.getUser();
  if (!me.user || !path.startsWith(`${me.user.id}/metas/`)) return null;
  const { data } = await sb.storage.from("privado").createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

export async function deleteGoalDoc(id: string, path: string): Promise<string | null> {
  const gid = z.string().uuid().parse(id);
  const sb = await createClient();
  const { data: me } = await sb.auth.getUser();
  if (!me.user || !path.startsWith(`${me.user.id}/metas/${gid}/`)) return "Documento inválido.";
  const { data: g } = await sb.from("goals").select("docs").eq("id", gid).maybeSingle();
  await sb.storage.from("privado").remove([path]);
  await sb.from("goals").update({ docs: ((g?.docs as { path: string }[]) ?? []).filter((d) => d.path !== path) }).eq("id", gid);
  done();
  return null;
}

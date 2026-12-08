"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/date";

const Iso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const done = () => { revalidatePath("/espiritual"); revalidatePath("/"); };

export async function addStudy(input: { date: string; type: string; material: string; minutes: number; takeaway: string }): Promise<string | null> {
  const r = z.object({ date: Iso, type: z.enum(["biblia", "publicacao", "meio_semana", "sentinela", "pesquisa", "outro"]),
    material: z.string().max(300, "Material muito longo (máx. 300 caracteres)."), minutes: z.number().int().min(0).max(1440, "Minutos inválidos."),
    takeaway: z.string().max(50000, "Anotação muito longa (máx. 50 mil caracteres).") }).safeParse(input);
  if (!r.success) return r.error.issues[0]?.message ?? "Confira os campos.";
  const sb = await createClient();
  const { error } = await sb.from("study_entries").insert({ ...r.data, material: r.data.material || null, takeaway: r.data.takeaway || null });
  if (error) return `Não foi possível salvar: ${error.message}`;
  done(); return null;
}
export async function deleteStudy(id: string) {
  const sb = await createClient(); await sb.from("study_entries").delete().eq("id", z.string().uuid().parse(id)); done();
}

export async function toggleChapter(book: number, chapter: number, read: boolean) {
  const p = z.object({ book: z.number().int().min(1).max(66), chapter: z.number().int().min(1).max(150), read: z.boolean() }).parse({ book, chapter, read });
  const sb = await createClient();
  if (p.read) await sb.from("bible_reading").upsert({ book: p.book, chapter: p.chapter, date_read: todayISO() }, { onConflict: "user_id,book,chapter" });
  else await sb.from("bible_reading").delete().eq("book", p.book).eq("chapter", p.chapter);
  done();
}

const JDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export async function addJournal(kind: string, text: string, date?: string) {
  const p = z.object({ kind: z.enum(["oracao", "gratidao", "reflexao"]), text: z.string().trim().min(1).max(50000) }).parse({ kind, text });
  const sb = await createClient(); await sb.from("journal_entries").insert({ ...p, date: date ? JDate.parse(date) : todayISO() }); done();
}
/** Edita uma entrada do diário (texto, tipo e data). */
export async function updateJournal(id: string, kind: string, text: string, date: string) {
  const p = z.object({ kind: z.enum(["oracao", "gratidao", "reflexao"]), text: z.string().trim().min(1).max(50000), date: JDate }).parse({ kind, text, date });
  const sb = await createClient(); await sb.from("journal_entries").update(p).eq("id", z.string().uuid().parse(id)); done();
}
export async function deleteJournal(id: string) {
  const sb = await createClient(); await sb.from("journal_entries").delete().eq("id", z.string().uuid().parse(id)); done();
}

/** Plano de leitura guardado nas preferências (sem nova migração). null encerra o plano. */
export async function setBiblePlan(days: number | null): Promise<string | null> {
  const sb = await createClient();
  const { data } = await sb.from("settings").select("prefs").maybeSingle();
  const prefs = (data?.prefs ?? {}) as Record<string, unknown>;
  let plan: unknown = null;
  if (days != null) {
    const d = z.number().int().min(30).max(1500).parse(days);
    const { count } = await sb.from("bible_reading").select("book", { count: "exact", head: true });
    plan = { days: d, start: todayISO(), base: count ?? 0 };
  }
  const { error } = await sb.from("settings").update({ prefs: { ...prefs, biblePlan: plan } }).not("id", "is", null);
  if (error) return error.message;
  done(); return null;
}

"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { accounts, deleteItem, getItem, transactions, type PAccount, type PTx } from "@/lib/pluggy";
import { categorize } from "@/lib/bank-import";
import { todayISO } from "@/lib/date";
import { applyRules, type FinRule } from "@/lib/fin-rules";

type SB = Awaited<ReturnType<typeof createClient>>;
const ItemId = z.string().regex(/^[\w-]{8,64}$/);
const MISSING = "Rode a migração 20261205000000_pluggy.sql no Supabase.";
const days = (d: string, n: number) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const BILL = /pagamento.*(fatura|cart[aã]o)|pgto.*(fatura|cart)|fatura (do )?cart/i;

/** Converte as transações do Pluggy em lançamentos do BRIO (pagos), sem duplicar. */
async function syncItem(sb: SB, itemId: string, lastSync: string | null) {
  const item = await getItem(itemId);
  const accs = await accounts(itemId);
  const hasCard = accs.some((a) => a.type === "CREDIT");
  const { data: st } = await sb.from("settings").select("prefs").maybeSingle();
  const rules = (((st?.prefs ?? {}) as { finRules?: FinRule[] }).finRules ?? []);
  const from = lastSync ? days(lastSync.slice(0, 10), -7) : days(todayISO(), -90);
  const rows: { ext_id: string; kind: "receita" | "fixo" | "variavel"; name: string; amount: number; category: string; date: string; month: string; paid: boolean; recurring: boolean; note: string }[] = [];
  for (const a of accs as PAccount[]) {
    for (const t of (await transactions(a.id, from)) as PTx[]) {
      if (t.status === "PENDING") continue;
      const desc = (t.description || t.descriptionRaw || "Transação").trim().slice(0, 120);
      const credit = a.type === "CREDIT" ? t.amount < 0 || t.type === "CREDIT" : t.type === "CREDIT";
      // Fatura do cartão: as compras já vêm pelo cartão; não conta de novo o pagamento.
      if (hasCard && a.type === "BANK" && !credit && BILL.test(desc)) continue;
      if (a.type === "CREDIT" && credit && /pagamento|pgto|payment/i.test(desc)) continue;
      const amount = Math.abs(t.amount), date = t.date.slice(0, 10);
      const c = categorize(desc, credit ? amount : -amount);
      const rule = applyRules(desc, rules); if (rule) { c.category = rule.category; }
      rows.push({ ext_id: `pluggy:${t.id}`, kind: rule?.kind ?? (credit ? "receita" : "variavel"), name: desc, amount, category: c.category, date, month: date.slice(0, 7) + "-01", paid: true, recurring: false,
        note: `${item.connector?.name ?? "Banco"} · ${a.name}`.slice(0, 200) });
    }
  }
  const summary = accs.map((a) => ({ name: a.name, type: a.type, balance: a.balance }));
  if (!rows.length) return { added: 0, item, summary };
  const dates = rows.map((r) => r.date).sort();
  const { data: have } = await sb.from("finance_items").select("date,amount,name,ext_id").gte("date", dates[0]).lte("date", dates.at(-1)!);
  const ext = new Set((have ?? []).map((h) => h.ext_id).filter(Boolean));
  const key = (d: string, a: number, n: string) => `${d}|${Math.abs(a).toFixed(2)}|${n.toLowerCase()}`;
  const seen = new Set((have ?? []).map((h) => key(h.date, Number(h.amount), h.name)));
  const fresh = rows.filter((r) => { if (ext.has(r.ext_id)) return false; const k = key(r.date, r.amount, r.name); if (seen.has(k)) return false; seen.add(k); return true; });
  for (let i = 0; i < fresh.length; i += 500) { const { error } = await sb.from("finance_items").insert(fresh.slice(i, i + 500)); if (error) throw new Error(error.message); }
  return { added: fresh.length, item, summary };
}

/** Banco conectado pelo widget: confere se o item é deste usuário, guarda e já importa os últimos 90 dias. */
export async function savePluggyItem(itemId: string): Promise<{ error: string | null; added: number }> {
  const id = ItemId.parse(itemId);
  const sb = await createClient();
  const { data: me } = await sb.auth.getUser();
  if (!me.user) return { error: "Entre na sua conta.", added: 0 };
  try {
    const item = await getItem(id);
    if (item.clientUserId && item.clientUserId !== me.user.id) return { error: "Esse banco não pertence a esta conta.", added: 0 };
    const { error } = await sb.from("pluggy_items").upsert({ item_id: id, connector: item.connector?.name ?? null, status: item.status }, { onConflict: "user_id,item_id" });
    if (error) return { error: /relation|does not exist|schema cache/i.test(error.message) ? MISSING : error.message, added: 0 };
    const r = await syncItem(sb, id, null);
    await sb.from("pluggy_items").update({ last_sync: new Date().toISOString(), status: r.item.status, accounts: r.summary }).eq("item_id", id);
    revalidatePath("/financas"); revalidatePath("/");
    return { error: null, added: r.added };
  } catch (e) { return { error: e instanceof Error ? e.message : "Falha ao importar.", added: 0 }; }
}

/** Sincroniza todos os bancos conectados (desde a última vez, com 7 dias de folga para lançamentos atrasados). */
export async function syncPluggy(): Promise<{ error: string | null; added: number }> {
  const sb = await createClient();
  const { data, error } = await sb.from("pluggy_items").select("item_id,last_sync");
  if (error) return { error: /relation|does not exist|schema cache/i.test(error.message) ? MISSING : error.message, added: 0 };
  let added = 0; const errs: string[] = [];
  for (const it of data ?? []) {
    try { const r = await syncItem(sb, it.item_id, it.last_sync); added += r.added; await sb.from("pluggy_items").update({ last_sync: new Date().toISOString(), status: r.item.status, accounts: r.summary }).eq("item_id", it.item_id); }
    catch (e) { errs.push(e instanceof Error ? e.message : "falha"); }
  }
  revalidatePath("/financas"); revalidatePath("/");
  return { error: errs[0] ?? null, added };
}

/** Desconecta o banco no Pluggy e aqui. Os lançamentos já importados ficam. */
export async function removePluggyItem(itemId: string) {
  const id = ItemId.parse(itemId);
  const sb = await createClient();
  const { data } = await sb.from("pluggy_items").select("id").eq("item_id", id).maybeSingle();
  if (!data) return "Banco não encontrado.";
  try { await deleteItem(id); } catch { /* já removido no Pluggy */ }
  await sb.from("pluggy_items").delete().eq("item_id", id);
  revalidatePath("/financas");
  return null;
}

/** Bancos conectados desta conta. */
export async function listPluggyItems(): Promise<{ items: { item_id: string; connector: string | null; status: string | null; last_sync: string | null; accounts?: { name: string; type: string; balance: number }[] }[]; missing: boolean }> {
  const sb = await createClient();
  let { data, error } = await sb.from("pluggy_items").select("item_id,connector,status,last_sync,accounts").order("created_at");
  if (error && /accounts/.test(error.message)) ({ data, error } = await sb.from("pluggy_items").select("item_id,connector,status,last_sync").order("created_at") as never);
  if (error) return { items: [], missing: /relation|does not exist|schema cache/i.test(error.message) };
  return { items: data ?? [], missing: false };
}

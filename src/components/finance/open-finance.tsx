"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useTransition } from "react";
import { listPluggyItems, removePluggyItem, savePluggyItem, syncPluggy } from "@/app/(app)/financas/pluggy-actions";

// O widget usa window: carrega só no navegador.
const PluggyConnect = dynamic(() => import("react-pluggy-connect").then((m) => m.PluggyConnect), { ssr: false });

type Item = { item_id: string; connector: string | null; status: string | null; last_sync: string | null; accounts?: { name: string; type: string; balance: number }[] };
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const ago = (iso: string | null) => { if (!iso) return "nunca"; const m = Math.round((Date.now() - Date.parse(iso)) / 6e4); return m < 1 ? "agora" : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; };

/** Open Finance via Pluggy: conecta o banco, importa 90 dias e mantém sincronizado. */
export function OpenFinance({ bare = false }: { bare?: boolean }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, start] = useTransition();
  const auto = useRef(false);

  const load = async () => { const r = await listPluggyItems(); setItems(r.items); setMissing(r.missing); return r.items; };
  useEffect(() => {
    load().then((list) => {
      // Sincroniza sozinho ao abrir Finanças se a última vez foi há mais de 6 h.
      if (auto.current || !list.length || !list.some((i) => !i.last_sync || Date.now() - Date.parse(i.last_sync) > 6 * 36e5)) return;
      auto.current = true;
      start(async () => { const r = await syncPluggy(); if (r.added) setMsg(`${r.added} transações novas importadas.`); await load(); });
    });
  }, []);

  const open = async (itemId?: string) => {
    setMsg("");
    const r = await fetch("/api/pluggy/connect-token", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ itemId }) });
    const j = (await r.json()) as { accessToken?: string; error?: string };
    if (!j.accessToken) { setMsg(j.error ?? "Não foi possível abrir a conexão."); return; }
    setToken(j.accessToken);
  };

  return (
    <div className={bare ? "" : "mt-3 rounded-[12px] border border-white/[.08] bg-white/[.02] p-4"}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[14px] font-semibold">Contas bancárias</p>
          <p className="text-[12px] text-white/50">Open Finance: suas transações entram sozinhas, sem planilha.</p>
        </div>
        <button className="btn btn-accent !min-h-10 shrink-0" disabled={busy || missing} onClick={() => open()}>Conectar banco</button>
      </div>

      {missing && <p className="mt-3 text-[12.5px] text-[#ffb21e]">Falta rodar a migração 20261205000000_pluggy.sql no Supabase.</p>}
      {items && items.some((i) => i.accounts?.length) && (() => { const all = items.flatMap((i) => i.accounts ?? []), bank = all.filter((a) => a.type === "BANK").reduce((x, a) => x + a.balance, 0), card = all.filter((a) => a.type === "CREDIT").reduce((x, a) => x + a.balance, 0); return (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-[10px] bg-white/[.04] p-3"><p className="text-[10px] font-bold tracking-[.25em] text-white/45">SALDO EM CONTA</p><p className="num text-xl mt-1" style={{ color: bank >= 0 ? "#30d158" : "#ff453a" }}>{brl(bank)}</p></div>
          <div className="rounded-[10px] bg-white/[.04] p-3"><p className="text-[10px] font-bold tracking-[.25em] text-white/45">FATURA DOS CARTÕES</p><p className="num text-xl mt-1">{brl(card)}</p></div>
        </div>); })()}
      {items && items.length > 0 && (
        <ul className="mt-3 grid gap-1.5">
          {items.map((it) => (
            <li key={it.item_id} className="flex items-center gap-3 rounded-[10px] bg-white/[.04] px-3 py-2.5">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: it.status === "UPDATED" ? "#30d158" : it.status === "LOGIN_ERROR" || it.status === "OUTDATED" ? "#ff453a" : "#ffb21e" }} />
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] truncate">{it.connector ?? "Banco"}</span>
                <span className="block text-[11.5px] text-white/45">{it.status === "LOGIN_ERROR" || it.status === "OUTDATED" ? "Precisa reconectar" : `Sincronizado ${ago(it.last_sync)}`}</span>
                {(it.accounts ?? []).map((a) => <span key={a.name + a.type} className="mt-0.5 flex justify-between gap-2 text-[11.5px] text-white/60"><span className="truncate">{a.type === "CREDIT" ? "💳 " : ""}{a.name}</span><span className="num shrink-0">{brl(a.balance)}</span></span>)}
              </span>
              {(it.status === "LOGIN_ERROR" || it.status === "OUTDATED") && <button className="text-[12px] underline underline-offset-4 text-[#ffb21e] min-h-9" onClick={() => open(it.item_id)}>reconectar</button>}
              <button className="text-[12px] text-white/40 min-h-9" disabled={busy} onClick={() => { if (confirm(`Desconectar ${it.connector ?? "este banco"}? Os lançamentos já importados ficam.`)) start(async () => { const e = await removePluggyItem(it.item_id); setMsg(e ?? "Banco desconectado."); await load(); }); }}>remover</button>
            </li>))}
        </ul>
      )}
      {items && items.length > 0 && (
        <button className="btn w-full mt-2 !min-h-10" disabled={busy} onClick={() => start(async () => { const r = await syncPluggy(); setMsg(r.error ?? (r.added ? `${r.added} transações novas importadas.` : "Tudo em dia. Nenhuma transação nova.")); await load(); })}>
          {busy ? "Sincronizando…" : "Sincronizar agora"}</button>
      )}
      {msg && <p role="status" className="mt-2 text-[12.5px] text-white/70">{msg}</p>}

      {token && (
        <PluggyConnect connectToken={token} includeSandbox={true}
          onSuccess={(data: { item: { id: string } }) => { setToken(null); setMsg("Banco conectado. Importando os últimos 90 dias…"); start(async () => { const r = await savePluggyItem(data.item.id); setMsg(r.error ?? (r.added ? `${r.added} transações importadas.` : "Banco conectado. O banco ainda está enviando os dados: toque em Sincronizar agora em 1 ou 2 minutos.")); await load(); }); }}
          onError={(e: { message?: string }) => { setMsg(`Falha na conexão: ${e?.message ?? "tente de novo"}`); }}
          onClose={() => setToken(null)} />
      )}
    </div>
  );
}

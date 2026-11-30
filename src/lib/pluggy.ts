import "server-only";
// Cliente mínimo da API Pluggy (Open Finance). Chaves só no servidor: PLUGGY_CLIENT_ID / PLUGGY_CLIENT_SECRET.
const BASE = "https://api.pluggy.ai";

let cached: { key: string; at: number } | null = null;
/** API key (vale ~2h); renova a cada 90 min. */
async function apiKey() {
  if (cached && Date.now() - cached.at < 90 * 60e3) return cached.key;
  const clientId = process.env.PLUGGY_CLIENT_ID, clientSecret = process.env.PLUGGY_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error("Pluggy não configurado (PLUGGY_CLIENT_ID/SECRET).");
  const r = await fetch(`${BASE}/auth`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ clientId, clientSecret }), cache: "no-store" });
  if (!r.ok) throw new Error(`Pluggy auth falhou (${r.status}).`);
  cached = { key: ((await r.json()) as { apiKey: string }).apiKey, at: Date.now() };
  return cached.key;
}
async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(`${BASE}${path}`, { ...init, headers: { "content-type": "application/json", "X-API-KEY": await apiKey(), ...(init.headers ?? {}) }, cache: "no-store" });
  if (!r.ok) throw new Error(`Pluggy ${path.split("?")[0]} falhou (${r.status}).`);
  return r.json() as Promise<T>;
}

export type PItem = { id: string; status: string; clientUserId?: string | null; connector?: { name: string; imageUrl?: string } ; lastUpdatedAt?: string };
export type PAccount = { id: string; type: "BANK" | "CREDIT"; subtype?: string; name: string; balance: number; currencyCode?: string };
export type PTx = { id: string; date: string; description: string; descriptionRaw?: string | null; amount: number; type: "CREDIT" | "DEBIT"; category?: string | null; status?: string };

export const connectToken = (clientUserId: string, itemId?: string) =>
  call<{ accessToken: string }>("/connect_token", { method: "POST", body: JSON.stringify({ itemId, options: { clientUserId } }) }).then((r) => r.accessToken);
export const getItem = (id: string) => call<PItem>(`/items/${encodeURIComponent(id)}`);
export const deleteItem = (id: string) => call<unknown>(`/items/${encodeURIComponent(id)}`, { method: "DELETE" });
export const accounts = (itemId: string) => call<{ results: PAccount[] }>(`/accounts?itemId=${encodeURIComponent(itemId)}`).then((r) => r.results);
/** Transações de uma conta desde a data (paginado). */
export async function transactions(accountId: string, from: string) {
  const out: PTx[] = [];
  for (let page = 1; page <= 20; page++) {
    const r = await call<{ results: PTx[]; totalPages: number }>(`/transactions?accountId=${encodeURIComponent(accountId)}&from=${from}&pageSize=500&page=${page}`);
    out.push(...r.results);
    if (page >= (r.totalPages ?? 1)) break;
  }
  return out;
}

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Cliente "de um usuário só" a partir do service_role (uso exclusivo do cron, no servidor).
 * Todo select/update/delete ganha .eq("user_id", uid) e todo insert/upsert grava user_id,
 * para o Sistema analisar os dados da pessoa sem nunca enxergar os de outra.
 */
export function scopedDb(admin: SupabaseClient, uid: string): SupabaseClient {
  const stamp = <T>(v: T): T => (Array.isArray(v) ? v.map((r) => ({ ...r, user_id: uid })) : { ...(v as object), user_id: uid }) as T;
  const from = (t: string) => {
    const q = admin.from(t);
    return {
      select: (...a: Parameters<typeof q.select>) => q.select(...a).eq("user_id", uid),
      update: (...a: Parameters<typeof q.update>) => q.update(...a).eq("user_id", uid),
      delete: (...a: Parameters<typeof q.delete>) => q.delete(...a).eq("user_id", uid),
      insert: (v: Parameters<typeof q.insert>[0], o?: Parameters<typeof q.insert>[1]) => q.insert(stamp(v), o),
      upsert: (v: Parameters<typeof q.upsert>[0], o?: Parameters<typeof q.upsert>[1]) => q.upsert(stamp(v), o),
    };
  };
  const auth = { getUser: async () => ({ data: { user: { id: uid, user_metadata: {} } }, error: null }) };
  return new Proxy(admin, { get: (o, k) => (k === "from" ? from : k === "auth" ? auth : k === "rpc" || k === "storage" ? undefined : Reflect.get(o, k)) }) as unknown as SupabaseClient;
}

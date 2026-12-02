import { PetCare } from "@/components/pet/care";
import { mood, type Care, type Mood } from "@/lib/pet-care";
import { gearById } from "@/lib/items";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/settings";
import { loadGame } from "@/lib/game-data";
import { todayISO } from "@/lib/date";
import { PetPage, type PetView } from "@/components/pet/pet";
import { Arsenal } from "@/components/pet/arsenal";
import { Army } from "@/components/pet/army";
import { Dungeons } from "@/components/pet/dungeons";
import { power, RUNS_PER_DAY } from "@/lib/dungeon";
import { PetDashboard } from "@/components/pet/dashboard";
import { Backpack } from "@/components/pet/backpack";


export const dynamic = "force-dynamic";
export default async function Page() {
  const sb = await createClient();
  const d = await sb.from("pet_draws").select("species,month,free,duplicate").order("created_at");
  const p = await sb.from("pets").select("bonus_essence").limit(1);
  // Sem as tabelas novas: avisa qual SQL rodar em vez de quebrar a tela.
  if (d.error || p.error) return (
    <section className="hunt-card p-6 max-w-xl">
      <p className="label">Mascote</p>
      <h1 className="font-display text-3xl mt-2">Falta rodar o SQL do mascote<span className="text-[#ffb21e]">.</span></h1>
      <p className="text-white/65 mt-2 text-[14px]">No Supabase, abra o SQL Editor e rode o <b>supabase/TUDO.sql</b> (ou só o <b>20261125000000_mascote.sql</b>). Depois recarregue esta página.</p>
      <p className="font-mono text-[11px] text-white/40 mt-3">Detalhe: {(d.error ?? p.error)?.message}</p>
    </section>);
  let pet: PetView | null = null, err: string | null = null, items: Awaited<ReturnType<typeof loadGame>>["items"] | null = null, dungeon: Awaited<ReturnType<typeof loadGame>>["dungeon"] = null, weekXp: { date: string; xp: number }[] = [];
  try { const g = await loadGame(sb, await getSettings(sb), todayISO()); pet = (g.pet as PetView | null) ?? null; items = g.items; dungeon = g.dungeon; weekXp = g.week;
    // Modo teste do dono: entradas ilimitadas e vida cheia na tela.
    const { isOwner } = await import("@/lib/edition");
    if (dungeon && isOwner((await sb.auth.getUser()).data.user?.email)) dungeon = { ...dungeon, runsToday: 0, hp: dungeon.stats.maxHp };
  }
  catch (e) { err = e instanceof Error ? e.message : String(e); }
  // Cuidado: humor pela comida e pela sua constância na semana.
  const { data: setRow } = await sb.from("settings").select("prefs").maybeSingle();
  const care = ((setRow?.prefs ?? {}) as { petCare?: Care }).petCare ?? {};
  let careData: { care: Care; m: Mood } | null = null;
  if (!err) careData = { care, m: mood(care, weekXp) };
  // Itens equipados para aparecerem no mascote.
  const worn = Object.entries(items?.equipped ?? {}).flatMap(([slot, v]) => { const it = v && gearById(v.id); return it ? [{ id: it.id, slot, tier: it.tier, name: it.name }] : []; });
  const hudLegacy = pet && dungeon ? { level: dungeon.stage + 1, stageName: pet.stage.name, progress: pet.progress, hp: dungeon.hp, maxHp: dungeon.stats.maxHp, power: power(dungeon.stats), equipped: Object.keys(items?.equipped ?? {}).length, gear: worn } : null;
  const hud = pet && dungeon && items ? { name: pet.name, species: pet.species, stageIdx: dungeon.stage, stageName: pet.stage.name, nextName: pet.next?.name ?? null, progress: pet.progress, essence: pet.essence,
    hp: dungeon.hp, maxHp: dungeon.stats.maxHp, power: power(dungeon.stats), gold: items.gold, mood: careData ? careData.m : null,
    runsLeft: Math.max(0, RUNS_PER_DAY - dungeon.runsToday), runsMax: RUNS_PER_DAY, best: dungeon.best, gear: worn, stats: dungeon.stats } : null;
  const reino = <PetPage p={pet} ready draws={d.data ?? []} month={todayISO().slice(0, 7)} today={todayISO()} hud={hudLegacy} />;
  if (!pet) return <>{err && <p className="hunt-card p-4 mb-4 text-[13px] text-[#ff8a80]">Não consegui calcular a evolução do mascote agora ({err}).</p>}{reino}</>;
  const tabs = [
    { key: "masmorras", label: "Masmorras", icon: "⚔️", node: dungeon ? <Dungeons d={dungeon} pet={{ name: pet.name, species: pet.species }} gear={worn} /> : null },
    { key: "arsenal", label: "Arsenal", icon: "🗡️", node: items ? <Arsenal {...items} petName={pet.name} pet={dungeon ? { species: pet.species, stage: dungeon.stage } : null} base={dungeon?.base ?? null} training={dungeon?.training} skills={dungeon?.skills} /> : null },
    { key: "mochila", label: "Mochila", icon: "🎒", node: items ? <Backpack owned={items.owned} gold={items.gold} equipped={items.equipped as never} /> : null },
    { key: "reino", label: "Reino", icon: "🏰", node: reino },
    { key: "cuidar", label: "Cuidar", icon: "🍖", node: dungeon && items && careData ? <PetCare name={pet.name} mood={careData.m} care={careData.care} gold={items.gold} hp={dungeon.hp} maxHp={dungeon.stats.maxHp} /> : null },
    { key: "exercito", label: "Feras", icon: "🐺", badge: items?.pending?.length ? String(items.pending.length) : undefined, node: items ? <Army army={items.army} active={items.active} kills={items.kills} ready={items.ready} pending={items.pending} /> : null },
  ].filter((t) => t.node);
  return <>
    {err && <p className="hunt-card p-4 mb-4 text-[13px] text-[#ff8a80]">Não consegui calcular a evolução do mascote agora ({err}). O sorteio funciona normalmente.</p>}
    <PetDashboard hud={hud} tabs={tabs} />
  </>;
}

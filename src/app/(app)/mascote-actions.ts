"use server";
// Mascote: sorteio (5 por mês, primeiro grátis), coleção e escolha do mascote ativo.
import { revalidatePath } from "next/cache";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/date";
import { MAX_LEVEL, PRICE, SLOTS, buyable, gearById, upgradeCost } from "@/lib/items";
import { loadGame } from "@/lib/game-data";
import { getSettings } from "@/lib/settings";
import { DRAWS_PER_MONTH, DUPLICATE_ESSENCE, roll, SPECIES } from "@/lib/pet";

const MISSING = "Rode a migração 20261125000000_mascote.sql no Supabase.";
const err = (e: { message: string } | null) => (e ? (/relation|does not exist|schema cache|column/i.test(e.message) ? MISSING : e.message) : null);

export async function drawPet(): Promise<{ species?: string; duplicate?: boolean; left?: number; error?: string }> {
  const sb = await createClient();
  const month = todayISO().slice(0, 7);
  const [all, mine] = await Promise.all([
    sb.from("pet_draws").select("species,free,month"),
    sb.from("pets").select("user_id,bonus_essence").maybeSingle(),
  ]);
  if (all.error) return { error: err(all.error)! };
  const draws = all.data ?? [];
  const free = draws.length === 0; // o primeiro sorteio da vida é grátis
  const used = draws.filter((d) => d.month === month && !d.free).length;
  if (!free && used >= DRAWS_PER_MONTH) return { error: `Você já usou os ${DRAWS_PER_MONTH} sorteios deste mês. Volta no mês que vem.` };
  const s = roll(randomInt(0, 1_000_000) / 1_000_000);
  const duplicate = draws.some((d) => d.species === s.key);
  const { error } = await sb.from("pet_draws").insert({ month, species: s.key, duplicate, free });
  if (error) return { error: err(error)! };
  if (duplicate && mine.data) await sb.from("pets").update({ bonus_essence: (mine.data.bonus_essence ?? 0) + DUPLICATE_ESSENCE }).not("user_id", "is", null);
  revalidatePath("/mascote"); revalidatePath("/");
  return { species: s.key, duplicate, left: free ? DRAWS_PER_MONTH : DRAWS_PER_MONTH - used - 1 };
}

/** Escolhe (ou troca) o mascote ativo entre os que você já tirou. A essência é do vínculo, não da espécie. */
export async function choosePet(species: string, name: string): Promise<string | null> {
  const p = z.object({ species: z.enum(SPECIES.map((s) => s.key) as [string, ...string[]]), name: z.string().trim().min(1, "Dê um nome.").max(30) }).safeParse({ species, name });
  if (!p.success) return p.error.issues[0]?.message ?? "Dados inválidos.";
  const sb = await createClient();
  const { data: owned } = await sb.from("pet_draws").select("id").eq("species", p.data.species).limit(1);
  if (!owned?.length) return "Você ainda não tirou esse mascote no sorteio.";
  const { data: cur } = await sb.from("pets").select("user_id").maybeSingle();
  const { error } = cur ? await sb.from("pets").update(p.data).not("user_id", "is", null) : await sb.from("pets").insert({ ...p.data, adopted_on: todayISO() });
  revalidatePath("/", "layout");
  return err(error);
}

export async function renamePet(name: string): Promise<string | null> {
  const n = z.string().trim().min(1).max(30).safeParse(name);
  if (!n.success) return "Nome inválido.";
  const sb = await createClient();
  const { error } = await sb.from("pets").update({ name: n.data }).not("user_id", "is", null);
  revalidatePath("/", "layout"); return err(error);
}

async function walletState() {
  const sb = await createClient();
  const { data: pet, error } = await sb.from("pets").select("equipped,bought,levels,spent,active_beast,tame_tries").maybeSingle();
  if (error) return { sb, err: "Rode o SQL dos itens (20261127000000_itens.sql) no Supabase." } as const;
  if (!pet) return { sb, err: "Adote um mascote primeiro." } as const;
  const g = await loadGame(sb, await getSettings(sb), todayISO());
  // Dívida antiga (compras de quando o ouro não descontava): perdoada, para o saldo voltar a subir.
  const debt = Number((g.items as { debt?: number } | undefined)?.debt ?? 0);
  if (debt > 0) { const spent = Math.max(0, Number(pet.spent ?? 0) - debt); await sb.from("pets").update({ spent }).not("user_id", "is", null); pet.spent = spent as never; }
  return { sb, pet, items: g.items } as const;
}
const doneItems = () => { revalidatePath("/mascote"); revalidatePath("/"); revalidatePath("/status"); return null; };

/** Equipa (ou tira) um item. O servidor confere se o item é mesmo seu. */
export async function equipItem(slot: string, id: string | null): Promise<string | null> {
  if (!SLOTS.some((s) => s.slot === slot)) return "Espaço inválido.";
  const w = await walletState(); if ("err" in w) return w.err!;
  const eq = { ...((w.pet.equipped ?? {}) as Record<string, unknown>) };
  if (id === null) delete eq[slot];
  else {
    const it = gearById(id);
    if (!it || it.slot !== slot) return "Item inválido para este espaço.";
    if (!w.items.owned[id]) return "Você ainda não tem este item.";
    eq[slot] = { id, at: todayISO() };
  }
  const { error } = await w.sb.from("pets").update({ equipped: eq }).not("user_id", "is", null);
  return error ? error.message : doneItems();
}

/** Compra um item de saque com Ouro de caça. */
export async function buyItem(id: string): Promise<string | null> {
  const it = gearById(id); if (!it || !buyable(it)) return "Este item não está à venda.";
  const w = await walletState(); if ("err" in w) return w.err!;
  if (w.items.owned[id]) return "Você já tem este item.";
  if (w.items.gold < PRICE[it.tier]) return "Ouro insuficiente. Cace mais feras no Treino.";
  const bought = [...new Set([...((w.pet.bought as string[]) ?? []), id])];
  const { error } = await w.sb.from("pets").update({ bought, spent: Number(w.pet.spent ?? 0) + PRICE[it.tier] }).not("user_id", "is", null);
  return error ? error.message : doneItems();
}

/** Evolui um item (até o nível 5): +1 ponto percentual de bônus por nível. */
export async function upgradeItem(id: string): Promise<string | null> {
  const it = gearById(id); if (!it) return "Item inválido.";
  const w = await walletState(); if ("err" in w) return w.err!;
  if (!w.items.owned[id]) return "Você ainda não tem este item.";
  const lv = w.items.levels[id] ?? 1; if (lv >= MAX_LEVEL) return "Este item já está no nível máximo.";
  const cost = upgradeCost(it, lv); if (w.items.gold < cost) return "Ouro insuficiente para evoluir.";
  const levels = { ...((w.pet.levels ?? {}) as Record<string, number>), [id]: lv + 1 };
  const { error } = await w.sb.from("pets").update({ levels, spent: Number(w.pet.spent ?? 0) + cost }).not("user_id", "is", null);
  return error ? error.message : doneItems();
}

/** Escolhe a fera domada que acompanha você (ou nenhuma). O servidor confere se ela foi mesmo domada. */
export async function setActiveBeast(id: string | null): Promise<string | null> {
  const w = await walletState(); if ("err" in w) return w.err!;
  if (id !== null && !w.items.army.some((t) => t.id === id)) return "Você ainda não domou esta fera.";
  const { error } = await w.sb.from("pets").update({ active_beast: id }).not("user_id", "is", null);
  return error ? error.message : doneItems();
}

/** Registra o resultado do minigame de domar. Uma tentativa por oportunidade; o servidor confere se ela existe e está aberta. */
export async function attemptTame(key: string, ok: boolean): Promise<string | null> {
  const w = await walletState(); if ("err" in w) return w.err!;
  if (!w.items.pending.some((p) => p.key === key)) return "Esta fera não está mais ao seu alcance.";
  const tries = { ...((w.pet.tame_tries ?? {}) as Record<string, string>), [key]: ok ? "ok" : "falha" };
  const { error } = await w.sb.from("pets").update({ tame_tries: tries }).not("user_id", "is", null);
  return error ? error.message : doneItems();
}

// ── Masmorra interativa: o jogador escolhe cada ação; o servidor guarda a semente e confere tudo no fim ──
type Run = { id: number; seed: number; hp: number; stage: number; stats: import("@/lib/dungeon").Stats; at: string; goldBuff?: number; ally?: boolean; skills?: string[]; mode?: "normal" | "heroico"; date?: string; helper?: string; bag?: Record<string, number>; meta?: string[]; map?: import("@/lib/atlas").MapItem; dashSkill?: string };
export type Journal = { lore: string[]; kinds: Record<string, number>; explorador: { ajudou: number | null; voltou: boolean } };
const emptyJournal = (): Journal => ({ lore: [], kinds: {}, explorador: { ajudou: null, voltou: false } });
async function readPrefs(sb: Awaited<ReturnType<typeof createClient>>) {
  const { data } = await sb.from("settings").select("prefs").maybeSingle();
  return (data?.prefs ?? {}) as Record<string, unknown>;
}

/** Entra na masmorra: confere limites, gasta a entrada do dia e devolve a semente da luta. */
export async function startDungeon(id: number, mode: "normal" | "heroico" = "normal", mapId?: string): Promise<{ error?: string; run?: Run; name?: string }> {
  if (mode !== "normal" && mode !== "heroico") return { error: "Modo inválido." };
  const { RUNS_PER_DAY, getDungeon, ABYSS_BASE } = await import("@/lib/dungeon");
  const d = getDungeon(id); if (!d || id > ABYSS_BASE + 500) return { error: "Masmorra inválida." };
  const isAbyss = id > ABYSS_BASE && id < 200, isMap = id > 200;
  const sb = await createClient();
  const g = await loadGame(sb, await getSettings(sb), todayISO());
  if (!g.dungeon || !g.pet) return { error: "Adote um mascote primeiro." };
  if (!g.dungeon.ready) return { error: "Rode o SQL 20261203000000_masmorras.sql no Supabase." };
  // Modo teste do dono: sem limite diário e com vida cheia.
  const { isOwner } = await import("@/lib/edition");
  const owner = isOwner((await sb.auth.getUser()).data.user?.email);
  if (owner) g.dungeon.hp = g.dungeon.stats.maxHp;
  if (!owner && g.dungeon.runsToday >= RUNS_PER_DAY) return { error: `O mascote já entrou ${RUNS_PER_DAY} vezes hoje. Ele volta amanhã.` };
  const prefs0 = await readPrefs(sb), abyssBest = Number((prefs0.abismo as { best?: number } | undefined)?.best ?? 0);
  // Atlas: o mapa precisa estar no seu baú de mapas; ele é consumido ao entrar.
  let mapItem: import("@/lib/atlas").MapItem | undefined, atlasLeft: unknown;
  if (isMap) {
    const { EMPTY_ATLAS } = await import("@/lib/atlas"); const at = { ...EMPTY_ATLAS, ...((prefs0.atlas ?? {}) as object) } as typeof EMPTY_ATLAS;
    // "auto": mapa sorteado pelo botão único (não gasta mapa do Atlas).
    if (mapId === "auto") mapItem = { id: `auto${Date.now().toString(36)}`, tier: (id - 200) % 20, rarity: "normal", mods: [] };
    else { mapItem = at.maps.find((m) => m.id === mapId && 200 + m.tier === id); if (!mapItem) return { error: "Esse mapa não está no seu Atlas." };
      atlasLeft = { ...at, maps: at.maps.filter((m) => m.id !== mapId) }; }
  }
  if (isMap) { /* sem andar exigido além do Atlas */ }
  else if (isAbyss) { const st = id - ABYSS_BASE; if (!(st === 1 || (st % 5 === 0 && st <= abyssBest))) return { error: "Comece na profundidade 1 ou num checkpoint que você já alcançou (5, 10, 15…)." }; if (mode !== "normal") return { error: "O Abismo não tem modo Heroico." }; }
  else if (d.id > g.dungeon.best + 1) return { error: "Vença o andar anterior primeiro." };
  if (!isAbyss && mode === "heroico" && d.id > g.dungeon.best) return { error: "O modo Heroico abre depois que você vence o andar no Normal." };
  if (g.dungeon.hp < g.dungeon.stats.maxHp * 0.2) return { error: "Vida baixa demais. Deixe o mascote descansar (regenera 25% por hora)." };
  const prefs = prefs0;
  // Humor e comida mexem no ataque desta entrada; o bônus da comida é gasto aqui.
  const { mood } = await import("@/lib/pet-care");
  const care = (prefs.petCare ?? {}) as { fedAt?: string; buff?: { atk?: number; gold?: number } | null; meals?: number };
  const m = mood(care, (g as unknown as { week?: { date: string; xp: number }[] }).week ?? []);
  const atkMult = 1 + m.atk + (care.buff?.atk ?? 0);
  const j = (prefs.descobertas as Journal | undefined) ?? emptyJournal();
  const ally = j.explorador.ajudou !== null && j.explorador.ajudou < id && !j.explorador.voltou;
  const helperId = (g.items as { active?: string | null } | undefined)?.active ?? null;
  const helper = helperId ? (await import("@/lib/bestiary")).ALL(helperId as never).name : undefined;
  const { applyClass } = await import("@/lib/classes");
  const cls = (prefs0.classes as { active?: string } | undefined)?.active ?? null;
  g.dungeon.stats = applyClass(g.dungeon.stats, cls as never);
  // Mochila: o que vai junto sai do inventário agora; o que sobrar volta no fim.
  const { packFor } = await import("@/lib/bag");
  const inv = (prefs0.mochila ?? {}) as Record<string, number>, pack = packFor(inv) as Record<string, number>;
  const meta = ((prefs0.legado as { owned?: string[] } | undefined)?.owned ?? []);
  const run: Run = { dashSkill: String(prefs0.dashSkill ?? "investida"), map: mapItem, meta, bag: pack, helper, mode, date: todayISO(), ally, skills: (prefs.habilidades as string[] | undefined) ?? [], id, seed: randomInt(1, 2 ** 31 - 1), hp: g.dungeon.hp, stage: g.dungeon.stage, stats: { ...g.dungeon.stats, atk: Math.round(g.dungeon.stats.atk * atkMult) }, at: new Date().toISOString(), goldBuff: care.buff?.gold ?? 0 };
  const { data: cur } = await sb.from("pets").select("dungeon_runs").maybeSingle();
  const runs = { ...((cur?.dungeon_runs ?? {}) as Record<string, number>), [todayISO()]: g.dungeon.runsToday + 1 };
  await sb.from("pets").update({ dungeon_runs: runs }).not("user_id", "is", null);
  const invLeft = Object.fromEntries(Object.entries(inv).map(([k, n]) => [k, Math.max(0, n - (pack[k] ?? 0))]));
  const { error } = await sb.from("settings").update({ prefs: { ...prefs, ...(atlasLeft ? { atlas: atlasLeft } : {}), mochila: invLeft, dungeonRun: run, petCare: { ...care, buff: null } } }).not("id", "is", null);
  if (error) return { error: error.message };
  return { run, name: d.name };
}

/** Sai da masmorra: refaz a luta com as ações enviadas, aplica vida, ouro, essência e o saque do chefe. */
export async function finishDungeon(acts: string[]): Promise<{ error?: string; win?: boolean; gold?: number; essence?: number; drop?: { id: string; name: string; tier: string } | null; missions?: { icon: string; text: string; gold: number }[]; silver?: number; runLv?: number; rare?: { egg?: { species: string; name: string; duplicate: boolean }; relic?: { id: string; name: string } } | null; atlasLoot?: { maps: number; orbs: Record<string, number>; tierUp: boolean } | null }> {
  const { replay, rewards, discoveries } = await import("@/lib/combat");
  const { modsFor } = await import("@/lib/modes");
  const { dungeonDrop } = await import("@/lib/items");
  const list = z.array(z.string().max(20)).max(20000).parse(acts);
  const sb = await createClient();
  const prefs = await readPrefs(sb);
  const run = prefs.dungeonRun as Run | undefined;
  if (!run) return { error: "Nenhuma masmorra em andamento." };
  const { getDungeon, ABYSS_BASE } = await import("@/lib/dungeon");
  const d = getDungeon(run.id)!, isAbyss = run.id > ABYSS_BASE && run.id < 200;
  const baseMods = { ...modsFor(run.mode ?? "normal", run.date ?? todayISO()), helper: run.helper, bag: run.bag, meta: run.meta ?? [] };
  const mods = run.map ? (await import("@/lib/atlas")).applyMapMods(baseMods, run.map) : baseMods;
  const s = replay(run.stats, run.stage, run.hp, d, run.seed, list as never, !!run.ally, run.skills ?? [], mods);
  // Saiu no meio (ou fechou o app): conta como retirada.
  const r = rewards(s, d);
  const { data: cur } = await sb.from("pets").select("dungeon_gold,dungeon_best,bonus_essence,bought,spent").maybeSingle();
  const owned = new Set<string>(((cur?.bought ?? []) as string[]));
  const lootFloor = run.map ? Math.min(12, 2 + run.map.tier) : isAbyss ? Math.min(12, 2 + Math.floor((run.id - ABYSS_BASE) / 2)) : run.mode === "heroico" ? Math.min(12, d.id + 2) : d.id;
  const dropId = s.win || (isAbyss && s.cleared >= 3) ? dungeonDrop(isAbyss ? Math.min(12, 2 + Math.floor(reachedEarly(run.id, s.cleared) / 2)) : lootFloor, run.seed, owned, run.mode === "heroico") : null;
  // Item achado no chão do mapa: vale mesmo sem vencer o chefe (você carregou ele até a saída).
  const groundId = s.field?.i ? dungeonDrop(lootFloor, (run.seed ^ 0x9e3779b9) >>> 0, new Set([...owned, ...(dropId ? [dropId] : [])])) : null;
  const g = await loadGame(sb, await getSettings(sb), todayISO());
  const goldMult = 1 + (g.dungeon?.gear?.gold ?? 0) / 100 + (run.goldBuff ?? 0);
  // Missões do dia: conferidas aqui, pagam ouro uma vez cada.
  const { missionsOf } = await import("@/lib/missions");
  const today = run.date ?? todayISO(), ms = (prefs.missoes as { date?: string; done?: string[] } | undefined) ?? {};
  const doneBefore = ms.date === today ? ms.done ?? [] : [];
  const newly = missionsOf(today).filter((m) => !doneBefore.includes(m.key) && m.check(s, { boss: true, heroic: run.mode === "heroico", abyss: isAbyss }));
  const gold = Math.round(r.gold * goldMult) + newly.reduce((a, m) => a + m.gold, 0);
  const { error } = await sb.from("pets").update({ hp: Math.max(0, r.hp), hp_at: new Date().toISOString(),
    dungeon_gold: Number(cur?.dungeon_gold ?? 0) + gold, ...(Number((g.items as { debt?: number } | undefined)?.debt ?? 0) > 0 ? { spent: Math.max(0, Number(cur?.spent ?? 0) - Number((g.items as { debt?: number }).debt)) } : {}), bonus_essence: Number(cur?.bonus_essence ?? 0) + r.essence,
    dungeon_best: Math.max(Number(cur?.dungeon_best ?? 0), s.win && !isAbyss && !run.map ? d.id : 0),
    ...((dropId && !owned.has(dropId)) || (groundId && !owned.has(groundId)) ? { bought: [...new Set([...owned, ...(dropId ? [dropId] : []), ...(groundId ? [groundId] : [])])] } : {}) }).not("user_id", "is", null);
  if (error) return { error: error.message };
  // Eventos: ovo de mascote exclusivo e relíquia (só em vitórias).
  let rare: { egg?: { species: string; name: string; duplicate: boolean }; relic?: { id: string; name: string } } | null = null;
  if (s.win) {
    const { rareChances } = await import("@/lib/world-events"), { SPECIES } = await import("@/lib/pet");
    const ch = rareChances(today, run.mode === "heroico" || (isAbyss && reachedEarly(run.id, s.cleared) >= 10));
    if (randomInt(0, 10000) < ch.egg * 100) {
      const sp = SPECIES.find((x) => x.key === ch.ev.pet)!, { data: had } = await sb.from("pet_draws").select("id").eq("species", sp.key).limit(1);
      const duplicate = !!had?.length, month = today.slice(0, 7);
      const ins = await sb.from("pet_draws").insert({ month, species: sp.key, duplicate, free: true });
      if (!ins.error) { rare = { egg: { species: sp.key, name: sp.name, duplicate } }; if (duplicate) await sb.from("pets").update({ bonus_essence: Number(cur?.bonus_essence ?? 0) + r.essence + 300 }).not("user_id", "is", null); }
    }
    const miss = ch.ev.relics.filter((x) => !owned.has(x));
    if (miss.length && randomInt(0, 10000) < ch.relic * 100) {
      const rid = miss[randomInt(0, miss.length)], it = gearById(rid)!;
      const { data: now } = await sb.from("pets").select("bought").maybeSingle();
      await sb.from("pets").update({ bought: [...new Set([...((now?.bought ?? []) as string[]), rid])] }).not("user_id", "is", null);
      rare = { ...(rare ?? {}), relic: { id: rid, name: it.name } };
    }
  }
  const { dungeonRun: _drop, ...rest } = prefs; void _drop;
  // Diário de descobertas: guarda o que foi lido e vivido, e o destino do explorador.
  const found = discoveries(s, d, list), j = (prefs.descobertas as Journal | undefined) ?? emptyJournal();
  const kinds = { ...j.kinds }; for (const k of found.kinds) kinds[k] = (kinds[k] ?? 0) + 1;
  const explorador = found.returned ? { ...j.explorador, voltou: true } : found.helped ? { ajudou: d.id, voltou: false } : j.explorador;
  // O que sobrou da mochila volta para o inventário.
  { const inv = { ...((prefs.mochila ?? {}) as Record<string, number>) }; for (const [k, n] of Object.entries(s.bag ?? {})) inv[k] = (inv[k] ?? 0) + Math.max(0, n); rest.mochila = inv; }
  // Legado: Prata e estatísticas permanentes.
  { const { addRun, EMPTY_LEGACY } = await import("@/lib/legacy"); const l = (prefs.legado as typeof EMPTY_LEGACY | undefined) ?? EMPTY_LEGACY;
    rest.legado = addRun({ ...EMPTY_LEGACY, ...l, stats: { ...EMPTY_LEGACY.stats, ...(l.stats ?? {}) } }, s, isAbyss ? reachedEarly(run.id, s.cleared) : 0); }
  // Atlas: o chefe do mapa derruba mais mapas e orbes.
  let atlasLoot: { maps: number; orbs: Record<string, number>; tierUp: boolean } | null = null;
  if (run.map && s.win) {
    const { EMPTY_ATLAS, mapLoot, STASH } = await import("@/lib/atlas");
    const at = { ...EMPTY_ATLAS, ...((prefs.atlas ?? {}) as object) } as typeof EMPTY_ATLAS, loot = mapLoot(run.map, run.seed), orbs = { ...at.orbs };
    for (const [k, n] of Object.entries(loot.orbs)) orbs[k as keyof typeof orbs] = (orbs[k as keyof typeof orbs] ?? 0) + (n ?? 0);
    rest.atlas = { ...at, maps: [...at.maps, ...loot.maps].slice(0, STASH), orbs, best: Math.max(at.best, run.map.tier), done: at.done + 1 };
    atlasLoot = { maps: loot.maps.length, orbs: loot.orbs as Record<string, number>, tierUp: loot.maps.some((m) => m.tier > run.map!.tier) };
  }
  // Sem mapa, sem farm: chefes dos andares e do Abismo às vezes derrubam um mapa de tier baixo.
  if (!run.map && s.tally.bosses > 0 && (prefs.atlas || g.dungeon?.best && g.dungeon.best >= 3)) {
    const { EMPTY_ATLAS, STASH } = await import("@/lib/atlas"); const at = { ...EMPTY_ATLAS, ...(((rest.atlas ?? prefs.atlas) ?? {}) as object) } as typeof EMPTY_ATLAS;
    if (randomInt(0, 100) < 45) { const tier = Math.max(1, Math.min(4, Math.floor((isAbyss ? reachedEarly(run.id, s.cleared) : d.id) / 3) + 1)); rest.atlas = { ...at, maps: [...at.maps, { id: `b${run.seed.toString(36)}`, tier, rarity: "normal", mods: [] }].slice(0, STASH) }; atlasLoot = { maps: 1, orbs: {}, tierUp: false }; }
  }
  rest.missoes = { date: today, done: [...doneBefore, ...newly.map((m) => m.key)] };
  // Cada missão cumprida também dá 1 bilhete de sorteio de classe.
  if (newly.length) { const c = (prefs.classes as { owned?: string[]; active?: string | null; tickets?: number } | undefined) ?? {}; rest.classes = { owned: c.owned ?? [], active: c.active ?? null, tickets: (c.tickets ?? 0) + newly.length }; }
  const reached = isAbyss ? run.id - ABYSS_BASE - 1 + Math.floor(s.cleared / 3) : 0;
  if (isAbyss && reached > 0) { const ab = (prefs.abismo as { best?: number } | undefined)?.best ?? 0; rest.abismo = { best: Math.max(ab, reached) }; }
  rest.descobertas = { lore: [...new Set([...j.lore, ...found.lore])], kinds, explorador } satisfies Journal;
  await sb.from("settings").update({ prefs: rest }).not("id", "is", null);
  // Ranking semanal (tabela pública só com o nome do mascote e o placar). Se a tabela não existir, segue sem ranking.
  if (s.win || reached > 0) await bumpRanking(sb, { abyss: reached, boss: true }).catch(() => {});
  revalidatePath("/mascote");
  const it = dropId ? gearById(dropId) : groundId ? gearById(groundId) : null;
  const { silverOf } = await import("@/lib/legacy");
  return { rare, atlasLoot, silver: silverOf(s), runLv: s.run?.lv ?? 1, win: s.win, gold, essence: r.essence, drop: it ? { id: it.id, name: it.name, tier: it.tier } : null, missions: newly.map((m) => ({ icon: m.icon, text: m.text, gold: m.gold })) };
}

const reachedEarly = (id: number, cleared: number) => id - 100 - 1 + Math.floor(cleared / 3);
const weekOf = (iso: string) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return todayISO(d); };
const score = (r: { abismo: number; vitorias: number; chefes: number }) => r.abismo * 100 + r.chefes * 30 + r.vitorias * 10;
async function bumpRanking(sb: Awaited<ReturnType<typeof createClient>>, x: { abyss: number; boss: boolean }) {
  const { data: me } = await sb.auth.getUser(); if (!me.user) return;
  const { data: pet } = await sb.from("pets").select("name").maybeSingle();
  const semana = weekOf(todayISO());
  const { data: cur, error } = await sb.from("ranking_semanal").select("abismo,vitorias,chefes").eq("user_id", me.user.id).eq("semana", semana).maybeSingle();
  if (error) return;
  const row = { abismo: Math.max(cur?.abismo ?? 0, x.abyss), vitorias: (cur?.vitorias ?? 0) + 1, chefes: (cur?.chefes ?? 0) + (x.boss ? 1 : 0) };
  await sb.from("ranking_semanal").upsert({ user_id: me.user.id, semana, apelido: String(pet?.name ?? "Mascote").slice(0, 40), ...row, pontos: score(row), atualizado: new Date().toISOString() });
}
/** Top 20 da semana e a sua posição. */
export async function getRanking(): Promise<{ ready: boolean; semana: string; top: { apelido: string; abismo: number; vitorias: number; chefes: number; pontos: number; me: boolean }[]; mine: number | null }> {
  const sb = await createClient(), semana = weekOf(todayISO());
  const { data: me } = await sb.auth.getUser();
  const { data, error } = await sb.from("ranking_semanal").select("user_id,apelido,abismo,vitorias,chefes,pontos").eq("semana", semana).order("pontos", { ascending: false }).limit(20);
  if (error) return { ready: false, semana, top: [], mine: null };
  const top = (data ?? []).map((r) => ({ apelido: r.apelido as string, abismo: r.abismo as number, vitorias: r.vitorias as number, chefes: r.chefes as number, pontos: r.pontos as number, me: r.user_id === me.user?.id }));
  let mine: number | null = top.findIndex((r) => r.me); if (mine < 0) {
    const { data: my } = await sb.from("ranking_semanal").select("pontos").eq("user_id", me.user?.id ?? "").eq("semana", semana).maybeSingle();
    if (my) { const { count } = await sb.from("ranking_semanal").select("user_id", { count: "exact", head: true }).eq("semana", semana).gt("pontos", my.pontos); mine = (count ?? 0); } else mine = null;
  }
  return { ready: true, semana, top, mine: mine === null ? null : mine + 1 };
}

/** Mochila: inventário de itens de uso. */
export async function getBag(): Promise<Record<string, number>> {
  const sb = await createClient(); return ((await readPrefs(sb)).mochila ?? {}) as Record<string, number>;
}
export async function buyBagItem(key: string): Promise<string | null> {
  const { bagItem } = await import("@/lib/bag");
  const b = bagItem(key); if (!b) return "Item inválido.";
  const w = await walletState(); if ("err" in w) return w.err!;
  if (w.items.gold < b.price) return `Ouro insuficiente: custa ${b.price}.`;
  const prefs = await readPrefs(w.sb), inv = { ...((prefs.mochila ?? {}) as Record<string, number>) };
  if ((inv[key] ?? 0) >= 20) return "A mochila já está cheia desse item (20).";
  const { error } = await w.sb.from("pets").update({ spent: Number(w.pet.spent ?? 0) + b.price }).not("user_id", "is", null);
  if (error) return error.message;
  inv[key] = (inv[key] ?? 0) + 1;
  await w.sb.from("settings").update({ prefs: { ...prefs, mochila: inv } }).not("id", "is", null);
  return doneItems();
}

/** Atlas de mapas: na primeira vez, 3 mapas de presente. */
export async function getAtlas() {
  const { EMPTY_ATLAS, starterMaps } = await import("@/lib/atlas");
  const sb = await createClient(), prefs = await readPrefs(sb);
  if (!prefs.atlas) { const at = { ...EMPTY_ATLAS, maps: starterMaps(), orbs: { transmutacao: 2, alquimia: 1, caos: 0, horda: 1 } }; await sb.from("settings").update({ prefs: { ...prefs, atlas: at } }).not("id", "is", null); return at; }
  const at0 = { ...EMPTY_ATLAS, ...(prefs.atlas as object) } as typeof EMPTY_ATLAS;
  return { ...at0, orbs: { ...EMPTY_ATLAS.orbs, ...at0.orbs } };
}
export async function craftMap(mapId: string, orb: string): Promise<string | null> {
  const { EMPTY_ATLAS, ORBS, craft } = await import("@/lib/atlas");
  if (!(orb in ORBS)) return "Orbe inválido.";
  const sb = await createClient(), prefs = await readPrefs(sb), at = { ...EMPTY_ATLAS, ...((prefs.atlas ?? {}) as object) } as typeof EMPTY_ATLAS;
  const k = orb as keyof typeof at.orbs; if ((at.orbs[k] ?? 0) < 1) return `Você não tem ${ORBS[k].name}.`;
  const m = at.maps.find((x) => x.id === mapId); if (!m) return "Mapa não encontrado.";
  const r = craft(m, k, randomInt(1, 2 ** 31 - 1)); if (typeof r === "string") return r;
  await sb.from("settings").update({ prefs: { ...prefs, atlas: { ...at, orbs: { ...at.orbs, [k]: at.orbs[k] - 1 }, maps: at.maps.map((x) => (x.id === mapId ? r : x)) } } }).not("id", "is", null);
  return null;
}

/** Legado (metaprogressão). */
export async function getLegacy() {
  const { EMPTY_LEGACY } = await import("@/lib/legacy");
  const sb = await createClient(), l = ((await readPrefs(sb)).legado ?? {}) as Partial<typeof EMPTY_LEGACY>;
  return { ...EMPTY_LEGACY, ...l, stats: { ...EMPTY_LEGACY.stats, ...(l.stats ?? {}) } };
}
export async function buyPerk(key: string): Promise<string | null> {
  const { PERKS, EMPTY_LEGACY } = await import("@/lib/legacy");
  const p = PERKS.find((x) => x.key === key); if (!p) return "Desbloqueio inválido.";
  const sb = await createClient(), prefs = await readPrefs(sb), raw = (prefs.legado ?? {}) as Partial<typeof EMPTY_LEGACY>;
  const l = { ...EMPTY_LEGACY, ...raw, stats: { ...EMPTY_LEGACY.stats, ...(raw.stats ?? {}) } };
  if (l.owned.includes(key)) return "Você já tem esse desbloqueio.";
  if (!p.done(l)) return `Complete a missão primeiro: ${p.quest}.`;
  if (l.silver < p.price) return `Prata insuficiente: custa ${p.price}.`;
  await sb.from("settings").update({ prefs: { ...prefs, legado: { ...l, silver: l.silver - p.price, owned: [...l.owned, key] } } }).not("id", "is", null);
  revalidatePath("/mascote"); return null;
}

/** Habilidade do espaço (exploração): investida, explosão, projéteis, lâminas ou raio. */
export async function setDashSkill(key: string): Promise<string | null> {
  const ok = ["investida", "nova", "projeteis", "laminas", "raio"]; if (!ok.includes(key)) return "Habilidade inválida.";
  const sb = await createClient(), prefs = await readPrefs(sb);
  await sb.from("settings").update({ prefs: { ...prefs, dashSkill: key } }).not("id", "is", null); return null;
}
export async function getDashSkill(): Promise<string> { const sb = await createClient(); return String((await readPrefs(sb)).dashSkill ?? "investida"); }

/**
 * Botão único: escolhe a próxima entrada. Intercala andar e mapa do Atlas e casa a dificuldade com o seu poder
 * (nível, atributos, itens, treino e classe). Prefere avançar quando o próximo andar está ao seu alcance.
 */
async function pickAuto() {
  const { DUNGEONS, power, recommended, mapDungeon, mapId } = await import("@/lib/dungeon");
  const sb = await createClient(), g = await loadGame(sb, await getSettings(sb), todayISO()), prefs = await readPrefs(sb);
  if (!g.dungeon) return null;
  const { applyClass } = await import("@/lib/classes");
  const p = power(applyClass(g.dungeon.stats, ((prefs.classes as { active?: string } | undefined)?.active ?? null) as never)), n = Number(prefs.autoCount ?? 0);
  // Sem níveis: o tier é o mais forte que combina com o seu poder; o cenário é sorteado entre todos.
  let tier = 1; for (let t = 1; t <= 16; t++) if (recommended(mapDungeon(t)) <= p * 1.05) tier = t;
  const at = (prefs.atlas ?? null) as { maps?: { id: string; tier: number }[] } | null;
  const own = n % 3 === 2 ? (at?.maps ?? []).filter((m) => Math.abs(m.tier - tier) <= 1).sort((a, b) => b.tier - a.tier)[0] : undefined;
  // Sorteio raro (~1 em 8): o Abismo Infinito, começando no seu último checkpoint.
  const roll = (n * 2654435761 + new Date().getDate() * 97) >>> 0;
  if (n > 1 && roll % 8 === 0) {
    const { abyss } = await import("@/lib/dungeon"), best = Number((prefs.abismo as { best?: number } | undefined)?.best ?? 0);
    const start = Math.max(1, Math.floor(best / 5) * 5), d = abyss(start);
    return { kind: "abismo" as const, id: d.id, mapId: undefined, label: `🔥 Abismo Infinito · profundidade ${start}`, power: p, rec: recommended(d) };
  }
  if (own) return { kind: "mapa" as const, id: mapId(own.tier), mapId: own.id, label: `Mapa do seu Atlas · Tier ${own.tier}`, power: p, rec: recommended(mapDungeon(own.tier)) };
  const theme = 1 + ((n * 7 + new Date().getDate() * 3) % DUNGEONS.length), d = mapDungeon(tier, theme);
  return { kind: "mapa" as const, id: d.id, mapId: "auto", label: d.name, power: p, rec: recommended(d) };
}
export async function previewAuto() { return pickAuto(); }
export async function startAuto(): Promise<{ error?: string; run?: Run; name?: string }> {
  const pick = await pickAuto(); if (!pick) return { error: "Adote um mascote primeiro." };
  const r = await startDungeon(pick.id, "normal", pick.mapId);
  if (!r.error) { const sb = await createClient(), prefs = await readPrefs(sb); await sb.from("settings").update({ prefs: { ...prefs, autoCount: Number(prefs.autoCount ?? 0) + 1 } }).not("id", "is", null); }
  return r;
}

/** Classes do mascote. */
export async function getClasses() {
  const sb = await createClient(), c = ((await readPrefs(sb)).classes ?? {}) as { owned?: string[]; active?: string | null; tickets?: number };
  return { owned: c.owned ?? [], active: c.active ?? null, tickets: c.tickets ?? 0 };
}
/** Sorteio de classe: gasta 1 bilhete (das missões) ou ouro. */
export async function spinClass(pay: "ticket" | "gold"): Promise<{ error?: string; got?: string }> {
  const { drawClass, SPIN_GOLD } = await import("@/lib/classes");
  const w = await walletState(); if ("err" in w) return { error: w.err! };
  const prefs = await readPrefs(w.sb), c = (prefs.classes ?? {}) as { owned?: string[]; active?: string | null; tickets?: number };
  const owned = (c.owned ?? []) as never[], tickets = c.tickets ?? 0;
  if (pay === "ticket" && tickets < 1) return { error: "Sem bilhetes. Cumpra missões de masmorra para ganhar." };
  if (pay === "gold" && w.items.gold < SPIN_GOLD) return { error: `Ouro insuficiente: o sorteio custa ${SPIN_GOLD}.` };
  const got = drawClass(owned, randomInt(0, 1_000_000) / 1_000_000); if (!got) return { error: "Você já tem todas as classes." };
  if (pay === "gold") { const { error } = await w.sb.from("pets").update({ spent: Number(w.pet.spent ?? 0) + SPIN_GOLD }).not("user_id", "is", null); if (error) return { error: error.message }; }
  await w.sb.from("settings").update({ prefs: { ...prefs, classes: { owned: [...owned, got], active: c.active ?? got, tickets: pay === "ticket" ? tickets - 1 : tickets } } }).not("id", "is", null);
  revalidatePath("/mascote");
  return { got };
}
export async function setClass(key: string | null): Promise<string | null> {
  const sb = await createClient(), prefs = await readPrefs(sb), c = (prefs.classes ?? {}) as { owned?: string[]; active?: string | null; tickets?: number };
  if (key && !(c.owned ?? []).includes(key)) return "Você ainda não tem essa classe.";
  await sb.from("settings").update({ prefs: { ...prefs, classes: { owned: c.owned ?? [], active: key, tickets: c.tickets ?? 0 } } }).not("id", "is", null);
  revalidatePath("/mascote"); return null;
}

/** Estado das missões do dia e recorde do Abismo. */
export async function getDungeonExtras(): Promise<{ date: string; done: string[]; abyssBest: number }> {
  await walletState().catch(() => null); // perdoa a dívida antiga de ouro ao abrir a tela
  const sb = await createClient(), prefs = await readPrefs(sb), today = todayISO(), ms = (prefs.missoes as { date?: string; done?: string[] } | undefined) ?? {};
  return { date: today, done: ms.date === today ? ms.done ?? [] : [], abyssBest: Number((prefs.abismo as { best?: number } | undefined)?.best ?? 0) };
}

/** Diário de descobertas do jogador. */
export async function getJournal(): Promise<Journal> {
  const sb = await createClient();
  return ((await readPrefs(sb)).descobertas as Journal | undefined) ?? emptyJournal();
}

/** Masmorra que ficou aberta (app fechado no meio): permite continuar de onde parou no navegador ou encerrar. */
export async function pendingDungeon(): Promise<Run | null> {
  const sb = await createClient();
  const run = (await readPrefs(sb)).dungeonRun as Run | undefined;
  return run ?? null;
}

// ── Treino de atributos e loja de habilidades (gastam Ouro) ──
export async function trainAttr(key: string): Promise<string | null> {
  const { TRAIN, TRAIN_MAX, trainCost } = await import("@/lib/upgrades");
  const t = TRAIN.find((x) => x.key === key); if (!t) return "Atributo inválido.";
  const w = await walletState(); if ("err" in w) return w.err!;
  const prefs = await readPrefs(w.sb), tr = (prefs.treino ?? {}) as Record<string, number>, lv = tr[t.key] ?? 0;
  if (lv >= TRAIN_MAX) return `${t.name} já está no máximo.`;
  const cost = trainCost(t.key, lv);
  if (w.items.gold < cost) return `Ouro insuficiente: custa ${cost}.`;
  const { error } = await w.sb.from("pets").update({ spent: Number(w.pet.spent ?? 0) + cost }).not("user_id", "is", null);
  if (error) return error.message;
  await w.sb.from("settings").update({ prefs: { ...prefs, treino: { ...tr, [t.key]: lv + 1 } } }).not("id", "is", null);
  return doneItems();
}
export async function buySkill(key: string): Promise<string | null> {
  const { SKILL_PRICE } = await import("@/lib/upgrades");
  const price = SKILL_PRICE[key]; if (!price) return "Habilidade inválida.";
  const w = await walletState(); if ("err" in w) return w.err!;
  const prefs = await readPrefs(w.sb), have = (prefs.habilidades ?? []) as string[];
  if (have.includes(key)) return "Você já tem essa habilidade.";
  if (w.items.gold < price) return `Ouro insuficiente: custa ${price}.`;
  const { error } = await w.sb.from("pets").update({ spent: Number(w.pet.spent ?? 0) + price }).not("user_id", "is", null);
  if (error) return error.message;
  await w.sb.from("settings").update({ prefs: { ...prefs, habilidades: [...have, key] } }).not("id", "is", null);
  return doneItems();
}

// ── Cuidado: alimentar (gasta Ouro, cura e dá bônus na próxima masmorra) ──
export async function feedPet(food: string): Promise<string | null> {
  const { FOODS } = await import("@/lib/pet-care");
  const f = FOODS.find((x) => x.key === food); if (!f) return "Comida inválida.";
  const w = await walletState(); if ("err" in w) return w.err!;
  if (w.items.gold < f.price) return `Ouro insuficiente: ${f.name} custa ${f.price}.`;
  const g = await loadGame(w.sb, await getSettings(w.sb), todayISO());
  const maxHp = g.dungeon?.stats.maxHp ?? 0, hp = g.dungeon?.hp ?? 0;
  const prefs = await readPrefs(w.sb);
  const care = (prefs.petCare ?? {}) as { fedAt?: string; buff?: { atk?: number; gold?: number } | null; meals?: number };
  const buff = f.buff ? { atk: Math.max(care.buff?.atk ?? 0, f.buff.atk ?? 0), gold: Math.max(care.buff?.gold ?? 0, f.buff.gold ?? 0) } : care.buff ?? null;
  const { error } = await w.sb.from("pets").update({ spent: Number(w.pet.spent ?? 0) + f.price, ...(maxHp ? { hp: Math.min(maxHp, Math.round(hp + maxHp * f.heal)), hp_at: new Date().toISOString() } : {}) }).not("user_id", "is", null);
  if (error) return error.message;
  await w.sb.from("settings").update({ prefs: { ...prefs, petCare: { fedAt: new Date().toISOString(), buff, meals: (care.meals ?? 0) + 1 } } }).not("id", "is", null);
  return doneItems();
}

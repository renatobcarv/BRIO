// Combate por turnos com escolha do jogador. Inimigos mostram a intenção antes (como em Slay the Spire); estados (sangramento,
// fraqueza, atordoamento, bloqueio); salas com escolha entre elas. Determinístico pela semente: o servidor refaz a luta com as
// mesmas ações e confere o resultado. Puro e testável.
import type { BeastId } from "./bestiary.ts";
import type { Dungeon, Foe, Stats } from "./dungeon.ts";
import { NO_MODS, type Mods } from "./modes.ts";
/** Abismo = ids 101 a 199; mapas do Atlas = 201+. */
export const isAbyssId = (id: number) => id > 100 && id < 200;
export const isMapId = (id: number) => id > 200;

export type ActKey = "atacar" | "defender" | "pocao" | "investida" | "rugido" | "garras" | "sombra" | "lendario" | "regenerar" | "toxina" | "contra" | "rajada" | "grito" | "cobrar";
/** Ações da exploração: encostar num bicho sem atacar (dano) ou derrubá-lo com a investida (ouro). */
export type FieldAct = "m" | "k" | "h" | "i" | "rr" | "bj";
/** Dado do turno (d20): rolado antes da escolha, como em Dicey Dungeons. Multiplica golpes, bloqueio e cura. */
export const dieMult = (v: number) => (v <= 1 ? 0 : v <= 7 ? 0.8 : v <= 14 ? 1 : v <= 19 ? 1.25 : 1.6);
export const dieLabel = (v: number) => (v <= 1 ? "Falha!" : v <= 7 ? "Fraco" : v <= 14 ? "Normal" : v <= 19 ? "Forte" : "CRÍTICO!");
/** Nesta entrada há um item caído em algum canto do mapa? (35% das masmorras, pela semente) */
export const groundItem = (seed: number) => ((seed >>> 0) * 2654435761 >>> 0) % 100 < 35;
export type ChoiceKey = "descansar" | "bau" | "treinar" | "santuario";
export const ACTS: { key: ActKey; name: string; stage: number; cd: number; desc: string; icon: string }[] = [
  { key: "atacar", name: "Atacar", stage: 0, cd: 0, desc: "Golpe básico.", icon: "⚔️" },
  { key: "defender", name: "Defender", stage: 0, cd: 0, desc: "Bloqueia 60% do próximo golpe e contra-ataca leve.", icon: "🛡️" },
  { key: "pocao", name: "Poção", stage: 0, cd: 0, desc: "Cura 35% da vida. Uma por masmorra.", icon: "🧪" },
  { key: "investida", name: "Investida", stage: 1, cd: 3, desc: "170% de dano.", icon: "💥" },
  { key: "rugido", name: "Rugido", stage: 2, cd: 4, desc: "Fraqueza: o inimigo causa 35% menos por 2 turnos.", icon: "📣" },
  { key: "garras", name: "Garras", stage: 3, cd: 3, desc: "80% de dano + sangramento por 3 turnos.", icon: "🩸" },
  { key: "sombra", name: "Passo das Sombras", stage: 4, cd: 4, desc: "Esquiva o próximo golpe e atordoa 1 turno.", icon: "🌑" },
  { key: "lendario", name: "Golpe Lendário", stage: 5, cd: 99, desc: "320% de dano. Uma vez por masmorra.", icon: "⭐" },
  // Só na loja de habilidades (estágio 9 = nunca libera sozinha).
  { key: "cobrar", name: "Cobrar aposta", stage: 0, cd: 0, desc: "Vinte-e-um: golpe com a força do que você puxou. 21 exato = golpe devastador.", icon: "🎰" },
  { key: "regenerar", name: "Regenerar", stage: 9, cd: 5, desc: "Cura 12% agora e 6% por turno durante 3 turnos.", icon: "🌿" },
  { key: "toxina", name: "Presas Tóxicas", stage: 9, cd: 3, desc: "60% de dano + toxina: 6% da vida do inimigo por turno, 4 turnos.", icon: "🟢" },
  { key: "contra", name: "Contra-ataque", stage: 9, cd: 4, desc: "Bloqueia 50% do próximo golpe e devolve 100% do dano bloqueado.", icon: "🔁" },
  { key: "rajada", name: "Rajada de Garras", stage: 9, cd: 4, desc: "Três golpes de 55% (cada um pode ser crítico).", icon: "🌀" },
  { key: "grito", name: "Grito de Guerra", stage: 9, cd: 5, desc: "+30% de dano por 3 turnos.", icon: "🔥" },
];
export const CHOICES: { key: ChoiceKey; name: string; desc: string; icon: string }[] = [
  { key: "descansar", name: "Fogueira", desc: "Recupera 25% da vida.", icon: "🔥" },
  { key: "bau", name: "Baú antigo", desc: "Ouro extra (às vezes é uma armadilha).", icon: "🧰" },
  { key: "treinar", name: "Afiar garras", desc: "+12% de dano até o fim da masmorra.", icon: "🗡️" },
  { key: "santuario", name: "Santuário", desc: "+15% de vida máxima e cura 10%.", icon: "💎" },
];

/** Encruzilhadas do mapa: cada entrada sorteia 2 ou 3 caminhos depois de cada sala (determinístico pela semente). */
export function offers(seed: number, room: number): ChoiceKey[] {
  const keys: ChoiceKey[] = ["descansar", "bau", "treinar", "santuario"];
  let h = (seed ^ Math.imul(room + 1, 0x9e3779b1)) >>> 0;
  const pick = () => { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = (h ^ (h >>> 13)) >>> 0; return h / 4294967296; };
  const sorted = keys.map((k) => ({ k, r: pick() })).sort((a, b) => a.r - b.r).map((x) => x.k);
  return sorted.slice(0, pick() < 0.5 ? 2 : 3);
}

export type IntentKind = "ataque" | "pesado" | "rapido" | "defesa" | "veneno" | "carga";
export type Intent = { kind: IntentKind; dmg: number; hits: number; label: string };
const PATTERN: Record<string, IntentKind[]> = {
  golem: ["ataque", "defesa", "pesado"], lobo: ["rapido", "ataque", "rapido"], javali: ["ataque", "carga", "pesado"],
  serpe: ["veneno", "ataque", "rapido"], crocodilo: ["ataque", "defesa", "pesado"], grifo: ["rapido", "rapido", "pesado"],
  titan: ["defesa", "carga", "pesado"], juggernaut: ["carga", "pesado", "ataque"], sentinela: ["defesa", "ataque", "veneno"], guardiao: ["veneno", "carga", "pesado", "rapido"],
  urso: ["defesa", "pesado", "ataque", "carga"], sapo: ["veneno", "rapido", "veneno", "pesado"], escorpiao: ["rapido", "veneno", "carga", "pesado"], draco: ["carga", "pesado", "rapido", "veneno", "pesado"],
};
const MULT: Record<IntentKind, [number, number]> = { ataque: [1, 1], pesado: [1.9, 1], rapido: [0.6, 2], defesa: [0, 0], veneno: [0.55, 1], carga: [0, 0] };
const LABEL: Record<IntentKind, string> = { ataque: "Ataque", pesado: "Golpe pesado", rapido: "Golpes rápidos", defesa: "Defende", veneno: "Veneno", carga: "Carregando…" };

type Side = { hp: number; block: number; bleed: number; weak: number; stun: number };
export type State = {
  room: number; phase: "luta" | "escolha" | "fim"; win: boolean; turn: number;
  pet: Side & { max: number }; foe: Side & { max: number; atk: number; def: number; name: string; beast: BeastId; boss: boolean; enraged?: boolean };
  cds: Partial<Record<ActKey, number>>; potion: boolean; legend: boolean; dodge: boolean; buff: number; charged: boolean;
  intent: Intent; gold: number; cleared: number; seedState: number; seed0: number; path: ChoiceKey[];
  /** Eventos já resolvidos (índice no mapa) e o bônus de crítico ganho neles. */
  used: number[]; critBuff: number; found: number; ally: boolean; skills: string[];
  die: number; rerolls: number; mods: Mods; bag: Record<string, number>; pot: number; bjTarget: number;
  /** Run (estilo roguelike): XP, nível, bônus escolhidos, baús abertos e santuários de ganância. */
  run: { xp: number; lv: number; picks: number; boons: string[]; chests: number; greed: number; clutchUsed: boolean }; tally: { d20: number; potion: number; bust: number; jackpot: number; hits: number; bosses: number; clutch: number }; regen: number; toxin: number; counter: boolean; rally: number; field: { m: number; k: number; h: number; i: number };
};
export type Ev =
  | { k: "dmg"; to: "pet" | "foe"; v: number; crit?: boolean; blocked?: number } | { k: "heal"; v: number } | { k: "block"; to: "pet" | "foe"; v: number }
  | { k: "status"; to: "pet" | "foe"; s: "sangramento" | "fraqueza" | "atordoado" | "esquiva" | "fúria" } | { k: "miss"; to: "pet" | "foe" }
  | { k: "say"; t: string } | { k: "room"; i: number } | { k: "defeat"; who: "pet" | "foe" } | { k: "gold"; v: number } | { k: "fx"; a: ActKey } | { k: "roll"; v: number } | { k: "phase2" } | { k: "line"; t: string } | { k: "bj"; v: number; pot: number; bust?: boolean } | { k: "bjd"; dealer: number; bust: boolean; result: "ganhou" | "perdeu" | "empate" } | { k: "xp"; v: number } | { k: "lvup"; lv: number } | { k: "boon"; key: string } | { k: "ally"; v: number; name: string };

function next(seed: number) { const a = (seed + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return { v: ((t ^ (t >>> 14)) >>> 0) / 4294967296, s: a }; }

function intentFor(f: Foe, turn: number, atk: number, charged: boolean, enraged = false): Intent {
  const pat: IntentKind[] = enraged ? ["pesado", "rapido", "ataque", "carga"] : PATTERN[f.beast] ?? ["ataque", "ataque", "pesado"];
  let kind = pat[turn % pat.length];
  if (charged) kind = "pesado";
  const [m, hits] = MULT[kind], boost = charged ? 1.35 : 1;
  return { kind, hits, dmg: Math.round(atk * m * boost), label: charged ? "Golpe devastador" : LABEL[kind] };
}
function enterRoom(s: State, d: Dungeon, i: number): State {
  const f = d.rooms[i];
  const mm = s.mods ?? NO_MODS, greed = 1 + 0.05 * (s.run?.greed ?? 0), fhp = Math.round(f.hp * mm.foe * greed);
  const foe = { hp: fhp, max: fhp, atk: Math.round(f.atk * mm.foeAtk * greed), def: f.def, name: f.name, beast: f.beast, boss: !!f.boss, block: 0, bleed: 0, weak: 0, stun: 0 };
  const r = next(s.seedState), r2 = next(r.s);
  // Alvo do vinte-e-um do chefe: muda a cada luta (17 a 24).
  const bjTarget = f.boss ? 17 + Math.floor(r2.v * 8) : 21;
  return { ...s, pot: 0, bjTarget, seedState: r2.s, die: 1 + Math.floor(r.v * 20), room: i, phase: "luta", turn: 0, foe, charged: false, intent: intentFor(f, 0, foe.atk, false), pet: { ...s.pet, block: 0, weak: 0 } };
}

/** Estado inicial da masmorra. */
export function startState(stats: Stats, hp: number, d: Dungeon, seed: number, ally = false, skills: string[] = [], mods: Mods = NO_MODS): State {
  const base: State = { room: 0, phase: "luta", win: false, turn: 0, pet: { hp: Math.max(1, Math.min(stats.maxHp, hp)), max: stats.maxHp, block: 0, bleed: 0, weak: 0, stun: 0 },
    foe: null as never, cds: {}, potion: true, legend: true, dodge: false, buff: 0, charged: false, intent: null as never, gold: 0, cleared: 0, seedState: seed >>> 0, seed0: seed >>> 0, path: [], used: [], critBuff: 0, found: 0, ally, skills, regen: 0, toxin: 0, counter: false, rally: 0, field: { m: 0, k: 0, h: 0, i: 0 }, die: 10, rerolls: 3 + ((mods.meta ?? []).includes("ficha+") ? 1 : 0), mods, bag: { ...(mods.bag ?? {}) }, pot: 0, bjTarget: 21, run: { xp: 0, lv: 1, picks: (mods.meta ?? []).includes("nivel2") ? 1 : 0, boons: [], chests: 0, greed: 0, clutchUsed: false }, tally: { d20: 0, potion: 0, bust: 0, jackpot: 0, hits: 0, bosses: 0, clutch: 0 } };
  return enterRoom(base, d, 0);
}
export const available = (s: State, stage: number) => ACTS.filter((a) => a.stage <= stage || (s.skills ?? []).includes(a.key)).map((a) => ({ ...a, ready: (a.key !== "cobrar" || (s.pot ?? 0) > 0) && (a.key !== "pocao" || s.potion) && (a.key !== "lendario" || s.legend) && !(s.cds[a.key] ?? 0), left: s.cds[a.key] ?? 0 }));

/** Um passo: uma ação de luta ou uma escolha entre salas. Devolve o novo estado e os eventos para animar. */
export function step(s0: State, act: ActKey | ChoiceKey | EventAct | FieldAct | `use:${string}` | `lv:${string}` | "chest" | "greed", stats: Stats, stage: number, d: Dungeon): { s: State; ev: Ev[] } {
  const ev: Ev[] = []; let s: State = structuredClone(s0);
  if (act === "rr") {
    if (s.phase !== "luta" || s.rerolls <= 0) return { s: s0, ev };
    const r = next(s.seedState); s.seedState = r.s; s.die = 1 + Math.floor(r.v * 20); s.rerolls--; ev.push({ k: "roll", v: s.die });
    if (s.die === 20) s.tally.d20++;
    return { s, ev };
  }
  // Mochila: usar um item não gasta o turno.
  if (typeof act === "string" && act.startsWith("use:")) {
    const k = act.slice(4); if (s.phase !== "luta" || !((s.bag ?? {})[k] > 0)) return { s: s0, ev };
    s.bag[k]--;
    const heal = (p: number) => { const v = Math.round(s.pet.max * p * (s.mods?.heal ?? 1)); s.pet.hp = Math.min(s.pet.max, s.pet.hp + v); ev.push({ k: "heal", v }); };
    if (k === "pocao_g") heal(0.5);
    else if (k === "bomba") { const v = Math.max(1, Math.round(stats.atk * 1.2)); s.foe.hp = Math.max(0, s.foe.hp - v); ev.push({ k: "dmg", to: "foe", v, crit: true }, { k: "say", t: "BOOM! A bomba explode no inimigo." }); }
    else if (k === "elixir") { s.rally = 3; ev.push({ k: "say", t: "O elixir ferve no sangue: +30% de dano." }); }
    else if (k === "ficha") { s.rerolls += 2; ev.push({ k: "say", t: "+2 fichas para o dado." }); }
    else if (k === "antidoto") { s.pet.bleed = 0; heal(0.1); ev.push({ k: "say", t: "O antídoto limpa o veneno." }); }
    else { s.bag[k]++; return { s: s0, ev: [] }; }
    if (s.foe.hp <= 0) { s.toxin = 0; s.cleared++; ev.push({ k: "defeat", who: "foe" }); if (s.room >= d.rooms.length - 1) { s.phase = "fim"; s.win = true; } else s.phase = "escolha"; }
    return { s, ev };
  }
  // Vinte-e-um: puxe dados de 6 lados; passou de 21, estoura (perde a aposta e leva dano). Cobrar vira golpe.
  if (act === "bj") {
    if (s.phase !== "luta") return { s: s0, ev };
    const rule = bjRule(s, d), sides = rule.fire ? 8 : 6, target = rule.target;
    const r = next(s.seedState); s.seedState = r.s; const v = 1 + Math.floor(r.v * sides); s.pot += v;
    if (s.pot > target) { const dmg = Math.max(1, Math.round(s.pet.max * (rule.fire ? 0.14 : 0.08))); s.pet.hp = Math.max(1, s.pet.hp - dmg); ev.push({ k: "bj", v, pot: s.pot, bust: true }, { k: "dmg", to: "pet", v: dmg }, { k: "say", t: `Estourou com ${s.pot}! A aposta voltou contra você.` }); s.pot = 0; s.tally.bust++; }
    else ev.push({ k: "bj", v, pot: s.pot });
    return { s, ev };
  }
  if (act === "m" || act === "k" || act === "h" || act === "i") return field(s, act, d);
  // Run: escolher bônus do nível, abrir baú (com o ouro da run) e santuário de ganância.
  if (typeof act === "string" && act.startsWith("lv:")) {
    const key = act.slice(3); if (s.run.picks <= 0 || !boonOffers(s).includes(key)) return { s: s0, ev };
    s.run.picks--; s.run.boons.push(key); applyBoonNow(s, key); ev.push({ k: "boon", key }); return { s, ev };
  }
  if (act === "chest") {
    const cost = chestCost(s, d); if (s.phase !== "escolha" || s.gold < cost) return { s: s0, ev };
    s.gold -= cost; s.run.chests++; s.run.picks++; ev.push({ k: "say", t: `O baú se abre: escolha um bônus. (Próximo baú: ${chestCost(s, d)} de ouro)` }); return { s, ev };
  }
  if (act === "greed") {
    if (s.phase !== "escolha" || s.run.greed >= 10) return { s: s0, ev };
    const v = Math.max(5, Math.round(d.gold * 0.12 * ((s.mods?.meta ?? []).includes("ganancia+") ? 1.5 : 1))); s.run.greed++; s.gold += v;
    ev.push({ k: "gold", v }, { k: "say", t: `O santuário aceita a sua ganância: +${v} de ouro, e os próximos inimigos ficam 5% mais fortes (total +${s.run.greed * 5}%).` }); return { s, ev };
  }
  if (typeof act === "string" && act.startsWith("ev:")) return resolveEvent(s0, act as EventAct, d);
  const rnd = () => { const n = next(s.seedState); s.seedState = n.s; return n.v; };
  if (s.phase === "fim") return { s, ev };

  if (s.phase === "escolha") {
    if (!offers(s.seed0, s.room).includes(act as ChoiceKey)) return { s: s0, ev };
    s.path.push(act as ChoiceKey);
    if (act === "santuario") { const up = Math.round(s.pet.max * 0.15); s.pet.max += up; const h = Math.round(s.pet.max * 0.1); s.pet.hp = Math.min(s.pet.max, s.pet.hp + up + h); ev.push({ k: "heal", v: up + h }, { k: "say", t: "O santuário fortalece o corpo." }); }
    else if (act === "descansar") { const h = Math.round(s.pet.max * 0.25); s.pet.hp = Math.min(s.pet.max, s.pet.hp + h); ev.push({ k: "heal", v: h }, { k: "say", t: "O fogo aquece e as feridas fecham." }); }
    else if (act === "bau") { if (rnd() < 0.2) { const t = Math.round(s.pet.max * 0.12); s.pet.hp = Math.max(1, s.pet.hp - t); ev.push({ k: "dmg", to: "pet", v: t }, { k: "say", t: "Armadilha! Era um mímico." }); } else { const g = Math.round(d.gold * (0.25 + rnd() * 0.25)); s.gold += g; ev.push({ k: "gold", v: g }, { k: "say", t: `O baú tinha ${g} de ouro.` }); } }
    else if (act === "treinar") { s.buff += 0.12; ev.push({ k: "say", t: "Garras afiadas: mais dano até o fim." }); }
    else return { s: s0, ev };
    s = enterRoom(s, d, s.room + 1); ev.push({ k: "room", i: s.room }, { k: "say", t: `${s.foe.boss ? "Chefe: " : ""}${s.foe.name} surge da escuridão.` });
    return { s, ev };
  }

  const can = available(s, stage).find((a) => a.key === act);
  if (!can || !can.ready) return { s: s0, ev };
  const f = d.rooms[s.room];
  stats = boosted(stats, s);
  const rage = (stage >= 3 && s.pet.hp < s.pet.max * 0.4 ? 1.5 : 1) * (s.rally > 0 ? 1.3 : 1);
  ev.push({ k: "fx", a: act as ActKey });
  const dm = dieMult(s.die);
  if (s.die <= 1) ev.push({ k: "say", t: "Falha! O golpe passa longe." });
  const hit = (mult: number) => {
    if (dm === 0) return;
    const crit = s.die >= 20 || rnd() < Math.min(0.75, stats.crit + s.critBuff), raw = stats.atk * mult * dm * (1 + s.buff) * rage * (0.9 + rnd() * 0.2) * (crit ? 1.75 : 1) - s.foe.def * 0.5;
    let dmg = Math.max(1, Math.round(raw)), blocked = 0;
    if (s.foe.block) { blocked = Math.min(s.foe.block, dmg); dmg -= blocked; s.foe.block -= blocked; }
    s.foe.hp = Math.max(0, s.foe.hp - dmg); s.tally.hits++; ev.push({ k: "dmg", to: "foe", v: dmg, crit, blocked: blocked || undefined });
    if (stats.vamp && dmg > 0 && s.pet.hp > 0) { const h = Math.max(1, Math.round(dmg * stats.vamp / 100)); s.pet.hp = Math.min(s.pet.max, s.pet.hp + h); ev.push({ k: "heal", v: h }); }
  };

  // ── Turno do mascote ──
  if (act === "atacar") hit(1);
  else if (act === "defender") { s.pet.block = Math.round((stats.atk * 0.5 + s.intent.dmg * 0.6) * Math.max(0.5, dm)); ev.push({ k: "block", to: "pet", v: s.pet.block }); hit(0.35); }
  else if (act === "pocao") { s.tally.potion++; const h = Math.round(s.pet.max * 0.35 * (s.mods?.heal ?? 1)); s.pet.hp = Math.min(s.pet.max, s.pet.hp + h); s.potion = false; ev.push({ k: "heal", v: h }); }
  else if (act === "investida") hit(1.7);
  else if (act === "rugido") { s.foe.weak = 2; ev.push({ k: "status", to: "foe", s: "fraqueza" }); hit(0.5); }
  else if (act === "garras") { hit(0.8); s.foe.bleed = 3; ev.push({ k: "status", to: "foe", s: "sangramento" }); }
  else if (act === "sombra") { s.dodge = true; s.foe.stun = 1; ev.push({ k: "status", to: "pet", s: "esquiva" }, { k: "status", to: "foe", s: "atordoado" }); }
  else if (act === "lendario") { hit(3.2); s.legend = false; }
  else if (act === "cobrar") {
    const rule = bjRule(s, d), pot = s.pot, target = rule.target; s.pot = 0;
    let mult = pot === target ? (rule.fire ? 3.2 : 2.8) : pot / (rule.fire ? 11 : 12);
    if (pot === target) { s.tally.jackpot++; ev.push({ k: "say", t: target === 21 ? "VINTE-E-UM! Golpe devastador." : `ALVO EXATO (${target})! Golpe devastador.` }); }
    if (rule.dealer) {
      // Mesa do Chefe: ele puxa dados até chegar perto do alvo; comparam-se as mãos.
      let dealer = 0; while (dealer < target - 4) { const q = next(s.seedState); s.seedState = q.s; dealer += 1 + Math.floor(q.v * 6); }
      const bust = dealer > target, res = bust || pot > dealer ? "ganhou" : pot < dealer ? "perdeu" : "empate";
      mult *= res === "ganhou" ? (bust ? 1.6 : 1.4) : res === "perdeu" ? 0.5 : 1;
      ev.push({ k: "bjd", dealer, bust, result: res });
    }
    hit(mult);
  }
  else if (act === "regenerar") { const h = Math.round(s.pet.max * 0.12 * (s.mods?.heal ?? 1)); s.pet.hp = Math.min(s.pet.max, s.pet.hp + h); s.regen = 3; ev.push({ k: "heal", v: h }); }
  else if (act === "toxina") { hit(0.6); s.toxin = 4; ev.push({ k: "say", t: `${s.foe.name} foi envenenado.` }); }
  else if (act === "contra") { s.pet.block = Math.round(s.intent.dmg * s.intent.hits * 0.5); s.counter = true; ev.push({ k: "block", to: "pet", v: s.pet.block }); }
  else if (act === "rajada") { hit(0.55); if (s.foe.hp > 0) hit(0.55); if (s.foe.hp > 0) hit(0.55); }
  else if (act === "grito") { s.rally = 3; ev.push({ k: "say", t: "Um grito que treme as paredes: +30% de dano." }); }
  if (rage > 1) ev.push({ k: "status", to: "pet", s: "fúria" });
  const a = ACTS.find((x) => x.key === act)!; if (a.cd && a.cd < 99) s.cds[act as ActKey] = a.cd + 1;

  // Toxina no inimigo
  if (s.foe.hp > 0 && s.toxin > 0) { const t = Math.max(1, Math.round(s.foe.max * 0.06)); s.foe.hp = Math.max(0, s.foe.hp - t); s.toxin--; ev.push({ k: "dmg", to: "foe", v: t }); }
  // Sangramento no inimigo
  if (s.foe.hp > 0 && s.foe.bleed > 0) { const b = Math.max(1, Math.round(s.foe.max * 0.05)); s.foe.hp = Math.max(0, s.foe.hp - b); s.foe.bleed--; ev.push({ k: "dmg", to: "foe", v: b }); }

  // ── Turno do inimigo (faz exatamente o que a intenção mostrou) ──
  if (s.foe.hp > 0) {
    const it = s.intent;
    if (s.foe.stun > 0) { s.foe.stun--; ev.push({ k: "say", t: `${s.foe.name} está atordoado.` }); s.charged = it.kind === "carga" ? s.charged : s.charged; }
    else if (it.kind === "defesa") { s.foe.block = Math.round(s.foe.atk * 1.4); ev.push({ k: "block", to: "foe", v: s.foe.block }); }
    else if (it.kind === "carga") { s.charged = true; ev.push({ k: "say", t: `${s.foe.name} está carregando um golpe devastador!` }); }
    else {
      for (let h = 0; h < it.hits; h++) {
        if (s.dodge) { s.dodge = false; ev.push({ k: "miss", to: "pet" }); continue; }
        if ((stats.dodge || s.mods?.dodge) && rnd() < ((stats.dodge ?? 0) + (s.mods?.dodge ?? 0)) / 100) { ev.push({ k: "miss", to: "pet" }); continue; }
        let dmg = Math.max(1, Math.round(it.dmg * (s.foe.weak > 0 ? 0.65 : 1) * (0.9 + rnd() * 0.2) - stats.def * 0.6)), blocked = 0;
        if (s.pet.block) { blocked = Math.min(s.pet.block, dmg); dmg -= blocked; s.pet.block -= blocked; }
        if (s.counter && blocked > 0 && s.foe.hp > 0) { s.foe.hp = Math.max(0, s.foe.hp - blocked); ev.push({ k: "dmg", to: "foe", v: blocked }); }
        s.pet.hp = Math.max(0, s.pet.hp - dmg); ev.push({ k: "dmg", to: "pet", v: dmg, blocked: blocked || undefined });
        if (stats.thorns && dmg > 0 && s.foe.hp > 0) { const t = Math.max(1, Math.round(dmg * stats.thorns / 100)); s.foe.hp = Math.max(0, s.foe.hp - t); ev.push({ k: "dmg", to: "foe", v: t }); }
        if (s.pet.hp <= 0) break;
      }
      if (it.kind === "veneno" && s.pet.hp > 0) { s.pet.bleed = 3; ev.push({ k: "status", to: "pet", s: "sangramento" }); }
      if (it.kind === "pesado") s.charged = false;
    }
    s.foe.weak = Math.max(0, s.foe.weak - 1);
    if (s.pet.hp > 0 && s.pet.bleed > 0) { const b = Math.max(1, Math.round(s.pet.max * 0.04)); s.pet.hp = Math.max(0, s.pet.hp - b); s.pet.bleed--; ev.push({ k: "dmg", to: "pet", v: b }); }
  }
  // Fera domada ajuda a cada 3 turnos.
  if (s.mods?.helper && s.foe.hp > 0 && s.turn % 3 === 2) { const v = Math.max(1, Math.round(stats.atk * 0.45)); s.foe.hp = Math.max(0, s.foe.hp - v); ev.push({ k: "ally", v, name: s.mods.helper }, { k: "dmg", to: "foe", v }); }
  if (stats.regen && s.pet.hp > 0) { const h = Math.round(stats.regen); s.pet.hp = Math.min(s.pet.max, s.pet.hp + h); if (h) ev.push({ k: "heal", v: h }); }
  s.pet.block = 0; s.counter = false; s.rally = Math.max(0, s.rally - 1);
  if (s.regen > 0 && s.pet.hp > 0) { const h = Math.round(s.pet.max * 0.06 * (s.mods?.heal ?? 1)); s.pet.hp = Math.min(s.pet.max, s.pet.hp + h); s.regen--; ev.push({ k: "heal", v: h }); }
  for (const k of Object.keys(s.cds) as ActKey[]) s.cds[k] = Math.max(0, (s.cds[k] ?? 0) - 1);
  s.turn++;

  if (s.pet.hp <= 0 && (s.mods?.meta ?? []).includes("ultimo") && !s.run.clutchUsed) { s.run.clutchUsed = true; s.pet.hp = 1; ev.push({ k: "say", t: "Último Suspiro! O mascote se recusa a cair (1 de vida)." }); }
  if (s.pet.hp <= 0) { s.phase = "fim"; s.win = false; ev.push({ k: "defeat", who: "pet" }); return { s, ev }; }
  if (s.foe.hp <= 0) {
    s.toxin = 0;
    if (s.foe.boss) { ev.push({ k: "line", t: BOSS_LINES[s.foe.beast]?.[2] ?? "Impossível…" }); s.tally.bosses++; if (s.pet.hp < s.pet.max * 0.1) s.tally.clutch++; }
    // XP e ouro por inimigo; subir de nível dá escolhas de bônus.
    gainXp(s, d, s.foe.boss, ev);
    s.cleared++; ev.push({ k: "defeat", who: "foe" });
    if (s.foe.boss && isAbyssId(d.id)) ev.push({ k: "say", t: `Profundidade ${d.id - 100 + Math.floor(s.room / 3)} vencida! O Abismo esquenta… desça mais.` });
    if (s.room >= d.rooms.length - 1) { s.phase = "fim"; s.win = true; } else s.phase = "escolha";
    return { s, ev };
  }
  // Segunda fase do chefe: abaixo de metade da vida ele se enfurece uma vez (mais ataque, só golpes fortes).
  if (s.foe.boss && !s.foe.enraged && s.foe.hp <= s.foe.max * 0.5) {
    s.foe.enraged = true; s.foe.atk = Math.round(s.foe.atk * 1.3); s.foe.block = 0;
    ev.push({ k: "phase2" }, { k: "line", t: BOSS_LINES[s.foe.beast]?.[1] ?? "Agora é sério." }, { k: "say", t: `${s.foe.name} entra em fúria! Mais forte e mais agressivo.` });
  }
  if (s.turn > 60) { s.phase = "fim"; s.win = false; ev.push({ k: "say", t: "O mascote recua, exausto." }); return { s, ev }; }
  s.intent = intentFor(f, s.turn, s.foe.atk, s.charged, !!s.foe.enraged);
  { const r = next(s.seedState); s.seedState = r.s; s.die = 1 + Math.floor(r.v * 20); if (s.die === 20) s.tally.d20++; ev.push({ k: "roll", v: s.die }); }
  return { s, ev };
}

/** Refaz a masmorra inteira com as ações enviadas (o servidor usa isto para validar). */
export function replay(stats: Stats, stage: number, hp: number, d: Dungeon, seed: number, acts: (ActKey | ChoiceKey | EventAct | FieldAct | `use:${string}` | `lv:${string}` | "chest" | "greed")[], ally = false, skills: string[] = [], mods: Mods = NO_MODS) {
  let s = startState(stats, hp, d, seed, ally, skills, mods);
  for (const a of acts.slice(0, 20000)) { if (s.phase === "fim") break; s = step(s, a, stats, stage, d).s; }
  return s;
}

/** Recompensa: vitória paga tudo; derrota paga parte do que foi limpo. Ouro dos baús entra junto. */
export function rewards(s: State, d: Dungeon) {
  const m = s.mods ?? NO_MODS;
  // Abismo: cada profundidade vencida paga inteira (cair não corta o que você já conquistou).
  if (isAbyssId(d.id)) { const done = Math.floor(s.cleared / 3), start = d.id - 100; let g = 0, e = 0; for (let k = 0; k < done; k++) { g += 60 + (start + k) * 28; e += 30 + (start + k) * 14; } return { gold: Math.round((g + s.gold) * m.gold), essence: Math.round(e * m.essence), hp: s.pet.hp }; }
  const share = s.win ? 1 : (s.cleared / d.rooms.length) / 2;
  return { gold: Math.round((d.gold * share + s.gold) * m.gold), essence: Math.round(d.essence * share * m.essence), hp: s.pet.hp };
}

// ── Eventos e descobertas da masmorra (como as salas "?" de Slay the Spire): 2–3 escolhas pequenas, risco × recompensa ──
export type EventAct = `ev:${number}:${string}`;
export type EventKind = "fonte" | "bau" | "piso" | "viajante" | "altar" | "inscricao" | "cogumelos" | "retorno";
type Opt = { key: string; label: string; hint: string };
export const EVENTS: Record<EventKind, { icon: string; title: string; text: string; opts: Opt[] }> = {
  fonte: { icon: "⛲", title: "Fonte de água límpida", text: "Entre as pedras, um fio de água cristalina corre para uma bacia antiga. O ar aqui é mais leve.", opts: [{ key: "beber", label: "Beber", hint: "Cura 20% da vida" }, { key: "seguir", label: "Seguir em frente", hint: "Nada acontece" }] },
  bau: { icon: "🧰", title: "Baú coberto de musgo", text: "Um baú esquecido, a tampa presa por raízes. Algo tilinta lá dentro… ou é só o vento?", opts: [{ key: "abrir", label: "Forçar a tampa", hint: "Ouro (75%) ou uma armadilha" }, { key: "seguir", label: "Deixar quieto", hint: "Sem risco" }] },
  piso: { icon: "🕳️", title: "Piso rachado", text: "As lajotas aqui cedem sob o peso. Pelas frestas, um brilho metálico no escuro.", opts: [{ key: "cavar", label: "Enfiar a pata na fresta", hint: "30% ouro · 70% corte (−8% vida)" }, { key: "seguir", label: "Contornar", hint: "Sem risco" }] },
  viajante: { icon: "🧭", title: "Explorador ferido", text: "Encostado na parede, um explorador respira com dificuldade. \"Me ajude… e eu te mostro onde eles são fracos.\"", opts: [{ key: "ajudar", label: "Ajudar", hint: "−10% vida · +8% de crítico nesta masmorra" }, { key: "seguir", label: "Seguir", hint: "Nada acontece" }] },
  altar: { icon: "🗿", title: "Altar de pedra", text: "Um altar rachado com marcas de garras. Quem ofereceu força aqui saiu mais forte.", opts: [{ key: "oferecer", label: "Oferecer força", hint: "−15% vida · +15% de dano" }, { key: "seguir", label: "Recusar", hint: "Nada acontece" }] },
  inscricao: { icon: "📜", title: "Inscrição na parede", text: "", opts: [{ key: "ler", label: "Ler com atenção", hint: "Uma descoberta para o diário" }] },
  retorno: { icon: "🏕️", title: "O explorador voltou", text: "Um acampamento pequeno, uma fogueira baixa. É o explorador que você ajudou lá em cima. \"Eu disse que não ia esquecer.\" Ele estende uma bolsa e um mapa rabiscado.", opts: [{ key: "aceitar", label: "Aceitar a ajuda", hint: "Cura 25% · ouro · +5% de crítico" }] },
  cogumelos: { icon: "🍄", title: "Cogumelos brilhantes", text: "Um tapete de cogumelos que pulsa em azul. O cheiro é doce demais.", opts: [{ key: "comer", label: "Comer", hint: "50%: cura 25% · 50%: −10% vida" }, { key: "seguir", label: "Ignorar", hint: "Sem risco" }] },
};
/** Inscrições: um pouco da história de cada andar. */
export const LORE: Record<number, string[]> = {
  1: ["\"O golem não guarda tesouro. Guarda a porta.\"", "Riscos na pedra contam dias: alguém ficou aqui muito tempo."],
  2: ["\"A matilha caça junto. Quem caça sozinho vira caça.\"", "Marcas de dentes na madeira, sempre na mesma altura."],
  3: ["\"O javali não recua. Por isso cai.\"", "Lama seca com pegadas de algo grande demais."],
  4: ["\"A serpe espera. A paciência dela é a arma.\"", "Escamas trocadas formam um caminho no chão."],
  5: ["\"O rio leva tudo, menos o que é pesado de verdade.\"", "Um anel enferrujado preso numa raiz."],
  6: ["\"O grifo vê de cima. Para vencê-lo, pense de cima.\"", "Penas douradas grudadas em resina."],
  7: ["\"Na forja, só o que aguenta o calor vira lâmina.\"", "Um martelo partido ao meio, abandonado com respeito."],
  8: ["\"Quem chegou ao portão já não é quem entrou.\"", "Nomes gravados na pedra. O último ainda está fresco."],
  9: ["\"No frio, quem para congela. Quem anda, aquece.\"", "Pegadas enormes na neve, todas indo para o mesmo lado."],
  10: ["\"Na névoa, confie no passo, não no olho.\"", "Uma corda amarrada entre árvores: alguém marcou o caminho."],
  11: ["\"A areia apaga as pegadas. O caráter não.\"", "Um cantil vazio e um mapa com um círculo no centro do deserto."],
  12: ["\"O que o fogo não queima, ele fortalece.\"", "Uma armadura derretida, ainda morna, com o peito intacto."],
};
/** Eventos deste andar nesta entrada: 4 a 6, sorteados pela semente (o mapa decide onde ficam). */
export function eventsFor(seed: number, floor: number, ally = false): EventKind[] {
  const kinds: EventKind[] = ["fonte", "bau", "piso", "viajante", "altar", "inscricao", "cogumelos"];
  let h = (seed ^ Math.imul(floor + 7, 0x85ebca6b)) >>> 0;
  const r = () => { h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0; h = (h ^ (h >>> 16)) >>> 0; return h / 4294967296; };
  const n = 4 + Math.floor(r() * 3), out: EventKind[] = ["inscricao"];
  while (out.length < n) out.push(kinds[Math.floor(r() * kinds.length)]);
  // Quem você ajudou num andar acima reaparece mais fundo.
  if (ally) out[1] = "retorno";
  return out;
}

function resolveEvent(s0: State, act: EventAct, d: Dungeon): { s: State; ev: Ev[] } {
  const [, iStr, opt] = act.split(":"), i = Number(iStr), list = eventsFor(s0.seed0, d.id, s0.ally), kind = list[i];
  if (!kind || s0.used.includes(i) || s0.phase === "fim" || !EVENTS[kind].opts.some((o) => o.key === opt)) return { s: s0, ev: [] };
  const s: State = structuredClone(s0), ev: Ev[] = [];
  const rnd = () => { const n = next(s.seedState); s.seedState = n.s; return n.v; };
  const hurt = (p: number) => { const v = Math.max(1, Math.round(s.pet.max * p)); s.pet.hp = Math.max(1, s.pet.hp - v); ev.push({ k: "dmg", to: "pet", v }); };
  const heal = (p: number) => { const v = Math.round(s.pet.max * p); s.pet.hp = Math.min(s.pet.max, s.pet.hp + v); ev.push({ k: "heal", v }); };
  const gold = (p: number) => { const v = Math.max(5, Math.round(d.gold * p)); s.gold += v; ev.push({ k: "gold", v }); };
  s.used.push(i);
  if (opt === "seguir") { ev.push({ k: "say", t: "Você segue adiante." }); return { s, ev }; }
  s.found++;
  if (kind === "fonte") { heal(0.2); ev.push({ k: "say", t: "A água fria fecha as feridas." }); }
  else if (kind === "bau") { if (rnd() < 0.75) { gold(0.25 + rnd() * 0.2); ev.push({ k: "say", t: "Moedas antigas rolam para fora." }); } else { hurt(0.12); ev.push({ k: "say", t: "Uma lâmina salta da tampa!" }); } }
  else if (kind === "piso") { if (rnd() < 0.3) { gold(0.3); ev.push({ k: "say", t: "Lá no fundo, um saquinho de ouro." }); } else { hurt(0.08); ev.push({ k: "say", t: "A pedra corta. Nada além de poeira." }); } }
  else if (kind === "viajante") { hurt(0.1); s.critBuff += 0.08; ev.push({ k: "say", t: "\"Mire nas juntas.\" Seus golpes ficam mais precisos." }); }
  else if (kind === "altar") { hurt(0.15); s.buff += 0.15; ev.push({ k: "say", t: "O altar aceita. Uma força nova corre pelas garras." }); }
  else if (kind === "cogumelos") { if (rnd() < 0.5) { heal(0.25); ev.push({ k: "say", t: "Doce e quente. O corpo agradece." }); } else { hurt(0.1); ev.push({ k: "say", t: "Amargo! O estômago revira." }); } }
  else if (kind === "retorno") { heal(0.25); gold(0.35); s.critBuff += 0.05; ev.push({ k: "say", t: "\"Os fracos deles ficam do lado esquerdo.\" Ele some de novo no escuro." }); }
  else if (kind === "inscricao") { const l = LORE[d.id] ?? []; ev.push({ k: "say", t: l[(s.seed0 + i) % Math.max(1, l.length)] ?? "Palavras gastas pelo tempo." }); }
  return { s, ev };
}

/** Descrição de cada sala ao entrar, por andar: o lugar ganha voz. */
export const ROOM_TEXT: Record<number, string[]> = {
  1: ["Pedras soltas estalam sob as patas. O ar cheira a poeira antiga.", "Uma câmara baixa, paredes riscadas por algo pesado.", "Cascalho espalhado como se alguém tivesse arrastado uma montanha por aqui."],
  2: ["Raízes atravessam o teto. Ao longe, um uivo curto.", "Folhas secas cobrem o chão. Pegadas em círculo, sempre em grupo.", "Um tronco caído serve de ponte. Os olhos no escuro somem quando você olha."],
  3: ["O chão vira lama. Cada passo faz um som molhado.", "Cheiro de terra revirada. Algo grande fuçou aqui há pouco.", "Pedras cobertas de musgo e marcas de presas."],
  4: ["Fendas no chão soltam um vapor morno.", "Escamas trocadas brilham entre as pedras.", "Silêncio total. Até a sua respiração parece alta demais."],
  5: ["A água chega aos tornozelos e corre para o fundo.", "Pedras lisas, uma correnteza que puxa devagar.", "Ossos de peixe empilhados como troféus."],
  6: ["Vento forte por uma abertura no alto. Penas rodopiam.", "Um ninho vazio, enorme, feito de galhos e metal retorcido.", "Do alto vem uma sombra que passa e volta."],
  7: ["O calor da forja faz o ar tremer.", "Correntes pendem do teto, ainda quentes ao toque.", "Bigornas gigantes, golpeadas por mãos que não eram humanas."],
  8: ["Colunas altas, gravadas com nomes de quem não voltou.", "Uma luz fria vem de lugar nenhum.", "O portão está perto. Dá para sentir no peito."],
  9: ["O vento corta. Cristais de gelo estalam a cada passo.", "Uma caverna azul, o teto pingando estalactites.", "Uivos ecoam no gelo, cada vez mais perto."],
  10: ["A névoa sobe até o peito. Algo coaxa no escuro.", "Raízes torcidas e água parada que borbulha.", "Luzes verdes piscam e somem entre os juncos."],
  11: ["O calor faz o ar ondular. A areia queima as patas.", "Ruínas meio enterradas, colunas cobertas de âmbar.", "Um clique seco: alguma coisa se mexe sob a areia."],
  12: ["Rios de lava iluminam as paredes de vermelho.", "O chão treme. Cinzas caem como neve escura.", "Um rugido sobe do fundo da cratera."],
};

/** O que esta entrada deixou para o diário: inscrições lidas, eventos vividos e o destino do explorador. */
export function discoveries(s: State, d: Dungeon, acts: string[]) {
  const list = eventsFor(s.seed0, d.id, s.ally), lore: string[] = [], kinds: string[] = [];
  let helped = false, returned = false;
  for (const a of acts) {
    const m = /^ev:(\d+):(\w+)$/.exec(a); if (!m) continue;
    const i = Number(m[1]), kind = list[i]; if (!kind || !s.used.includes(i) || m[2] === "seguir") continue;
    kinds.push(kind);
    if (kind === "inscricao") { const l = LORE[d.id] ?? []; if (l.length) lore.push(`${d.id}:${(s.seed0 + i) % l.length}`); }
    if (kind === "viajante") helped = true;
    if (kind === "retorno") returned = true;
  }
  return { lore, kinds, helped, returned };
}

/** Exploração: cada encostada sem atacar custa 6% da vida (pode matar); cada bicho derrubado rende um pouco de ouro. */
const FIELD_MAX = 300;
function field(s: State, act: FieldAct, d: Dungeon): { s: State; ev: Ev[] } {
  const ev: Ev[] = [];
  if (s.phase === "fim" || s.field.m + s.field.k + s.field.h >= FIELD_MAX) return { s, ev };
  if (act === "m") {
    s.field.m++; const v = Math.max(1, Math.round(s.pet.max * 0.06)); s.pet.hp = Math.max(0, s.pet.hp - v); ev.push({ k: "dmg", to: "pet", v });
    if (s.pet.hp <= 0) { s.phase = "fim"; s.win = false; ev.push({ k: "defeat", who: "pet" }); }
  } else if (act === "k") { if (s.field.k < 80) { s.field.k++; const v = Math.max(1, Math.round(d.gold * 0.03)); s.gold += v; ev.push({ k: "gold", v }); } }
  else if (act === "h") { if (s.field.h < 15) { s.field.h++; const v = Math.max(1, Math.round(s.pet.max * 0.05)); s.pet.hp = Math.min(s.pet.max, s.pet.hp + v); ev.push({ k: "heal", v }); } }
  else if (act === "i" && !s.field.i && groundItem(s.seed0)) { s.field.i = 1; ev.push({ k: "say", t: "Algo brilha entre as pedras: um item! Ele vai com você no fim da masmorra." }); }
  return { s, ev };
}

/** Falas dos chefes: [entrada, segunda fase, derrota]. */
export const BOSS_LINES: Partial<Record<BeastId, [string, string, string]>> = {
  golem: ["Pedra… não… se move.", "Rrraaagh! A montanha acorda!", "Volto… a ser… poeira."],
  lobo: ["A matilha inteira te viu entrar.", "Auuuu! Agora você é a caça!", "A matilha… vai lembrar."],
  javali: ["Ninguém passa pelo meu lamaçal.", "Presas pra frente! Sem recuar!", "Caí… de frente."],
  serpe: ["Ssss… paciência. Você vai cansar.", "Chega de esperar. SSSSS!", "Ssss… pele velha. Eu volto."],
  crocodilo: ["O rio leva os fracos.", "Afunda comigo!", "O rio… muda de dono."],
  grifo: ["Daqui de cima, você é pequeno.", "Asas abertas! Ninguém escapa do céu!", "Pena… por pena."],
  juggernaut: ["Correntes não me prendem.", "QUEBRA TUDO!", "Enfim… parado."],
  guardiao: ["Quem chega ao portão precisa merecê-lo.", "Mostre o que você virou.", "Passe. Você mereceu."],
  titan: ["A forja não perdoa.", "Ao rubro!", "Esfriou…"],
  sentinela: ["Vigilância eterna.", "Alerta máximo!", "Vigília… encerrada."],
  urso: ["Ninguém atravessa a minha geleira.", "A nevasca sou eu!", "O gelo… derrete."],
  sapo: ["Croac… você se perdeu na névoa.", "O pântano inteiro vai te engolir!", "Volto… para o lodo."],
  escorpiao: ["O sol já te cansou. Eu espero.", "Ferrão erguido! Agora!", "A areia… me cobre."],
  draco: ["Você chegou ao coração do fogo.", "ERUPÇÃO!", "As brasas… se apagam."],
};

/** Regra do vinte-e-um conforme o inimigo e o lugar. */
export type BjRule = { key: "classico" | "alvo" | "mesa" | "fogo"; name: string; desc: string; target: number; fire: boolean; dealer: boolean };
export function bjRule(s: State, d: Dungeon): BjRule {
  const abyssHeat = isAbyssId(d.id) ? Math.floor((d.id - 100 + Math.floor(s.room / 3) - 1) / 3) : 0;
  const fire = (d.id >= 7 && d.id <= 12 && d.id !== 9 && d.id !== 10) || abyssHeat >= 1;
  const target = s.bjTarget ?? 21;
  if (s.foe.boss && s.foe.enraged) return { key: "mesa", name: "Mesa do Chefe", desc: `O chefe puxa dados contra você ao cobrar. Ganhe a mão: ×1,4 (×1,6 se ele estourar). Perca: metade. Alvo ${target}.`, target, fire, dealer: true };
  if (s.foe.boss) return { key: "alvo", name: "Alvo Móvel", desc: `Neste chefe o alvo é ${target}, não 21. Passou de ${target}, estoura.`, target, fire, dealer: false };
  if (fire) return { key: "fogo", name: "Dados de Fogo", desc: "Dados de 8 lados: sobe mais rápido e queima mais (estourar tira 14%). 21 exato: 3,2×.", target: 21, fire: true, dealer: false };
  return { key: "classico", name: "Vinte-e-um", desc: "Puxe dados de 6 até chegar perto de 21. Cobre para atacar. 21 exato: 2,8×.", target: 21, fire: false, dealer: false };
}

// ── Run estilo roguelike: bônus temporários que se multiplicam (somem quando a run acaba) ──
export const BOONS: { key: string; icon: string; name: string; desc: string }[] = [
  { key: "dano", icon: "⚔️", name: "Fúria Crescente", desc: "Dano ×1,35" },
  { key: "vida", icon: "❤️", name: "Coração de Ferro", desc: "Vida máxima ×1,35 (e cura o que ganhou)" },
  { key: "defesa", icon: "🛡️", name: "Couro de Pedra", desc: "Defesa ×1,4" },
  { key: "crit", icon: "🎯", name: "Olho Afiado", desc: "+7% de crítico" },
  { key: "vamp", icon: "🩸", name: "Sede", desc: "+6% de roubo de vida" },
  { key: "esquiva", icon: "💨", name: "Passo Leve", desc: "+6% de esquiva" },
  { key: "regen", icon: "🌿", name: "Seiva", desc: "Regenera 3% da vida por turno" },
  { key: "espinhos", icon: "🌵", name: "Espinhos", desc: "+15% de espinhos" },
  { key: "ficha", icon: "🎲", name: "Sorte Grande", desc: "+2 fichas para o dado" },
  { key: "ouro", icon: "💰", name: "Bolso Fundo", desc: "Inimigos dão +40% de ouro na run" },
];
const xpNeed = (lv: number) => Math.round(14 * Math.pow(1.32, lv - 1));
const count = (s: State, k: string) => s.run.boons.filter((b) => b === k).length;
/** Atributos com os bônus da run (multiplicam: a run vai ficando exagerada). */
export function boosted(st: Stats, s: State): Stats {
  if (!s.run?.boons.length) return st;
  return { ...st, atk: Math.round(st.atk * Math.pow(1.35, count(s, "dano"))), def: Math.round(st.def * Math.pow(1.4, count(s, "defesa"))),
    crit: Math.min(0.75, st.crit + 0.07 * count(s, "crit")), vamp: (st.vamp ?? 0) + 6 * count(s, "vamp"), dodge: Math.min(45, (st.dodge ?? 0) + 6 * count(s, "esquiva")),
    regen: (st.regen ?? 0) + Math.round(s.pet.max * 0.03 * count(s, "regen")), thorns: (st.thorns ?? 0) + 15 * count(s, "espinhos") };
}
function applyBoonNow(s: State, k: string) {
  if (k === "vida") { const add = Math.round(s.pet.max * 0.35); s.pet.max += add; s.pet.hp += add; }
  if (k === "ficha") s.rerolls += 2;
}
/** As escolhas do próximo nível (fixas pela semente): 3, ou 4 com o slot extra. */
export function boonOffers(s: State): string[] {
  const n = (s.mods?.meta ?? []).includes("escolha4") ? 4 : 3, pool = BOONS.map((b) => b.key), out: string[] = [];
  let h = (s.seed0 ^ Math.imul(s.run.lv * 31 + s.run.boons.length * 7 + s.run.chests * 13 + 1, 0x9e3779b1)) >>> 0;
  while (out.length < n) { h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0; const k = pool.splice(h % pool.length, 1)[0]; out.push(k); }
  return out;
}
export const chestCost = (s: State, d: Dungeon) => Math.round((6 + d.gold * 0.1) * Math.pow(1.45, s.run.chests) * ((s.mods?.meta ?? []).includes("bau-") ? 0.85 : 1));
export const xpToNext = (s: State) => xpNeed(s.run.lv);
function gainXp(s: State, d: Dungeon, boss: boolean, ev: Ev[]) {
  const depth = isAbyssId(d.id) ? d.id - 100 + Math.floor(s.room / 3) : d.id > 200 ? ((d.id - 200) % 20) * 1.5 : d.id, greed = 1 + 0.05 * s.run.greed;
  const xp = Math.round((boss ? 34 : 16) * (1 + depth * 0.2) * greed * ((s.mods?.meta ?? []).includes("xp+") ? 1.25 : 1));
  const g = Math.round(d.gold * (boss ? 0.3 : 0.15) * greed * Math.pow(1.4, count(s, "ouro")));
  s.gold += g; s.run.xp += xp; ev.push({ k: "xp", v: xp }, { k: "gold", v: g });
  while (s.run.xp >= xpNeed(s.run.lv)) { s.run.xp -= xpNeed(s.run.lv); s.run.lv++; s.run.picks++; ev.push({ k: "lvup", lv: s.run.lv }); }
}

// Adaptado de Dungeon Dash, de Michael Pearson (MIT): https://github.com/mipearson/dungeondash
// Movimento livre com física, investida (espaço / botão), criaturas que vagam e fazem cambalear, névoa com mrpas
// e câmera seguindo o herói. No BRIO o herói é o mascote, o mapa vem do rot.js pela semente da entrada e os
// inimigos do andar abrem a batalha por turnos (validada no servidor). Arte desenhada em código (sem o tileset pago).
import type * as PhaserNS from "phaser";
import { Mrpas } from "mrpas";
import { pixelate } from "@/lib/pixelate";
import { layout, type Layout, type Pt } from "@/lib/explore";
import { ABYSS_BASE } from "@/lib/dungeon";

type PhaserT = typeof PhaserNS;
export type Bridge = {
  onEncounter: (i: number) => void; onPick: (k: string) => void; onSay: (t: string) => void; onMinion?: () => void; onHurt?: () => void; onLoot?: (k: "k" | "h" | "i") => void; onObjective?: (done: number, total: number) => void; onEvent?: (i: number) => void;
};
export type DashConfig = {
  seed: number; floor: number; mapKind?: import("@/lib/explore").MapKind; petUrl: string;
  /** Densidade de criaturas (2 = Horda) e habilidade do espaço. */ density?: number; spaceSkill?: string; foeUrls: string[]; bossIdx: number; minionUrl: string; minionUrls?: string[];
  events: { icon: string }[]; roomText: string[]; groundItem?: boolean;
  bridge: Bridge;
};
export type DashHud = { cd: number; combo: number; kills: number; best: number; skill: string };
export type DashApi = { hud: () => DashHud; setStatus: (s: { phase: string; room: number; cleared: number; choices: { k: string; icon: string }[]; used: number[] }) => void; attack: () => void; joystick: (x: number, y: number) => void; pause: (p: boolean) => void; destroy: () => void };

const T = 16, SPEED = 125, ATTACK_SPEED = 500, ATTACK_MS = 165, STAGGER_MS = 200, STAGGER_SPEED = 100, COOLDOWN = ATTACK_MS * 2;
const ART = 64;
const RADIUS = 8, FOG = 0.62, DROPOFF = [0.57, 0.39, 0.20, 0.08], ALPHA_PER_MS = 0.004;

/** Decoração em pixel art (código): tocha, ossos, pilar, caixote, rachadura, musgo, pedrinhas e o brilho da tocha. */
function makeDecor(scene: PhaserNS.Scene) {
  if (scene.textures.exists("dc-torch")) return;
  const draw = (key: string, w: number, h: number, px: string[], pal: Record<string, string>) => {
    const c = scene.textures.createCanvas(key, w, h)!, g = c.getContext();
    px.forEach((row, y) => [...row].forEach((ch, x) => { const col = pal[ch]; if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); } })); c.refresh();
  };
  draw("dc-torch", 8, 14, ["...yy...", "..yoy...", "..oro...", "...o....", "..bbb...", "...b....", "...b....", "...b....", "...b....", "..bbb...", "........", "........", "........", "........"], { y: "#ffe08a", o: "#ff9f0a", r: "#ff453a", b: "#5a3a22" });
  draw("dc-bones", 12, 8, ["............", ".w......w...", "..ww..ww....", "....ww......", "...w..w.....", "..w....w.ww.", ".........ww.", "............"], { w: "#d8d2c4" });
  draw("dc-pillar", 12, 16, ["..gggggggg..", ".gGGGGGGGGg.", "..gggggggg..", "...gGGGGg...", "...gGGGGg...", "...gGGGGg...", "...gGGGGg...", "...gGGGGg...", "...gGGGGg...", "...gGGGGg...", "...gGGGGg...", "...gGGGGg...", "..gggggggg..", ".gGGGGGGGGg.", ".gggggggggg.", "............"], { g: "#3a3530", G: "#6a6258" });
  draw("dc-crate", 12, 12, [".bbbbbbbbbb.", ".bBBBBBBBBb.", ".bBbBBBBbBb.", ".bBBbBBbBBb.", ".bBBBbbBBBb.", ".bBBBbbBBBb.", ".bBBbBBbBBb.", ".bBbBBBBbBb.", ".bBBBBBBBBb.", ".bbbbbbbbbb.", "............", "............"], { b: "#4a2f1a", B: "#8a5a32" });
  draw("dc-crack", 12, 12, ["............", "....d.......", ".....d......", ".....dd.....", "......d.....", ".....d.d....", "....d...d...", "...d.....d..", "............", "............", "............", "............"], { d: "#14100d" });
  draw("dc-moss", 12, 12, ["............", "..gg........", ".gGgg.......", "..gg...g....", "......gGg...", ".......g....", "............", "...g........", "..gGg.......", "...g........", "............", "............"], { g: "#2f5a2a", G: "#4f8a3a" });
  draw("dc-pebbles", 12, 12, ["............", "..p.........", "......p.....", "............", "...p...pp...", "............", ".pp.........", ".......p....", "............", "....p.......", "............", "............"], { p: "#5a524a" });
  const c = scene.textures.createCanvas("dc-glow", 64, 64)!, g = c.getContext(), grd = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,170,60,.75)"); grd.addColorStop(1, "rgba(255,120,20,0)"); g.fillStyle = grd; g.fillRect(0, 0, 64, 64); c.refresh();
}

/** Criaturas em pixel art desenhadas em código (no espírito das gosmas do Dungeon Dash, MIT; arte própria do BRIO). */
const CRITTERS = ["gosma", "morcego", "rato", "besouro"] as const;
const SPRITES: Record<(typeof CRITTERS)[number], { pal: Record<string, string>; px: string[] }> = {
  gosma: { pal: { a: "#2f8f3a", b: "#55c85f", c: "#a8f0ae", e: "#0b0b0d" }, px: [
    "............", "....aaaa....", "...abbbba...", "..abbcbbba..", ".abbbbbbbba.", ".abebbbbeba.", "abbebbbbebba", "abbbbbbbbbba", "abbbbeebbbba", ".abbbbbbbba.", "..aaaaaaaa..", "............"] },
  morcego: { pal: { a: "#3a2a4a", b: "#6b4f85", e: "#ff453a" }, px: [
    "............", "a..........a", "aa...aa...aa", "aba.abba.aba", "abbaabbaabba", "abbbbbbbbbba", ".abbebbebba.", "..abbbbbba..", "...abbbba...", "....a..a....", "............", "............"] },
  rato: { pal: { a: "#4a3f36", b: "#8a7a6a", c: "#e8a0a0", e: "#0b0b0d" }, px: [
    "............", "............", ".cc.........", "cbbc........", "cbbbbbbbb...", ".bebbbbbbb..", ".bbbbbbbbba.", "..bbbbbbbbaa", "...a..a...a.", "............", "............", "............"] },
  besouro: { pal: { a: "#1a2a3a", b: "#2f5a7a", c: "#6fb0d8", e: "#ffd60a" }, px: [
    "............", "...a....a...", "....a..a....", "...aaaaaa...", "..abebbeba..", "..abbcbbba..", ".abbbcbbbba.", ".abbbcbbbba.", ".abbbcbbbba.", "..abbcbbba..", "...aaaaaa...", "............"] },
};
function makeCritters(scene: PhaserNS.Scene) {
  for (const k of CRITTERS) {
    const sp = SPRITES[k], c = scene.textures.createCanvas(`px-${k}`, 12, 12)!, g = c.getContext();
    sp.px.forEach((row, y) => [...row].forEach((ch, x) => { const col = sp.pal[ch]; if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); } }));
    c.refresh();
  }
}

/** Desenha o tileset no canvas: chão (2 variações), topo de parede, face de parede, preto (névoa). */
function makeTiles(scene: PhaserNS.Scene) {
  const c = scene.textures.createCanvas("dd-tiles", T * 5, T)!; const g = c.getContext();
  const px = (x: number, y: number, w: number, h: number, col: string) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  for (let v = 0; v < 2; v++) { const o = v * T; px(o, 0, T, T, v ? "#2f2823" : "#2b2420"); for (let i = 0; i < 9; i++) px(o + ((i * 7 + v * 3) % 15), (i * 5 + v) % 15, 1, 1, "#3a312a"); px(o, T - 1, T, 1, "#231d19"); px(o + T - 1, 0, 1, T, "#231d19"); }
  px(2 * T, 0, T, T, "#100d0b"); px(2 * T, T - 3, T, 3, "#1d1814");
  px(3 * T, 0, T, T, "#4a3f36"); for (let y = 3; y < T; y += 5) px(3 * T, y, T, 1, "#3a3029"); for (let x = 0; x < T; x += 6) px(3 * T + x, 0, 1, T, "#3a3029"); px(3 * T, 0, T, 2, "#5b4e43"); px(3 * T, T - 2, T, 2, "#1a1512");
  px(4 * T, 0, T, T, "#000");
  c.refresh();

  // O mapa lógico conserva células de 16. As imagens são desenhadas em uma camada de 64,
  // escalada no mundo sem perder a resolução que a câmera usa ao aproximar.
  const art = scene.textures.createCanvas("dd-art", ART * 4, ART)!;
  const ctx = art.getContext();
  ctx.imageSmoothingEnabled = false;
  const kinds = ["chao", "chao", "topo", "parede"] as const;
  const treatments = ["brightness(1.42) saturate(.8)", "brightness(1.42) saturate(.8)", "brightness(.73) saturate(.85)", "brightness(.84) saturate(.85)"];
  kinds.forEach((kind, frame) => {
    const key = [`art-${kind}-f`, `art-${kind}`].find((id) => scene.textures.exists(id));
    const x = frame * ART;
    if (key) {
      const image = scene.textures.get(key).getSourceImage() as HTMLImageElement;
      ctx.filter = treatments[frame];
      ctx.drawImage(image, x, 0, ART, ART);
      ctx.filter = "none";
    } else {
      ctx.drawImage(c.getCanvas(), frame * T, 0, T, T, x, 0, ART, ART);
    }
    if (kind === "parede") {
      ctx.fillStyle = "rgba(12, 14, 21, .58)";
      ctx.fillRect(x, ART - 8, ART, 8);
    }
  });
  art.refresh();
}

export async function startDash(parent: HTMLElement, cfg: DashConfig): Promise<DashApi> {
  const Phaser: PhaserT = (await import("phaser")).default as unknown as PhaserT;
  const L: Layout = layout(cfg.seed, cfg.foeUrls.length, cfg.events.length, cfg.mapKind);
  let status = { phase: "luta", room: 0, cleared: 0, choices: [] as { k: string; icon: string }[], used: [] as number[] };
  const joy = { x: 0, y: 0 };
  let wantAttack = false;

  class DungeonScene extends Phaser.Scene {
    player!: PhaserNS.Physics.Arcade.Sprite; body!: PhaserNS.Physics.Arcade.Body;
    keys!: Record<string, PhaserNS.Input.Keyboard.Key>;
    hp = new Map<PhaserNS.GameObjects.GameObject, number>(); elite = new Set<PhaserNS.GameObjects.GameObject>(); nextSwing = 0; freezeUntil = 0; combo = 0; comboUntil = 0; kills = 0; bestCombo = 0; skillCd = 1;
    attackUntil = 0; hurtUntil = 0; lockedUntil = 0; staggerUntil = 0; staggered = false; attacking = false;
    trail!: PhaserNS.GameObjects.Particles.ParticleEmitter;
    fog!: PhaserNS.Tilemaps.TilemapLayer; seen: boolean[][] = []; want: number[][] = []; mrpas!: Mrpas; last = { x: -1, y: -1 };
    foes: PhaserNS.Physics.Arcade.Sprite[] = []; minions!: PhaserNS.Physics.Arcade.Group; choiceObjs: PhaserNS.GameObjects.Text[] = [];
    nextAction = new Map<PhaserNS.GameObjects.GameObject, number>(); lastSay = 0;
    eventObjs: PhaserNS.GameObjects.Text[] = []; roomNow = -1; roomsSeen = new Set<number>(); lastEvent = -1; drops: { o: PhaserNS.GameObjects.Text; kind: "h" | "k"; at: number }[] = []; cap = 22; nextWave = 0; skillReady = 0; shots: { o: PhaserNS.GameObjects.Text; vx: number; vy: number; until: number }[] = []; blades: { o: PhaserNS.GameObjects.Text; a: number }[] = []; bladesUntil = 0; torches: PhaserNS.GameObjects.Image[] = []; altarObjs: PhaserNS.GameObjects.Text[] = []; lit = new Set<number>(); arrow!: PhaserNS.GameObjects.Text;
    constructor() { super("dd"); }
    preload() {
      this.load.image("pet", cfg.petUrl);
      cfg.foeUrls.forEach((u, i) => this.load.image(`foe${i}`, u));
      this.load.image("minion", cfg.minionUrl);
      (cfg.minionUrls ?? []).forEach((u, i) => this.load.image(`minion${i}`, u));
      // Arte opcional (feita pelo GPT): se existir, substitui o chão e a parede desenhados em código.
      this.load.image("art-chao", "/masmorra/chao.webp"); this.load.image("art-parede", "/masmorra/parede.webp"); this.load.image("art-topo", "/masmorra/topo.webp");
      // O Abismo tem profundidades ilimitadas e usa a pedra vulcânica da Fenda da Serpe.
      const artFloor = cfg.floor > ABYSS_BASE ? 4 : cfg.floor;
      for (const k of ["chao", "parede", "topo"]) this.load.image(`art-${k}-f`, `/masmorra/${artFloor}/${k}.webp`);
      this.load.on("loaderror", () => { /* arte ainda não existe: usa o desenho em código */ });
    }
    create() {
      makeCritters(this); makeTiles(this);
      // Tudo em pixel art: o mascote e as feras viram sprites pixelados (as artes pintadas ficam só no painel).
      const px = (key: string, res: number) => { if (!this.textures.exists(key)) return; const im = this.textures.get(key).getSourceImage() as HTMLImageElement;
        const cv = pixelate(im, im.naturalWidth || im.width, im.naturalHeight || im.height, res); this.textures.remove(key); this.textures.addCanvas(key, cv); };
      px("pet", 20); cfg.foeUrls.forEach((_, i) => px(`foe${i}`, i === cfg.bossIdx ? 30 : 22));
      const data = L.grid.map((row, y) => row.map((c, x) => (c === 0 ? (x * 7 + y * 3) % 5 === 0 ? 1 : 0 : L.grid[y + 1]?.[x] === 0 ? 3 : 2)));
      const map = this.make.tilemap({ data, tileWidth: T, tileHeight: T });
      const ground = map.createLayer(0, map.addTilesetImage("dd-tiles")!, 0, 0)!;
      ground.setCollision([2, 3]);
      ground.setVisible(false);

      const artMap = this.make.tilemap({ data, tileWidth: ART, tileHeight: ART });
      artMap.createLayer(0, artMap.addTilesetImage("dd-art")!, 0, 0)!.setScale(T / ART);

      // Marca apenas os limites caminháveis para que o contorno não vire uma grade.
      const edges = this.add.graphics().setDepth(1);
      edges.lineStyle(0.65, 0xe0ab6f, 0.58);
      edges.beginPath();
      const edge = (x1: number, y1: number, x2: number, y2: number) => {
        edges.moveTo(x1 * T, y1 * T);
        edges.lineTo(x2 * T, y2 * T);
      };
      L.grid.forEach((row, y) => row.forEach((tile, x) => {
        if (tile !== 0) return;
        if (L.grid[y - 1]?.[x] !== 0) edge(x, y, x + 1, y);
        if (L.grid[y + 1]?.[x] !== 0) edge(x, y + 1, x + 1, y + 1);
        if (row[x - 1] !== 0) edge(x, y, x, y + 1);
        if (row[x + 1] !== 0) edge(x + 1, y, x + 1, y + 1);
      }));
      edges.strokePath();

      // Névoa: camada preta por cima, com alfa por célula (como o FOVLayer do Dungeon Dash).
      const fogMap = this.make.tilemap({ data: L.grid.map((r) => r.map(() => 4)), tileWidth: T, tileHeight: T });
      this.fog = fogMap.createLayer(0, fogMap.addTilesetImage("dd-tiles")!, 0, 0)!; this.fog.setDepth(100);
      this.seen = L.grid.map((r) => r.map(() => false)); this.want = L.grid.map((r) => r.map(() => 1));
      this.mrpas = new Mrpas(L.w, L.h, (x, y) => L.grid[y]?.[x] === 0);

      // Herói = o mascote.
      const s = L.start;
      this.player = this.physics.add.sprite(s.x * T + T / 2, s.y * T + T / 2, "pet");
      this.player.setDisplaySize(24, 24); this.player.setDepth(5);
      this.body = this.player.body as PhaserNS.Physics.Arcade.Body; this.body.setSize(this.player.width * 0.45, this.player.height * 0.4).setOffset(this.player.width * 0.28, this.player.height * 0.55);
      this.trail = this.add.particles(0, 0, "pet", { alpha: { start: 0.6, end: 0 }, scale: { start: 20 / this.player.width, end: 20 / this.player.width }, lifespan: 200, blendMode: "ADD", follow: this.player, frequency: 20, emitting: false });
      this.trail.setDepth(4);
      this.physics.add.collider(this.player, ground);

      // Inimigos do andar (abrem a batalha por turnos).
      L.foes.forEach((f, i) => {
        const sp = this.physics.add.sprite(f.x * T + T / 2, f.y * T + T / 2, this.textures.exists(`foe${i}`) ? `foe${i}` : i === cfg.bossIdx ? "px-besouro" : "px-gosma"); const size = i === cfg.bossIdx ? 46 : 30;
        sp.setDisplaySize(size, size).setImmovable(true).setDepth(6); sp.setData("idx", i);
        this.tweens.add({ targets: sp, y: sp.y - 2, yoyo: true, repeat: -1, duration: 900 + i * 120, ease: "Sine.inOut" });
        this.foes.push(sp);
        this.physics.add.collider(this.player, sp, () => this.bump(i));
      });

      // Criaturas menores que vagam (as "gosmas"): investida derruba; encostar sem atacar faz cambalear.
      this.minions = this.physics.add.group();
      const dens = Math.max(1, cfg.density ?? 1); this.cap = Math.round(22 * dens);
      let k = 0; const mod = Math.max(7, Math.round(29 / dens));
      for (let y = 1; y < L.h - 1 && k < this.cap; y++) for (let x = 1; x < L.w - 1 && k < this.cap; x++) {
        if (L.grid[y][x] !== 0 || (x * 13 + y * 7 + cfg.seed) % mod !== 0 || Math.abs(x - s.x) + Math.abs(y - s.y) < 6) continue;
        this.spawnMinion(x, y); k++;
      }
      // Decoração: tochas com luz, ossos, pilares, caixotes e detalhes no chão.
      makeDecor(this);
      for (const dcor of L.decor) this.placeDecor(dcor.p.x, dcor.p.y, dcor.kind);
      L.grid.forEach((row, y) => row.forEach((t, x) => { if (t !== 0) return; const h = (x * 73856093) ^ (y * 19349663) ^ cfg.seed, r = (h >>> 0) % 100;
        if (r < 3) this.add.image(x * T + T / 2, y * T + T / 2, r === 0 ? "dc-crack" : r === 1 ? "dc-moss" : "dc-pebbles").setDepth(1.5).setAlpha(0.8);
        else if (r === 50 && L.grid[y - 1]?.[x] === 1) this.placeDecor(x, y, "tocha");
        else if (r === 60) this.placeDecor(x, y, "caixote"); }));
      this.physics.add.collider(this.minions, ground);
      this.physics.add.collider(this.player, this.minions, (_p, m) => this.hitMinion(m as PhaserNS.Physics.Arcade.Sprite));

      // Eventos e descobertas: pulsam no escuro; encostar abre a escolha.
      L.events.forEach((p, i) => {
        const e = cfg.events[i]; if (!e) return;
        const o = this.add.text(p.x * T + T / 2, p.y * T + T / 2, e.icon, { fontSize: "12px" }).setOrigin(0.5).setDepth(6);
        this.tweens.add({ targets: o, y: o.y - 2, scale: 1.12, yoyo: true, repeat: -1, duration: 800 + i * 90, ease: "Sine.inOut" });
        this.physics.add.existing(o, true);
        this.physics.add.overlap(this.player, o, () => { if (!status.used.includes(i) && this.lastEvent !== i) { this.lastEvent = i; cfg.bridge.onEvent?.(i); } });
        this.eventObjs.push(o);
      });
      // Objetivo do mapa: ativar os altares para abrir a arena do chefe.
      L.altars.forEach((p, i) => {
        const o = this.add.text(p.x * T + T / 2, p.y * T + T / 2, "🗿", { fontSize: "13px" }).setOrigin(0.5).setDepth(6).setAlpha(0.75);
        this.tweens.add({ targets: o, y: o.y - 1.5, yoyo: true, repeat: -1, duration: 900 + i * 100, ease: "Sine.inOut" });
        this.physics.add.existing(o, true);
        this.physics.add.overlap(this.player, o, () => {
          if (this.lit.has(i)) return; this.lit.add(i); o.setText("🔥").setAlpha(1);
          const fx = this.add.particles(o.x, o.y, "px-gosma", { speed: { min: 20, max: 60 }, scale: { start: 0.4, end: 0 }, tint: 0xff8a2a, lifespan: 500, quantity: 14, emitting: false }); fx.explode(14);
          this.cameras.main.flash(120, 255, 140, 40);
          cfg.bridge.onObjective?.(this.lit.size, L.altars.length);
          cfg.bridge.onSay(this.lit.size >= L.altars.length ? "Todos os altares ardem. A arena do chefe se abriu!" : `Altar aceso (${this.lit.size}/${L.altars.length}).`);
        });
        this.altarObjs.push(o);
      });
      cfg.bridge.onObjective?.(0, L.altars.length);
      // Item caído num canto do mapa (nem toda masmorra tem).
      if (cfg.groundItem) {
        const far = [...L.rooms].slice(1).sort((a, b) => ((a.x0 * 7 + a.y0 * 13 + cfg.seed) % 11) - ((b.x0 * 7 + b.y0 * 13 + cfg.seed) % 11))[0];
        if (far) { const gx = far.x1 * T, gy = far.y1 * T, o = this.add.text(gx, gy, "🎁", { fontSize: "11px" }).setOrigin(0.5).setDepth(6);
          this.tweens.add({ targets: o, scale: 1.25, yoyo: true, repeat: -1, duration: 700 });
          this.physics.add.existing(o, true); this.physics.add.overlap(this.player, o, () => { if (!o.active) return; o.destroy(); cfg.bridge.onLoot?.("i"); });
          this.eventObjs.push(o); }
      }
      // Seta que aponta para o inimigo da vez.
      this.arrow = this.add.text(0, 0, "➤", { fontSize: "10px", color: "#ffb21e" }).setOrigin(0.5).setDepth(9);
      const kb = this.input.keyboard!;
      this.keys = kb.addKeys({ up: "UP", down: "DOWN", left: "LEFT", right: "RIGHT", w: "W", a: "A", s: "S", d: "D", space: "SPACE" }) as Record<string, PhaserNS.Input.Keyboard.Key>;
      const cam = this.cameras.main; cam.setRoundPixels(true); cam.setZoom(3); cam.setBounds(0, 0, L.w * T, L.h * T); cam.startFollow(this.player, true, 0.15, 0.15);
      this.refreshFov(); this.applyStatus();
    }
    say(t: string) { if (this.time.now - this.lastSay > 1200) { this.lastSay = this.time.now; cfg.bridge.onSay(t); } }
    bump(i: number) {
      if (i < status.cleared) return;
      if (i === cfg.bossIdx && this.lit.size < L.altars.length) { this.say(`A arena do chefe está selada. Acenda os altares 🗿 (${this.lit.size}/${L.altars.length}).`); return; }
      if (i === status.room && status.phase === "luta") { cfg.bridge.onEncounter(i); return; }
      this.say(status.phase === "escolha" ? "Escolha um caminho antes de seguir." : i === cfg.bossIdx ? "A porta do chefe está selada. Vença os outros primeiro." : "Uma presença dorme aqui. Enfrente o inimigo anterior antes.");
    }
    spawnMinion(x: number, y: number) {
      const m = this.minions.create(x * T + T / 2, y * T + T / 2, `px-${CRITTERS[Math.floor(Math.random() * CRITTERS.length)]}`) as PhaserNS.Physics.Arcade.Sprite;
      m.setDisplaySize(16, 16).setDepth(5); (m.body as PhaserNS.Physics.Arcade.Body).setImmovable(true);
      // Vida dos bichos: 2 golpes; elites (1 em 9) são maiores, vermelhas, aguentam 6 e avisam antes de investir.
      const dens = Math.max(1, cfg.density ?? 1), el = Math.random() < 0.11;
      this.hp.set(m, el ? 6 : dens > 1.5 ? 3 : 2);
      if (el) { this.elite.add(m); m.setDisplaySize(24, 24).setTint(0xff6a5a); m.setData("charge", this.time.now + 2500 + Math.random() * 2000); }
      m.setAlpha(0); this.tweens.add({ targets: m, scale: { from: 0, to: m.scale }, duration: 250 });
      return m;
    }
    placeDecor(x: number, y: number, kind: string) {
      const key = kind === "tocha" ? "dc-torch" : kind === "ossos" ? "dc-bones" : kind === "pilar" ? "dc-pillar" : "dc-crate";
      this.add.image(x * T + T / 2, y * T + T / 2, key).setDepth(kind === "pilar" ? 4 : 2);
      if (kind === "tocha") { const g = this.add.image(x * T + T / 2, y * T + T / 2, "dc-glow").setDepth(3).setBlendMode("ADD").setAlpha(0.55); this.torches.push(g);
        this.tweens.add({ targets: g, alpha: { from: 0.35, to: 0.7 }, scale: { from: 0.95, to: 1.08 }, yoyo: true, repeat: -1, duration: 160 + Math.random() * 220 }); }
    }
    kill(m: PhaserNS.Physics.Arcade.Sprite) {
      if (!m.active) return;
      const fx = this.add.particles(m.x, m.y, m.texture.key, { speed: { min: 30, max: 90 }, scale: { start: 0.5, end: 0 }, lifespan: 350, quantity: 10, emitting: false }); fx.explode(10);
      this.time.delayedCall(400, () => fx.destroy());
      const mx = m.x, my = m.y, wasElite = this.elite.has(m); this.elite.delete(m); this.hp.delete(m); m.destroy(); this.cameras.main.shake(wasElite ? 160 : 70, wasElite ? 0.006 : 0.002); cfg.bridge.onMinion?.();
      this.kills++; this.combo = this.time.now < this.comboUntil ? this.combo + 1 : 1; this.comboUntil = this.time.now + 2200; this.bestCombo = Math.max(this.bestCombo, this.combo);
      if (this.combo > 0 && this.combo % 10 === 0) this.floatText(this.player.x, this.player.y - 14, `${this.combo} COMBO!`, "#ffd60a", 11);
      const ring = this.add.circle(mx, my, 3, 0xffffff, 0.8).setDepth(7).setBlendMode("ADD"); this.tweens.add({ targets: ring, radius: wasElite ? 22 : 12, alpha: 0, duration: 220, onComplete: () => ring.destroy() });
      if (wasElite) { for (let i = 0; i < 3; i++) { const o = this.add.text(mx, my, "🪙", { fontSize: "12px" }).setOrigin(0.5).setDepth(6); this.tweens.add({ targets: o, x: mx + (Math.random() - 0.5) * 30, y: my + (Math.random() - 0.5) * 30, duration: 200 }); this.drops.push({ o, kind: "k", at: this.time.now + 300 }); } }
      // O bicho derrubado deixa algo no chão: moeda (ouro) ou coração (vida).
      if (Math.random() < 0.7) {
        const heart = Math.random() < 0.3, o = this.add.text(mx, my, heart ? "❤" : "🪙", { fontSize: "12px", color: "#ff453a" }).setOrigin(0.5).setDepth(6);
        this.tweens.add({ targets: o, scale: 1.25, yoyo: true, repeat: -1, duration: 450 });
        this.drops.push({ o, kind: heart ? "h" : "k", at: this.time.now + 250 });
      }
    }
    floatText(x: number, y: number, t: string, color: string, size = 9) {
      const o = this.add.text(x, y, t, { fontSize: `${size}px`, fontStyle: "bold", color, stroke: "#000", strokeThickness: 3, resolution: 3 }).setOrigin(0.5).setDepth(20);
      this.tweens.add({ targets: o, y: y - 16, scale: { from: 1.6, to: 1 }, duration: 160, ease: "Back.out" });
      this.tweens.add({ targets: o, alpha: 0, y: y - 26, delay: 380, duration: 260, onComplete: () => o.destroy() });
    }
    /** Golpe com peso: número, flash branco, empurrão, pausa curta (hit-stop) e crítico. */
    damage(m: PhaserNS.Physics.Arcade.Sprite, n: number, ang: number) {
      if (!m.active) return;
      const crit = Math.random() < 0.18, dmg = crit ? n * 2 : n, left = (this.hp.get(m) ?? 1) - dmg;
      this.floatText(m.x + (Math.random() - 0.5) * 6, m.y - 8, crit ? `${dmg * 37}!` : `${dmg * 37}`, crit ? "#ffd60a" : "#ffffff", crit ? 12 : 9);
      if (left <= 0) { if (crit || this.elite.has(m)) this.hitStop(crit ? 70 : 50); this.kill(m); return; }
      this.hp.set(m, left);
      m.setTintFill(0xffffff); this.time.delayedCall(70, () => { if (!m.active) return; m.clearTint(); if (this.elite.has(m)) m.setTint(0xff6a5a); });
      const b = m.body as PhaserNS.Physics.Arcade.Body, kb = this.elite.has(m) ? 90 : 170; b.setVelocity(Math.cos(ang) * kb, Math.sin(ang) * kb); this.nextAction.set(m, this.time.now + 220);
      this.tweens.add({ targets: m, scaleX: m.scaleX * 1.25, scaleY: m.scaleY * 0.8, yoyo: true, duration: 60 });
      if (crit) { this.cameras.main.shake(90, 0.004); this.hitStop(45); }
    }
    hitStop(ms: number) { this.freezeUntil = this.time.now + ms; this.physics.world.pause(); this.time.delayedCall(ms, () => this.physics.world.resume()); }
    /** Ataque automático (bullet heaven): um corte em arco no bicho mais perto, a cada ~0,6 s. */
    autoSwing(time: number) {
      if (time < this.nextSwing) return;
      const px = this.player.x, py = this.player.y, all = (this.minions.getChildren() as PhaserNS.Physics.Arcade.Sprite[]).filter((m) => m.active);
      let tgt: PhaserNS.Physics.Arcade.Sprite | null = null, best = T * 2.4;
      for (const m of all) { const dd = Math.hypot(m.x - px, m.y - py); if (dd < best) { best = dd; tgt = m; } }
      if (!tgt) return;
      this.nextSwing = time + 600;
      const ang = Math.atan2(tgt.y - py, tgt.x - px), R = T * 2.2;
      const g = this.add.graphics().setDepth(9).setBlendMode("ADD");
      g.lineStyle(3, 0xffffff, 0.95); g.beginPath(); g.arc(px, py, R * 0.8, ang - 0.9, ang + 0.9); g.strokePath();
      g.lineStyle(6, 0xffb21e, 0.35); g.beginPath(); g.arc(px, py, R * 0.7, ang - 0.8, ang + 0.8); g.strokePath();
      this.tweens.add({ targets: g, alpha: 0, duration: 160, onComplete: () => g.destroy() });
      this.player.setFlipX(Math.cos(ang) < 0); this.tweens.add({ targets: this.player, angle: { from: Math.cos(ang) < 0 ? 25 : -25, to: 0 }, duration: 140 });
      for (const m of all) { const a2 = Math.atan2(m.y - py, m.x - px), da = Math.abs(Phaser.Math.Angle.Wrap(a2 - ang)), dd = Math.hypot(m.x - px, m.y - py); if (dd < R && da < 1.0) this.damage(m, 1, a2); }
    }
    /** Elites: o chão fica vermelho (aviso) e depois elas disparam em linha reta. */
    elites(time: number) {
      for (const m of this.elite) {
        const s = m as PhaserNS.Physics.Arcade.Sprite; if (!s.active) continue;
        const at = s.getData("charge") as number, dd = Math.hypot(this.player.x - s.x, this.player.y - s.y);
        if (dd > T * 7 || time < at) continue;
        if (!s.getData("warn")) {
          const ang = Math.atan2(this.player.y - s.y, this.player.x - s.x), len = T * 5;
          const g = this.add.graphics().setDepth(3); g.fillStyle(0xff2d2d, 0.28); g.fillRect(0, -6, len, 12); g.lineStyle(1, 0xff453a, 0.9); g.strokeRect(0, -6, len, 12);
          g.setPosition(s.x, s.y).setRotation(ang); this.tweens.add({ targets: g, alpha: { from: 0.3, to: 1 }, yoyo: true, repeat: 2, duration: 110 });
          s.setData("warn", { ang, g, go: time + 700 }); (s.body as PhaserNS.Physics.Arcade.Body).setVelocity(0); this.nextAction.set(s, time + 1400);
          continue;
        }
        const w = s.getData("warn") as { ang: number; g: PhaserNS.GameObjects.Graphics; go: number };
        if (time >= w.go && time < w.go + 450) { (s.body as PhaserNS.Physics.Arcade.Body).setVelocity(Math.cos(w.ang) * 260, Math.sin(w.ang) * 260); this.nextAction.set(s, time + 100); }
        else if (time >= w.go + 450) { w.g.destroy(); s.setData("warn", null); s.setData("charge", time + 2800 + Math.random() * 1500); }
        else (s.body as PhaserNS.Physics.Arcade.Body).setVelocity(0);
      }
    }
    /** Habilidade do espaço que não é a investida. */
    castSkill(time: number) {
      const sk = cfg.spaceSkill ?? "investida", px = this.player.x, py = this.player.y, all = this.minions.getChildren() as PhaserNS.Physics.Arcade.Sprite[];
      if (sk === "nova") {
        this.skillReady = time + 1300; const R = T * 3.6;
        const ring = this.add.circle(px, py, 6, 0xffb21e, 0.25).setStrokeStyle(3, 0xffd60a).setDepth(8).setBlendMode("ADD");
        this.tweens.add({ targets: ring, radius: R, alpha: 0, duration: 320, onComplete: () => ring.destroy() });
        this.cameras.main.flash(70, 255, 200, 80);
        for (const m of all) if (Math.hypot(m.x - px, m.y - py) < R) this.damage(m, 3, Math.atan2(m.y - py, m.x - px));
      } else if (sk === "projeteis") {
        this.skillReady = time + 800;
        for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, o = this.add.text(px, py, "✦", { fontSize: "11px", color: "#64d2ff" }).setOrigin(0.5).setDepth(8);
          this.shots.push({ o, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, until: time + 520 }); }
      } else if (sk === "laminas") {
        this.skillReady = time + 5200; this.bladesUntil = time + 3200;
        for (const b of this.blades) b.o.destroy(); this.blades = [0, 1, 2].map((i) => ({ o: this.add.text(px, py, "🗡️", { fontSize: "12px" }).setOrigin(0.5).setDepth(8), a: (i / 3) * Math.PI * 2 }));
      } else if (sk === "raio") {
        this.skillReady = time + 1500;
        const near = all.filter((m) => Math.hypot(m.x - px, m.y - py) < T * 7).sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py)).slice(0, 6);
        const g = this.add.graphics().setDepth(9).setBlendMode("ADD"); g.lineStyle(2, 0xbf9dff, 1); let lx = px, ly = py;
        for (const m of near) { g.beginPath(); g.moveTo(lx, ly); g.lineTo((lx + m.x) / 2 + (Math.random() - 0.5) * 10, (ly + m.y) / 2 + (Math.random() - 0.5) * 10); g.lineTo(m.x, m.y); g.strokePath(); lx = m.x; ly = m.y; this.damage(m, 3, Math.atan2(m.y - py, m.x - px)); }
        this.tweens.add({ targets: g, alpha: 0, duration: 260, onComplete: () => g.destroy() });
      }
    }
    hitMinion(m: PhaserNS.Physics.Arcade.Sprite) {
      if (this.attacking) { if (this.time.now > (m.getData("iframe") ?? 0)) { m.setData("iframe", this.time.now + 180); this.damage(m, 2, Math.atan2(m.y - this.player.y, m.x - this.player.x)); } }
      else if (this.time.now > this.staggerUntil && this.time.now > this.hurtUntil) { this.hurtUntil = this.time.now + 900; this.staggered = true; this.cameras.main.shake(150, 0.003); this.cameras.main.flash(80, 140, 0, 0); this.tweens.add({ targets: this.player, alpha: 0.3, yoyo: true, repeat: 3, duration: 90 }); this.floatText(this.player.x, this.player.y - 10, "-6%", "#ff453a", 10); this.combo = 0; this.hitStop(60); cfg.bridge.onHurt?.(); }
    }
    refreshFov() {
      const px = Math.floor(this.player.x / T), py = Math.floor(this.player.y / T);
      if (px === this.last.x && py === this.last.y) return; this.last = { x: px, y: py };
      for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) this.want[y][x] = this.seen[y][x] ? FOG : 1;
      this.mrpas.compute(px, py, RADIUS, (x, y) => this.seen[y]?.[x] ?? false, (x, y) => {
        const dist = Math.floor(Math.hypot(x - px, y - py)), idx = dist <= RADIUS ? RADIUS - dist : 0;
        this.want[y][x] = idx < DROPOFF.length ? DROPOFF[idx] : 0; this.seen[y][x] = true;
      });
    }
    fadeFog(delta: number) {
      const v = this.cameras.main.worldView, x0 = Math.max(0, Math.floor(v.x / T) - 1), y0 = Math.max(0, Math.floor(v.y / T) - 1), x1 = Math.min(L.w - 1, Math.ceil(v.right / T) + 1), y1 = Math.min(L.h - 1, Math.ceil(v.bottom / T) + 1);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const t = this.fog.getTileAt(x, y); if (!t) continue; const want = this.want[y][x];
        const step = ALPHA_PER_MS * delta * Math.max(Math.abs(t.alpha - want), 0.05);
        t.setAlpha(t.alpha > want ? Math.max(want, t.alpha - step) : Math.min(want, t.alpha + step));
      }
      // Inimigos e criaturas só aparecem onde há luz.
      const lit = (sprite: PhaserNS.Physics.Arcade.Sprite) => {
        const shade = this.want[Math.floor(sprite.y / T)]?.[Math.floor(sprite.x / T)] ?? 1;
        return shade === FOG ? 0.28 : Math.min(1, (1 - shade) * 1.4);
      };
      for (const f of this.foes) f.setAlpha(f.active ? lit(f) : 0);
      for (const m of this.minions.getChildren() as PhaserNS.Physics.Arcade.Sprite[]) m.setAlpha(lit(m));
    }
    applyStatus() {
      this.eventObjs.forEach((o, i) => { const done = status.used.includes(i); o.setVisible(!done); if (o.body) (o.body as PhaserNS.Physics.Arcade.StaticBody).enable = !done; });
      this.foes.forEach((f, i) => { const dead = i < status.cleared; f.setActive(!dead).setVisible(!dead); if (f.body) (f.body as PhaserNS.Physics.Arcade.Body).enable = !dead; f.setTint(i > status.room ? 0x666666 : 0xffffff); });
      this.choiceObjs.forEach((o) => o.destroy()); this.choiceObjs = [];
      if (status.phase === "escolha") {
        const f = L.foes[status.room], spots = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1]].map(([dx, dy]) => ({ x: f.x + dx, y: f.y + dy })).filter((p: Pt) => L.grid[p.y]?.[p.x] === 0);
        status.choices.forEach((c, i) => { const p = spots[i]; if (!p) return;
          const o = this.add.text(p.x * T + T / 2, p.y * T + T / 2, c.icon, { fontSize: "13px" }).setOrigin(0.5).setDepth(7);
          this.tweens.add({ targets: o, scale: 1.25, yoyo: true, repeat: -1, duration: 600 });
          o.setData("k", c.k); this.physics.add.existing(o, true); this.physics.add.overlap(this.player, o, () => { if (status.phase === "escolha") cfg.bridge.onPick(c.k); });
          this.choiceObjs.push(o); });
      }
    }
    update(time: number, delta: number) {
      // Criaturas vagam: a cada 1–3 s param ou andam numa direção (lógica das gosmas do Dungeon Dash).
      // Bullet heaven: perto do mascote as criaturas perseguem; ondas novas surgem fora da luz.
      const dens = Math.max(1, cfg.density ?? 1), chase = 26 + dens * 10;
      for (const m of this.minions.getChildren() as PhaserNS.Physics.Arcade.Sprite[]) {
        const dx = this.player.x - m.x, dy = this.player.y - m.y, dd = Math.hypot(dx, dy);
        if (time < (this.nextAction.get(m) ?? 0) && (this.elite.has(m) || dd < T * 7)) continue;
        if (dd < T * 7 && dd > 1) { (m.body as PhaserNS.Physics.Arcade.Body).setVelocity((dx / dd) * chase, (dy / dd) * chase); continue; }
        if (time < (this.nextAction.get(m) ?? 0)) continue;
        const b = m.body as PhaserNS.Physics.Arcade.Body; b.setVelocity(0);
        if (Phaser.Math.Between(0, 1)) { const d = Phaser.Math.Between(0, 3); if (d === 0) b.setVelocityX(-20); else if (d === 1) b.setVelocityX(20); else if (d === 2) b.setVelocityY(-20); else b.setVelocityY(20); }
        this.nextAction.set(m, time + Phaser.Math.Between(1000, 3000));
      }
      if (time > this.nextWave) {
        this.nextWave = time + Math.max(1500, 5000 / dens);
        const alive = this.minions.countActive(true);
        if (alive < this.cap) for (let i = 0; i < Math.min(this.cap - alive, Math.round(2 * dens)); i++) {
          for (let tries = 0; tries < 20; tries++) { const a = Math.random() * Math.PI * 2, r = 8 + Math.random() * 4, x = Math.round(this.player.x / T + Math.cos(a) * r), y = Math.round(this.player.y / T + Math.sin(a) * r);
            if (L.grid[y]?.[x] === 0) { this.spawnMinion(x, y); break; } }
        }
      }
      this.autoSwing(time); this.elites(time);
      if (time > this.comboUntil) this.combo = 0;
      { const total = ({ nova: 1300, projeteis: 800, laminas: 5200, raio: 1500 } as Record<string, number>)[cfg.spaceSkill ?? ""] ?? COOLDOWN + ATTACK_MS; this.skillCd = (cfg.spaceSkill ?? "investida") === "investida" ? Math.min(1, 1 - (this.lockedUntil - time) / total) : Math.min(1, 1 - (this.skillReady - time) / total); }
      // Projéteis e lâminas giratórias.
      const mins = this.minions.getChildren() as PhaserNS.Physics.Arcade.Sprite[];
      for (const sh of this.shots) { sh.o.x += sh.vx * delta / 1000; sh.o.y += sh.vy * delta / 1000; for (const m of mins) if (m.active && Math.hypot(m.x - sh.o.x, m.y - sh.o.y) < 10) { this.damage(m, 2, Math.atan2(sh.vy, sh.vx)); sh.until = 0; break; } if (time > sh.until || L.grid[Math.floor(sh.o.y / T)]?.[Math.floor(sh.o.x / T)] !== 0) sh.o.destroy(); }
      this.shots = this.shots.filter((sh) => sh.o.active);
      if (this.blades.length) {
        if (time > this.bladesUntil) { for (const b2 of this.blades) b2.o.destroy(); this.blades = []; }
        else for (const bl of this.blades) { bl.a += delta / 1000 * 6; bl.o.setPosition(this.player.x + Math.cos(bl.a) * 24, this.player.y + Math.sin(bl.a) * 24).setRotation(bl.a + Math.PI / 2); for (const m of mins) if (m.active && Math.hypot(m.x - bl.o.x, m.y - bl.o.y) < 11 && time > (m.getData("iframe") ?? 0)) { m.setData("iframe", time + 250); this.damage(m, 1, Math.atan2(m.y - this.player.y, m.x - this.player.x)); } }
      }
      // Estilo Vampire Survivors: as habilidades disparam sozinhas quando a recarga termina e há criaturas por perto; Espaço força.
      const near = (this.minions.getChildren() as PhaserNS.Physics.Arcade.Sprite[]).some((m) => Math.hypot(m.x - this.player.x, m.y - this.player.y) < T * 6);
      if ((cfg.spaceSkill ?? "investida") !== "investida" && (this.keys.space.isDown || wantAttack || near) && time > this.skillReady) { this.castSkill(time); wantAttack = false; }
      const b = this.body, k = this.keys;
      if (this.staggered && !b.touching.none) {
        this.staggerUntil = time + STAGGER_MS; this.staggered = false; b.setVelocity(0);
        if (b.touching.down) b.setVelocityY(-STAGGER_SPEED); else if (b.touching.up) b.setVelocityY(STAGGER_SPEED); else if (b.touching.left) b.setVelocityX(STAGGER_SPEED); else if (b.touching.right) b.setVelocityX(-STAGGER_SPEED);
      }
      if (time >= this.attackUntil && time >= this.staggerUntil) {
        b.setVelocity(0);
        const left = k.left.isDown || k.a.isDown || joy.x < -0.3, right = k.right.isDown || k.d.isDown || joy.x > 0.3, up = k.up.isDown || k.w.isDown || joy.y < -0.3, down = k.down.isDown || k.s.isDown || joy.y > 0.3;
        if (left) { b.setVelocityX(-SPEED); this.player.setFlipX(true); } else if (right) { b.setVelocityX(SPEED); this.player.setFlipX(false); }
        if (up) b.setVelocityY(-SPEED); else if (down) b.setVelocityY(SPEED);
        if ((cfg.spaceSkill ?? "investida") === "investida" && (k.space.isDown || wantAttack) && time > this.lockedUntil && b.velocity.length() > 0) {
          this.attackUntil = time + ATTACK_MS; this.lockedUntil = time + ATTACK_MS + COOLDOWN;
          b.velocity.normalize().scale(ATTACK_SPEED); this.trail.start(); this.player.setBlendMode("ADD"); this.attacking = true;
        } else {
          this.attacking = false; b.velocity.normalize().scale(SPEED); this.player.setBlendMode("NORMAL"); this.trail.stop();
          // Balanço leve ao andar.
          this.player.setAngle(b.velocity.length() ? Math.sin(time / 60) * 6 : 0);
        }
        wantAttack = false;
      }
      this.refreshFov(); this.fadeFog(delta);
      // Narração de cada sala na primeira vez que você entra.
      const tx = Math.floor(this.player.x / T), ty = Math.floor(this.player.y / T);
      const ri = L.rooms.findIndex((r) => tx >= r.x0 && tx <= r.x1 && ty >= r.y0 && ty <= r.y1);
      if (ri !== this.roomNow) { this.roomNow = ri; if (ri > 0 && !this.roomsSeen.has(ri) && cfg.roomText.length) { this.roomsSeen.add(ri); cfg.bridge.onSay(cfg.roomText[(ri + cfg.seed) % cfg.roomText.length]); } }
      // Inimigos e eventos só aparecem na luz.
      { const f = L.foes[status.room], show = status.phase === "luta" && !!f;
        this.arrow.setVisible(show);
        if (show) { const tx = f.x * T + T / 2, ty = f.y * T + T / 2, ang = Math.atan2(ty - this.player.y, tx - this.player.x), dist = Math.hypot(tx - this.player.x, ty - this.player.y);
          this.arrow.setPosition(this.player.x + Math.cos(ang) * 14, this.player.y + Math.sin(ang) * 14).setRotation(ang).setAlpha(dist < T * 3 ? 0.25 : 0.95); } }
      for (const dr of this.drops) {
        if (!dr.o.active || this.time.now < dr.at) continue;
        const dx = this.player.x - dr.o.x, dy = this.player.y - dr.o.y, dist = Math.hypot(dx, dy);
        if (dist < 40) { dr.o.x += dx * 0.18; dr.o.y += dy * 0.18; }
        if (dist < 10) { dr.o.destroy(); cfg.bridge.onLoot?.(dr.kind); }
      }
      this.drops = this.drops.filter((dr) => dr.o.active);
      // "Voltar depois": o evento só reabre depois que você se afasta dele.
      if (this.lastEvent >= 0) { const o = this.eventObjs[this.lastEvent]; if (!o || Math.hypot(o.x - this.player.x, o.y - this.player.y) > T * 1.5) this.lastEvent = -1; }
      for (const o of this.altarObjs) { const ex = Math.floor(o.x / T), ey = Math.floor(o.y / T); o.setAlpha(Math.max(0.15, Math.max(0, 1 - (this.want[ey]?.[ex] ?? 1)) * 1.4)); }
      for (const o of this.eventObjs) { const ex = Math.floor(o.x / T), ey = Math.floor(o.y / T); o.setAlpha(Math.max(0, 1 - (this.want[ey]?.[ex] ?? 1)) * 1.4); }
    }
  }

  const game = new Phaser.Game({
    type: Phaser.AUTO, parent, backgroundColor: "#000", pixelArt: true,
    scale: { mode: Phaser.Scale.RESIZE, width: parent.clientWidth, height: parent.clientHeight },
    physics: { default: "arcade", arcade: { gravity: { x: 0, y: 0 } } },
    scene: DungeonScene,
  });
  const scene = () => game.scene.getScene("dd") as InstanceType<typeof DungeonScene> | null;
  const api: DashApi = {
    setStatus: (s) => { status = s; const sc = scene(); if (sc?.sys.isActive()) sc.applyStatus(); },
    attack: () => { wantAttack = true; },
    hud: () => { const sc = scene(); return sc ? { cd: Math.max(0, sc.skillCd), combo: sc.combo, kills: sc.kills, best: sc.bestCombo, skill: cfg.spaceSkill ?? "investida" } : { cd: 1, combo: 0, kills: 0, best: 0, skill: "investida" }; },
    joystick: (x, y) => { joy.x = x; joy.y = y; },
    pause: (p) => { const sc = scene(); if (!sc) return; if (p) sc.scene.pause(); else sc.scene.resume(); },
    destroy: () => game.destroy(true),
  };
  return api;
}

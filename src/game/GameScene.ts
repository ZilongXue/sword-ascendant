import Phaser from 'phaser';
import { SPRITES, size } from './art';
import {
  AFFIXES, BOSSES, DUALS, ENEMIES, MAPS, mapById, type MapDef, resistText, type BossDef, type Resist, PASSIVES, SCHOOLS, SCHOOL_ORDER, SKILLS, STAT_LABEL, TIER_AT,
  majorRealm, realmName, type EnemyDef, type School, type StatKey, type Stats,
} from './data';
import { hud, type BuildItem, type CardOption } from '../ui/hud';
import { sfx } from './sfx';
import { duckMusic, playMusic } from './music';
import { loadMeta, lv, saveMeta, settle, type Meta } from './meta';
import { onKey, readInput, clearInput } from './input';

const TAU = Math.PI * 2;
const R = Math.random;
const MAX_ENEMIES = 420;
const MAX_SKILLS = 6;
const MAX_PASSIVES = 6;
const BEST_KEY = 'sword-ascendant-best';
const RUN_KEY = 'sword-ascendant-run-v1';

interface RunSave {
  t: number; kills: number; ult: number; ultUses: number; rerolls: number; insight: number; eliteT: number; bossT: number; bosses: number;
  revives?: number; bossKills?: number; map?: string; cleared?: boolean;
  hp: number; level: number; xp: number; skills: [string, number][]; passives: [string, number][];
}

type Img = Phaser.GameObjects.Image;
const FLAT = new Set(['pond', 'flowers', 'lava', 'weeds', 'bones']);
type Tiers = Record<School, number>;

interface Src { tags: School[]; x: number; y: number; kb?: number; noProc?: boolean }

interface Enemy {
  def: EnemyDef; img: Img; x: number; y: number; hp: number; mhp: number; spd: number; dmg: number; xp: number;
  r: number; hh: number; kx: number; ky: number; flash: number; tinted: boolean; dead: boolean; elite: boolean; boss: boolean;
  ph: number; an: number; orbitCd: number; st: number; stT: number; cdx: number; cdy: number; scale: number; shadow: Img;
  resist: Resist; affixes: string[]; shield: number; label?: Phaser.GameObjects.Text; bossDef?: BossDef; atkT: number;
  armorT: number; age: number; enraged: boolean; cloned: boolean; berserk: boolean; poolT: number; guardian?: boolean;
}
interface Hazard { kind: 'strike' | 'pool' | 'slam'; x: number; y: number; r: number; delay: number; life: number; dmg: number; tick: number; follow?: Enemy; d0?: number }
interface Bullet { img: Img; x: number; y: number; vx: number; vy: number; life: number; dmg: number; tex: string }
interface Proj {
  kind: 'qi' | 'fire'; img: Img; x: number; y: number; vx: number; vy: number; life: number; dmg: number;
  pierce: number; hit: Set<Enemy>; tags: School[]; tx: number; ty: number; r: number; noProc?: boolean;
}
interface Gem { img: Img; x: number; y: number; v: number; pull: boolean; sp: number; dead?: boolean }
interface Item { kind: 'chest' | 'pill' | 'orb'; img: Img; x: number; y: number; big: boolean; dead?: boolean }
interface Part { img: Img; x: number; y: number; vx: number; vy: number; life: number; ml: number }
interface Num { t: Phaser.GameObjects.BitmapText; x: number; y: number; life: number }
interface Fx { kind: 'ring' | 'boom' | 'bolt' | 'strike' | 'flashRing'; x: number; y: number; r: number; life: number; ml: number; color: number; pts?: number[][] }
interface SkillRt { id: string; l: number; cd: number; a: number; orbs: Img[]; tick: number }

class Pool {
  private free: Img[] = [];
  constructor(private scene: Phaser.Scene) {}
  get(tex: string): Img {
    const i = this.free.pop() ?? this.scene.add.image(0, 0, tex);
    return i.setTexture(tex).setVisible(true).setActive(true).setAlpha(1).setScale(1).setRotation(0).clearTint().setFlipX(false);
  }
  put(i: Img): void {
    i.setVisible(false).setActive(false);
    this.free.push(i);
  }
}

const xpNeed = (l: number) => Math.floor(3 + l * 2.5 + l ** 1.5);
// ?debug in the URL: no damage taken and 5x spirit, for testing long runs.
const DEBUG = new URLSearchParams(location.search).has('debug');
const fmtNum = (n: number) => (n < 10000 ? String(n) : n < 1e6 ? (n / 1e3).toFixed(n < 1e5 ? 1 : 0) + 'K' : (n / 1e6).toFixed(1) + 'M');
const hex = (c: string) => parseInt(c.slice(1), 16);
const hash = (x: number, y: number) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};

export class GameScene extends Phaser.Scene {
  private state: 'ready' | 'play' | 'menu' | 'pause' | 'over' = 'ready';
  private pool!: Pool;
  private numPool: Phaser.GameObjects.BitmapText[] = [];
  private bg!: Phaser.GameObjects.TileSprite;
  private under!: Phaser.GameObjects.Graphics;
  private over!: Phaser.GameObjects.Graphics;

  private p = { x: 0, y: 0, hp: 100, mhp: 100, inv: 0, face: 1, dx: 1, dy: 0, anim: 0, level: 1, xp: 0, next: xpNeed(1) };
  private pImg!: Img;
  private pShadow!: Img;
  private t = 0;
  private stop = 0;
  private kills = 0;
  private ult = 0;
  private ultUses = 0;
  private pending = 0;
  private rerolls = 3;
  private revives = 0;
  private bossKills = 0;
  private shieldN = 0;
  private shieldT = 0;
  private stealT = 0;
  private stealAcc = 0;
  private pillPity = 0;
  private meta: Meta = loadMeta();
  private map: MapDef = MAPS[0];
  private cleared = false;
  private clearBonus = 0;
  private lavaT = 0;
  private insight = 0;
  private spawnAcc = 0;
  private eliteT = 60;
  private bossT = 300;
  private bosses = 0;
  private swordStormT = 6;

  private enemies: Enemy[] = [];
  private projs: Proj[] = [];
  private gems: Gem[] = [];
  private items: Item[] = [];
  private parts: Part[] = [];
  private nums: Num[] = [];
  private fx: Fx[] = [];
  private skills: SkillRt[] = [];
  private passives = new Map<string, number>();
  private grid = new Map<number, Enemy[]>();
  private hazards: Hazard[] = [];
  private bullets: Bullet[] = [];
  private props = new Map<number, Img>();
  private clouds: { img: Img; x: number; y: number; v: number }[] = [];

  private S = {
    might: 1, crit: 0.05, critM: 1.8, area: 1, spd: 1, mag: 1, xpMul: 1, cd: 1, multi: 0, armor: 0, regen: 0, dr: 0, shieldMax: 0, shieldCd: 12, steal: 0,
    fireArea: 1, school: { sword: 1, thunder: 1, fire: 1, body: 1, array: 1 } as Record<School, number>,
  };
  private counts: Record<School, number> = { sword: 0, thunder: 0, fire: 0, body: 0, array: 0 };
  private tier: Tiers = { sword: 0, thunder: 0, fire: 0, body: 0, array: 0 };
  private duals = new Set<string>();

  constructor() {
    super('game');
  }

  // ---------------------------------------------------------------- setup
  create(): void {
    this.resetState();
    this.pool = new Pool(this);
    this.bg = this.add.tileSprite(0, 0, 10, 10, 'tile-qingyun').setOrigin(0).setDepth(-1e6);
    this.under = this.add.graphics().setDepth(-1e5);
    this.over = this.add.graphics().setDepth(1e6);
    this.pShadow = this.add.image(0, 7, 'shadow0').setDepth(-1e4);
    this.pImg = this.add.image(0, 0, 'hero0');
    this.props = new Map();
    this.clouds = [];
    for (let i = 0; i < 4; i++) {
      const img = this.add.image(0, 0, 'cloud0').setDepth(5e5).setAlpha(0.55).setScale(2);
      this.clouds.push({ img, x: (R() - 0.5) * 500, y: (R() - 0.5) * 300, v: 5 + R() * 6 });
    }
    this.applyMap(this.meta.map);
    if (DEBUG) (window as unknown as { __g: unknown }).__g = this;
    this.cameras.main.startFollow(this.pImg, true, 1, 1);
    this.fitCamera();
    this.scale.on('resize', this.fitCamera, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.fitCamera, this));

    onKey('pause', () => this.togglePause());
    onKey('ult', () => this.castUlt());
    // pointerdown, not click: browsers drop click events while another finger holds the joystick
    const tap = (id: string, fn: () => void) => {
      document.getElementById(id)!.onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); fn(); };
    };
    tap('btn-pause', () => this.togglePause());
    tap('ult', () => this.castUlt());
    document.onvisibilitychange = () => { if (document.hidden) { if (this.state === 'play') this.togglePause(); else this.saveRun(); } };

    this.addSkill('swordQi');
    this.recalc(true);

    const label = () => { document.getElementById('btn-sect')!.textContent = `宗门 · 灵石 ${this.meta.stones}`; };
    if (this.registry.get('autostart')) this.begin(true);
    else {
      const save = this.loadRun();
      hud.showStart(
        this.bestText(),
        () => { this.clearRun(); this.begin(true); },
        save ? { info: `${this.fmtTime(save.t)}，${realmName(save.level)}，斩妖 ${save.kills}`, onContinue: () => { this.restoreRun(save); this.begin(false); } } : undefined,
        () => hud.showSect(this.meta, 'ov-start', label),
      );
      label();
      const maps = () => hud.renderMaps(this.meta, (id) => { this.meta.map = id; saveMeta(this.meta); this.applyMap(id); maps(); });
      maps();
    }
    this.time.addEvent({ delay: 5000, loop: true, callback: () => { if (this.state === 'play') this.saveRun(); } });
  }

  private resetState(): void {
    this.state = 'ready';
    this.p = { x: 0, y: 0, hp: 100, mhp: 100, inv: 0, face: 1, dx: 1, dy: 0, anim: 0, level: 1, xp: 0, next: xpNeed(1) };
    this.t = this.stop = this.kills = this.ult = this.ultUses = this.pending = this.insight = this.spawnAcc = this.bosses = this.revives = this.bossKills = this.clearBonus = this.lavaT = 0;
    this.cleared = false;
    this.meta = loadMeta();
    this.rerolls = 3;
    this.eliteT = 50;
    this.bossT = 180;
    this.swordStormT = 6;
    this.enemies = []; this.hazards = []; this.bullets = []; this.projs = []; this.gems = []; this.items = []; this.parts = []; this.nums = []; this.fx = [];
    this.skills = []; this.passives = new Map(); this.numPool = []; this.duals = new Set();
  }

  // ---------------------------------------------------------------- run save (local)
  private saveRun(): void {
    if (this.state === 'over' || this.state === 'ready') return;
    const p = this.p;
    const save: RunSave = {
      t: this.t, kills: this.kills, ult: this.ult, ultUses: this.ultUses, rerolls: this.rerolls, insight: this.insight,
      eliteT: this.eliteT, bossT: this.bossT, bosses: this.bosses, revives: this.revives, bossKills: this.bossKills, map: this.map.id, cleared: this.cleared, hp: p.hp, level: p.level, xp: p.xp,
      skills: this.skills.map((s) => [s.id, s.l]), passives: [...this.passives],
    };
    try { localStorage.setItem(RUN_KEY, JSON.stringify(save)); } catch { /* storage unavailable */ }
  }

  private loadRun(): RunSave | null {
    try {
      const s = JSON.parse(localStorage.getItem(RUN_KEY) || 'null') as RunSave | null;
      return s && Array.isArray(s.skills) && s.skills.length ? s : null;
    } catch { return null; }
  }

  private clearRun(): void {
    try { localStorage.removeItem(RUN_KEY); } catch { /* storage unavailable */ }
  }

  private restoreRun(s: RunSave): void {
    Object.assign(this, { t: s.t, kills: s.kills, ult: s.ult, ultUses: s.ultUses, rerolls: s.rerolls, insight: s.insight, eliteT: s.eliteT, bossT: s.bossT, bosses: s.bosses, revives: s.revives ?? 0, bossKills: s.bossKills ?? 0, cleared: s.cleared ?? false });
    this.applyMap(s.map ?? 'qingyun');
    this.skills = [];
    for (const [id, l] of s.skills) if (SKILLS[id]) { this.addSkill(id); this.skills[this.skills.length - 1].l = l; }
    this.passives = new Map(s.passives.filter(([id]) => PASSIVES[id]));
    this.p.level = s.level;
    this.p.next = xpNeed(s.level);
    this.p.xp = s.xp;
    this.recalc(true);
    this.p.hp = Math.min(this.p.mhp, Math.max(1, s.hp));
  }

  private applyMap(id: string): void {
    const m = mapById(id);
    this.map = m;
    this.bg.setTexture('tile-' + m.id);
    this.cameras.main.setBackgroundColor(m.bg);
    for (const c of this.clouds) c.img.setTint(m.cloud[0]).setAlpha(m.cloud[1]);
    for (const img of this.props.values()) if (img) this.pool.put(img.setOrigin(0.5));
    this.props.clear();
  }

  private begin(fresh: boolean): void {
    if (fresh) {
      const m = this.meta;
      this.skills = [];
      this.addSkill(m.start);
      this.rerolls = 3 + lv(m, 'reroll');
      this.revives = lv(m, 'revive');
      this.recalc(true);
      this.p.hp = this.p.mhp;
      this.shieldN = this.S.shieldMax;
    }
    if (DEBUG) {
      const dm = new URLSearchParams(location.search).get('map');
      if (dm) this.applyMap(dm);
      this.t = Number(new URLSearchParams(location.search).get('t') || 0);
      this.bossT = 180 - (this.t % 180);
      this.bosses = Math.floor(this.t / 180);
    }
    this.state = 'play';
    clearInput();
    playMusic(this.enemies.some((e) => e.boss && !e.dead) ? 'boss' : this.map.id);
    duckMusic(false);
    hud.show(true);
    hud.boss(false);
    this.refreshInventory();
  }

  private fitCamera(): void {
    const cam = this.cameras.main;
    const w = this.scale.width, h = this.scale.height;
    cam.setSize(w, h);
    cam.setZoom(Math.max(1, Math.round(Math.min(w, h) / 210)));
  }

  private bestText(): string {
    try {
      const b = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
      if (b) return `最佳记录：${this.fmtTime(b.time)}，${b.realm}，斩妖 ${b.kills}`;
    } catch { /* storage unavailable */ }
    return '';
  }

  private fmtTime(t: number): string {
    t = Math.floor(t);
    return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  }

  // ---------------------------------------------------------------- main loop
  update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 1 / 30);
    const v = this.cameras.main.worldView;
    const bx = Math.floor(v.x) - 32, by = Math.floor(v.y) - 32;
    this.bg.setPosition(bx, by).setSize(Math.ceil(v.width) + 64, Math.ceil(v.height) + 64);
    this.bg.tilePositionX = bx;
    this.bg.tilePositionY = by;

    if (this.state === 'play') {
      if (this.stop > 0) this.stop -= dt;
      else this.sim(dt);
      hud.update({ hp: this.p.hp, mhp: this.p.mhp, xp: this.p.xp, next: this.p.next, realm: realmName(this.p.level), time: this.t, kills: this.kills, ult: this.ult / this.ultNeed() });
      if (this.pending > 0 && this.state === 'play') this.openLevelUp();
    }
    this.scenery(dt);
    this.draw(this.state === 'play' && this.stop <= 0 ? dt : 0);
  }

  private sim(dt: number): void {
    this.t += dt;
    const p = this.p;
    const inp = readInput();
    const sp = 76 * this.S.spd;
    p.x += inp.x * sp * dt;
    p.y += inp.y * sp * dt;
    if (inp.x || inp.y) {
      p.dx = inp.x; p.dy = inp.y;
      p.anim += dt * 8;
      if (Math.abs(inp.x) > 0.1) p.face = inp.x < 0 ? -1 : 1;
    }
    p.inv -= dt;
    p.hp = Math.min(p.mhp, p.hp + this.S.regen * dt);
    this.stealT -= dt;
    if (this.stealT <= 0) { this.stealT = 1; this.stealAcc = 0; }
    if (this.shieldN < this.S.shieldMax) {
      this.shieldT -= dt;
      if (this.shieldT <= 0) { this.shieldN++; this.shieldT = this.S.shieldCd; }
    } else this.shieldT = this.S.shieldCd;
    this.pImg.setPosition(Math.round(p.x), Math.round(p.y)).setFlipX(p.face < 0).setTexture('hero' + (Math.floor(p.anim) % 2)).setDepth(p.y + 8);
    this.pImg.setAlpha(p.inv > 0 && Math.floor(this.t * 20) % 2 ? 0.4 : 1);
    this.pShadow.setPosition(Math.round(p.x), Math.round(p.y) + 8);

    this.spawner(dt);
    this.buildGrid();
    this.updateEnemies(dt);
    this.updateSkills(dt);
    this.updateProjs(dt);
    this.updatePickups(dt);
    this.cleanup();
  }

  // ---------------------------------------------------------------- spawning
  private hpMul(): number { return (1 + this.t / 45 + (this.t / 150) ** 2.2) * this.map.tier; }

  private spawner(dt: number): void {
    const t = this.t;
    const target = Math.min(MAX_ENEMIES, 10 + t * 0.7);
    this.spawnAcc += dt * Math.min(45, 1.2 + t / 12);
    while (this.spawnAcc >= 1) {
      this.spawnAcc--;
      if (this.enemies.length < target) this.spawn(this.pickType());
    }
    this.eliteT -= dt;
    if (this.eliteT <= 0) { this.eliteT = 60; this.spawn(this.pickType(), 1); }
    this.bossT -= dt;
    if (this.bossT <= 0) {
      this.bossT = 180;
      const def = BOSSES.find((b) => b.id === this.map.bosses[this.bosses % this.map.bosses.length])!;
      const guard = this.bosses === 2 && !this.cleared;
      const e = this.spawn(def.id, 2, undefined, undefined, guard ? 2.2 : 1);
      if (guard) { e.guardian = true; e.def = { ...e.def, name: `镇守·${def.name}` }; }
      playMusic('boss');
      hud.banner(guard ? `${this.map.name}镇守 ${def.name} 现身` : `${def.name} 现身`, '#ff4d5e', 2600);
      hud.toast(`${def.tip}。${resistText(def.resist)}`, 5000);
      sfx('boss');
      this.cameras.main.shake(400, 0.01);
    }
    // swarm ring every 50s
    if (Math.floor((t - dt) / 50) !== Math.floor(t / 50) && t > 20) {
      const n = Math.min(60, 18 + Math.floor(t / 15));
      const type = this.pickType();
      for (let i = 0; i < n; i++) this.spawn(type, 0, (i / n) * TAU);
    }
  }

  private pickType(): string {
    const list = Object.entries(this.map.roster).filter(([k, [from]]) => ENEMIES[k] && this.t >= from);
    let sum = list.reduce((s, [, [, w]]) => s + w, 0) * R();
    for (const [k, [, w]] of list) if ((sum -= w) <= 0) return k;
    return list[0]?.[0] ?? 'wolf';
  }

  private spawn(key: string, kind = 0, ang = R() * TAU, at?: { x: number; y: number }, hpScale = 1): Enemy {
    const bossDef = kind === 2 ? BOSSES.find((b) => b.id === key)! : undefined;
    const d: EnemyDef = bossDef
      ? { name: bossDef.name, sprite: bossDef.sprite, hp: bossDef.hp, spd: bossDef.spd, dmg: bossDef.dmg, xp: 80, r: bossDef.r, color: bossDef.color, from: 1e9, weight: 0 }
      : ENEMIES[key];
    const v = this.cameras.main.worldView;
    const dist = Math.hypot(v.width, v.height) / 2 + 14 + R() * 16;
    const elite = kind === 1, boss = kind === 2;
    if (boss) this.bosses++;
    const hm = this.hpMul() * hpScale * (elite ? 14 : boss ? 1 + Math.floor((this.bosses - 1) / BOSSES.length) * 1.5 : 1);
    const scale = elite ? 1.7 : 1;
    const img = this.pool.get(d.sprite + '0').setScale(scale);
    if (elite) img.setTint(0xffe0a0);
    const sz = size(SPRITES[d.sprite][0]);
    const shadow = this.pool.get('shadow0').setDepth(-5000).setScale(scale * (boss ? 2.4 : d.r / 4));
    const e: Enemy = {
      def: d, img, x: at ? at.x : this.p.x + Math.cos(ang) * dist, y: at ? at.y : this.p.y + Math.sin(ang) * dist,
      hp: d.hp * hm, mhp: d.hp * hm, spd: d.spd * (1 + Math.min(0.35, this.t / 1500)) * (0.9 + R() * 0.2) * (elite ? 0.9 : 1),
      dmg: d.dmg * (1 + this.t / 200) * (elite ? 1.8 : 1), xp: d.xp * (elite ? 12 : 1), r: d.r * scale, hh: (sz.h * scale) / 2,
      kx: 0, ky: 0, flash: 0, tinted: elite, dead: false, elite, boss, ph: R() * TAU, an: R() * 2, orbitCd: 0,
      st: 0, stT: 3, cdx: 0, cdy: 0, scale, shadow,
      resist: { ...(bossDef?.resist ?? {}) }, affixes: [], shield: 0, bossDef, atkT: 2 + R() * 2, armorT: 0, age: 0,
      enraged: false, cloned: false, berserk: false, poolT: 0,
    };
    if (elite) this.giveAffixes(e);
    this.enemies.push(e);
    return e;
  }

  private giveAffixes(e: Enemy): void {
    const n = this.t < 300 ? 1 : this.t < 720 ? 2 : 3;
    const keys = Object.keys(AFFIXES).sort(() => R() - 0.5).slice(0, n);
    e.affixes = keys;
    if (keys.includes('shield')) e.shield = e.mhp * 0.6;
    if (keys.includes('swift')) e.spd *= 1.5;
    let ward = '';
    if (keys.includes('ward')) {
      const s = SCHOOL_ORDER[(R() * SCHOOL_ORDER.length) | 0];
      e.resist[s] = 0.2;
      ward = `·抗${SCHOOLS[s].name.slice(0, 1)}`;
    }
    const txt = keys.filter((k) => k !== 'ward').map((k) => AFFIXES[k].name).join('·') + ward;
    e.label = this.add.text(0, 0, txt.replace(/^·/, ''), { fontFamily: 'system-ui, sans-serif', fontSize: '8px', color: '#ffe14a', stroke: '#000000', strokeThickness: 2 })
      .setOrigin(0.5, 1).setResolution(6).setDepth(1e6 - 1);
  }

  // ---------------------------------------------------------------- enemies
  private key(cx: number, cy: number): number { return (cx + 32768) * 65536 + (cy + 32768); }

  private buildGrid(): void {
    this.grid.clear();
    for (const e of this.enemies) {
      if (e.dead) continue;
      const k = this.key(Math.floor(e.x / 24), Math.floor(e.y / 24));
      let a = this.grid.get(k);
      if (!a) this.grid.set(k, (a = []));
      a.push(e);
    }
  }

  private query(x: number, y: number, r: number, cb: (e: Enemy) => void): void {
    const m = r + 12;
    const x0 = Math.floor((x - m) / 24), x1 = Math.floor((x + m) / 24), y0 = Math.floor((y - m) / 24), y1 = Math.floor((y + m) / 24);
    for (let cx = x0; cx <= x1; cx++)
      for (let cy = y0; cy <= y1; cy++) {
        const a = this.grid.get(this.key(cx, cy));
        if (!a) continue;
        for (const e of a) {
          if (e.dead) continue;
          const dx = e.x - x, dy = e.y - y, rr = r + e.r;
          if (dx * dx + dy * dy <= rr * rr) cb(e);
        }
      }
  }

  private nearest(x: number, y: number, maxR: number, skip?: Set<Enemy>): Enemy | null {
    let best: Enemy | null = null, bd = maxR * maxR;
    for (const e of this.enemies) {
      if (e.dead || skip?.has(e)) continue;
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  private randomVisible(): Enemy | null {
    const v = this.cameras.main.worldView;
    for (let i = 0; i < 16 && this.enemies.length; i++) {
      const e = this.enemies[(R() * this.enemies.length) | 0];
      if (!e.dead && v.contains(e.x, e.y)) return e;
    }
    return this.nearest(this.p.x, this.p.y, 200);
  }

  private updateEnemies(dt: number): void {
    const p = this.p;
    const v = this.cameras.main.worldView;
    const far = Math.hypot(v.width, v.height) * 0.85;
    const dec = Math.exp(-dt * 9);
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = p.x - e.x, dy = p.y - e.y, l = Math.hypot(dx, dy) || 1;
      let vx = (dx / l) * e.spd, vy = (dy / l) * e.spd;
      if (e.def.wobble) {
        e.ph += dt * 6;
        const w = Math.sin(e.ph) * 22;
        vx += (-dy / l) * w;
        vy += (dx / l) * w;
      }
      if (e.berserk) { vx *= 1.8; vy *= 1.8; }
      if (e.boss) [vx, vy] = this.bossAI(e, dt, dx / l, dy / l, l, vx, vy);
      else if (e.def.ranged) {
        e.atkT -= dt;
        if (e.atkT <= 0 && l < 120) {
          e.atkT = 4.5 + R() * 2;
          if (this.bullets.filter((b) => b.tex === 'ebolt').length < 10) this.shoot(e.x, e.y, Math.atan2(dy, dx), 44, e.dmg * 0.6, 'ebolt');
        }
      }
      e.x += (vx + e.kx) * dt;
      e.y += (vy + e.ky) * dt;
      e.kx *= dec;
      e.ky *= dec;
      e.flash -= dt;
      e.orbitCd -= dt;
      e.an += dt * (e.spd / 10);
      if (l > far && !e.boss) {
        e.x = p.x + (dx / l) * far * 0.9;
        e.y = p.y + (dy / l) * far * 0.9;
      }
      if (l < e.r + 5) this.hurtPlayer(e.dmg);

      const flash = e.flash > 0 || (e.boss && e.st === 1 && Math.floor(this.t * 16) % 2 === 0);
      const armored = e.bossDef?.id === 'stoneGeneral' && e.armorT <= 0;
      if (flash) { e.img.setTintFill(0xffffff); e.tinted = true; }
      else if (e.elite || armored || e.berserk) { e.img.setTint(e.berserk ? 0xff9090 : armored ? 0xb0c0d8 : 0xffe0a0); e.tinted = true; }
      else if (e.tinted) { e.img.clearTint(); e.tinted = false; }
      e.img.setTexture(e.def.sprite + (Math.floor(e.an) % 2)).setPosition(Math.round(e.x), Math.round(e.y)).setFlipX(dx < 0).setDepth(e.y);
      e.shadow.setPosition(Math.round(e.x), Math.round(e.y + e.hh - 1));
      e.label?.setPosition(Math.round(e.x), Math.round(e.y - e.hh - 2));
    }
    // separation inside each grid cell
    for (const a of this.grid.values()) {
      const n = Math.min(a.length, 14);
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) {
          const A = a[i], B = a[j];
          let dx = B.x - A.x, dy = B.y - A.y;
          const d2 = dx * dx + dy * dy, rr = A.r + B.r;
          if (d2 < rr * rr && d2 > 0.01) {
            const d = Math.sqrt(d2), o = ((rr - d) / d) * 0.25;
            dx *= o; dy *= o;
            if (!A.boss) { A.x -= dx; A.y -= dy; }
            if (!B.boss) { B.x += dx; B.y += dy; }
          }
        }
    }
    const boss = this.enemies.find((e) => e.boss && !e.dead);
    if (boss) {
      const st = boss.bossDef!.id === 'stoneGeneral' ? (boss.armorT > 0 ? '　破甲！' : '　重甲') : '';
      hud.boss(true, boss.hp / boss.mhp, `${boss.def.name}${boss.enraged ? '（狂怒）' : ''}${st}　${resistText(boss.resist)}`);
    } else hud.boss(false);
    this.updateHazards(dt);
  }

  // ---------------------------------------------------------------- bosses
  private bossAI(e: Enemy, dt: number, nx: number, ny: number, l: number, vx: number, vy: number): [number, number] {
    const p = this.p;
    e.age += dt;
    e.stT -= dt;
    e.armorT -= dt;
    if (!e.enraged && e.age > 100) {
      e.enraged = true;
      e.dmg *= 1.5;
      e.spd *= 1.3;
      hud.banner(`${e.def.name} 狂怒了`, '#ff4d5e', 1800);
    }
    switch (e.bossDef!.id) {
      case 'bloodDemon': {
        if (e.st === 0 && e.stT <= 0) { e.st = 1; e.stT = 0.8; }
        else if (e.st === 1) {
          vx = vy = 0;
          if (e.stT <= 0) { e.st = 2; e.stT = 0.6; e.cdx = nx; e.cdy = ny; sfx('dash'); this.cameras.main.shake(150, 0.004); }
        } else if (e.st === 2) {
          vx = e.cdx * 160; vy = e.cdy * 160;
          e.poolT -= dt;
          if (e.poolT <= 0) { e.poolT = 0.12; this.hazards.push({ kind: 'pool', x: e.x, y: e.y, r: 14, delay: 0, life: 6, dmg: e.dmg * 0.4, tick: 0 }); }
          if (e.stT <= 0) { e.st = 0; e.stT = 2.2 + R() * 1.5; }
        }
        break;
      }
      case 'fox': {
        if (e.stT <= 0) {
          e.stT = e.enraged ? 1.8 : 2.6;
          const n = 14, off = R() * TAU;
          for (let i = 3; i < n; i++) this.shoot(e.x, e.y, off + (i * TAU) / n, 46, e.dmg * 0.6, 'foxfire');
          sfx('zap');
        }
        if (!e.cloned && e.hp < e.mhp * 0.5) {
          e.cloned = true;
          for (let i = 0; i < 2; i++) {
            const c = this.spawn('wolf', 1, 0, { x: e.x + (i ? 20 : -20), y: e.y }, 0.4);
            c.def = { ...e.def, name: '狐妖分身' };
            c.img.setTexture('fox0').setScale(1);
            c.hh = e.hh;
            c.r = 7;
          }
          hud.toast('九尾妖狐分出了分身');
        }
        if (l < 50) { vx = -vx * 0.5; vy = -vy * 0.5; }
        break;
      }
      case 'roc': {
        if (e.stT <= 0) {
          e.stT = e.enraged ? 1.6 : 2.4;
          const n = e.enraged ? 6 : 4;
          for (let i = 0; i < n; i++) {
            const a = R() * TAU, d = i === 0 ? 0 : 20 + R() * 40;
            this.hazards.push({ kind: 'strike', x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, r: 15, delay: 0.9 + i * 0.12, life: 0, dmg: e.dmg, tick: 0 });
          }
        }
        // circle the player at mid range
        const ang = Math.atan2(-ny, -nx) + dt * 0.8;
        const want = 70;
        vx = (p.x + Math.cos(ang) * want - e.x) * 2;
        vy = (p.y + Math.sin(ang) * want - e.y) * 2;
        const sp = Math.hypot(vx, vy), mx = e.spd * 1.5;
        if (sp > mx) { vx *= mx / sp; vy *= mx / sp; }
        break;
      }
      case 'stoneGeneral': {
        if (e.st === 0 && e.stT <= 0) {
          e.st = 1;
          e.stT = 1.3;
          this.hazards.push({ kind: 'slam', x: e.x, y: e.y, r: 62, delay: 1.3, life: 0, dmg: e.dmg * 1.4, tick: 0, follow: e });
        } else if (e.st === 1) {
          vx = vy = 0;
          if (e.stT <= 0) {
            e.st = 0;
            e.stT = e.enraged ? 4 : 5.5;
            e.armorT = 4;
            this.cameras.main.shake(300, 0.012);
            this.fx.push({ kind: 'ring', x: e.x, y: e.y, r: 62, life: 0.4, ml: 0.4, color: 0xc0c8d6 });
            hud.toast('石魔将破甲了，快输出！', 1800);
          }
        }
        break;
      }
    }
    return [vx, vy];
  }

  private shoot(x: number, y: number, ang: number, speed: number, dmg: number, tex: 'ebolt' | 'foxfire'): void {
    const img = this.pool.get(tex + '0').setDepth(1e5 - 1).setScale(1.4);
    this.bullets.push({ img, x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, life: 5, dmg, tex });
  }

  private updateHazards(dt: number): void {
    const p = this.p;
    for (const h of this.hazards) {
      if (h.d0 === undefined) h.d0 = h.delay;
      if (h.follow && !h.follow.dead && h.delay > 0) { h.x = h.follow.x; h.y = h.follow.y; }
      const inside = (h.x - p.x) ** 2 + ((h.y - p.y) * 1.25) ** 2 < h.r * h.r;
      if (h.delay > 0) {
        h.delay -= dt;
        if (h.delay <= 0 && h.kind !== 'pool') {
          if (inside) this.hurtPlayer(h.dmg);
          if (h.kind === 'strike') {
            const pts: number[][] = [];
            let cx = h.x;
            for (let yy = h.y - 90; yy < h.y; yy += 10) { pts.push([cx, yy]); cx += (R() - 0.5) * 10; }
            pts.push([h.x, h.y]);
            this.fx.push({ kind: 'strike', x: h.x, y: h.y, r: h.r, life: 0.2, ml: 0.2, color: 0x8ad8ff, pts });
            sfx('strike');
          } else sfx('boom');
          h.life = -1;
        }
      } else if (h.kind === 'pool') {
        h.life -= dt;
        h.tick -= dt;
        if (inside && h.tick <= 0) { h.tick = 0.5; this.hurtPlayer(h.dmg); }
      }
    }
    this.hazards = this.hazards.filter((h) => h.delay > 0 || h.life > 0);

    for (const b of this.bullets) {
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.img.setPosition(Math.round(b.x), Math.round(b.y));
      if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < 25) { this.hurtPlayer(b.dmg); b.life = 0; }
      if (b.life <= 0) this.pool.put(b.img);
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);
  }

  // ---------------------------------------------------------------- damage
  private hurt(e: Enemy, base: number, src: Src): void {
    if (e.dead) return;
    const S = this.S;
    let m = S.might, rm = 1;
    for (const t of src.tags) { m *= S.school[t]; rm *= e.resist[t] ?? 1; }
    if (e.bossDef?.id === 'stoneGeneral' && e.armorT <= 0) rm *= 0.2;
    const crit = R() < S.crit;
    let d = Math.max(1, Math.round(base * m * rm * (0.9 + R() * 0.2) * (crit ? S.critM : 1)));
    let col = crit ? 0xffe14a : rm > 1.01 ? 0xff8a3d : rm < 0.99 ? 0xa0a8b8 : 0xffffff;
    if (e.shield > 0) {
      e.shield -= d;
      d = Math.max(1, Math.round(d * 0.3));
      col = 0x8ad8ff;
      if (e.shield <= 0) { e.label?.setText(e.label.text.replace('护盾', '盾破')); this.burst(e.x, e.y, 0x8ad8ff, 16, 80); }
    }
    e.hp -= d;
    if (e.affixes.includes('berserk') && !e.berserk && e.hp < e.mhp * 0.5) { e.berserk = true; e.dmg *= 1.5; }
    e.flash = 0.08;
    if (!e.boss && src.kb) {
      const dx = e.x - src.x, dy = e.y - src.y, l = Math.hypot(dx, dy) || 1, f = (src.kb * 60) / (e.elite ? 3 : 1);
      e.kx += (dx / l) * f;
      e.ky += (dy / l) * f;
    }
    this.number(e.x + (R() - 0.5) * 6, e.y - e.hh - 2, d, col, crit);
    sfx(crit ? 'crit' : 'hit');
    if (!src.noProc) {
      if (crit && this.tier.thunder >= 3) this.strike(e.x, e.y, 14, base * 0.6);
      else if (src.tags.includes('sword') && this.duals.has('thunderSword') && R() < 0.15) this.strike(e.x, e.y, 12, base * 0.8);
    }
    if (e.hp <= 0) this.kill(e, src);
  }

  private kill(e: Enemy, src: Src): void {
    e.dead = true;
    this.kills++;
    this.ult = Math.min(this.ultNeed(), this.ult + (e.boss ? 40 : e.elite ? 8 : 1));
    this.burst(e.x, e.y, hex(e.def.color), e.boss ? 60 : e.elite ? 24 : 7, e.boss ? 120 : 60);
    sfx('die');
    const v = e.xp * (1 + this.t / 300);
    this.dropGem(e.x, e.y, v);
    if (this.S.steal) this.heal(e.elite || e.boss ? 8 * this.S.steal : 0.4 * this.S.steal, 1.5 * this.S.steal);
    this.pillPity++;
    if (e.elite || e.boss) { this.dropItem('chest', e.x, e.y, e.boss); this.dropItem('pill', e.x + 8, e.y); }
    else if (R() < 0.015 * (1 + 0.2 * lv(this.meta, 'pill')) || this.pillPity >= 180) { this.pillPity = 0; this.dropItem('pill', e.x, e.y); }
    else if (R() < 0.0025) this.dropItem('orb', e.x, e.y);
    if (this.tier.fire >= 3 && src.tags.includes('fire') && !src.noProc) this.explode(e.x, e.y, 18, 8 + 2 * this.p.level, true);
    e.label?.destroy();
    if (e.affixes.includes('split')) {
      const key = Object.keys(ENEMIES).find((k) => ENEMIES[k] === e.def) ?? 'wolf';
      for (let i = 0; i < 3; i++) this.spawn(key, 0, 0, { x: e.x + (R() - 0.5) * 16, y: e.y + (R() - 0.5) * 16 }, 3);
    }
    if (e.boss) {
      this.stop = 0.25;
      this.cameras.main.shake(500, 0.015);
      this.cameras.main.flash(300, 255, 220, 160);
      this.hazards = this.hazards.filter((h) => h.kind === 'pool');
      this.bossKills++;
      hud.banner(`斩杀 ${e.def.name}`, '#f0c060');
      if (e.guardian) this.onClear();
      if (!this.enemies.some((o) => o !== e && o.boss && !o.dead)) playMusic(this.map.id);
      sfx('realm');
    } else if (e.elite) {
      this.stop = 0.06;
      this.cameras.main.shake(150, 0.006);
    }
  }

  private hurtPlayer(dmg: number): void {
    const p = this.p;
    if (p.inv > 0 || this.state !== 'play' || DEBUG) return;
    if (this.shieldN > 0) {
      this.shieldN--;
      p.inv = 0.5;
      this.fx.push({ kind: 'flashRing', x: p.x, y: p.y, r: 22, life: 0.3, ml: 0.3, color: 0x8ad8ff });
      sfx('zap');
      return;
    }
    const d = Math.max(1, Math.round((dmg - this.S.armor) * (1 - this.S.dr)));
    p.hp -= d;
    p.inv = 0.6;
    this.stop = 0.05;
    this.cameras.main.shake(140, 0.008);
    sfx('hurt');
    this.number(p.x, p.y - 12, d, 0xff4d5e, false);
    this.burst(p.x, p.y, 0xff4d5e, 8, 50);
    if (this.tier.body >= 3) this.shockwave(p.x, p.y, 40, 10 + 3 * p.level, 3, ['body'], true);
    if (p.hp <= 0) {
      if (this.revives > 0) {
        this.revives--;
        p.hp = p.mhp * 0.6;
        p.inv = 2.5;
        hud.banner('续命 · 浴火重生', '#ff8a9a', 2200);
        sfx('ult');
        this.shockwave(p.x, p.y, 120, 200 + 20 * p.level, 30, ['body'], true);
        for (const b of this.bullets) b.life = 0;
        this.hazards = [];
      } else this.gameOver(false);
    }
  }

  // ---------------------------------------------------------------- effects that deal damage
  private strike(x: number, y: number, r: number, dmg: number): void {
    const pts: number[][] = [];
    let cx = x + (R() - 0.5) * 10;
    for (let yy = y - 90; yy < y; yy += 10) { pts.push([cx, yy]); cx += (R() - 0.5) * 10; }
    pts.push([x, y]);
    this.fx.push({ kind: 'strike', x, y, r, life: 0.2, ml: 0.2, color: 0xc8b0ff, pts });
    this.query(x, y, r, (e) => this.hurt(e, dmg, { tags: ['thunder'], x, y, kb: 0.6, noProc: true }));
    this.burst(x, y, 0xe0d0ff, 6, 60);
    sfx('strike');
  }

  private explode(x: number, y: number, r: number, dmg: number, noProc = false): void {
    this.fx.push({ kind: 'boom', x, y, r, life: 0.3, ml: 0.3, color: 0xff8a3d });
    this.query(x, y, r, (e) => this.hurt(e, dmg, { tags: ['fire'], x, y, kb: 2, noProc }));
    this.burst(x, y, 0xff8a3d, 14, 90);
    this.burst(x, y, 0xfff0a0, 6, 50);
    this.cameras.main.shake(90, 0.003);
    sfx('boom');
    if (this.duals.has('thunderFire') && !noProc) {
      const first = this.nearest(x, y, r + 30);
      if (first) this.chain(first, x, y, 3, dmg * 0.4, true);
    }
  }

  private chain(first: Enemy, x: number, y: number, jumps: number, dmg: number, noProc = false): void {
    const hit = new Set<Enemy>();
    const pts: number[][] = [[x, y]];
    let cur: Enemy | null = first;
    for (let i = 0; i <= jumps && cur; i++) {
      hit.add(cur);
      pts.push([cur.x, cur.y]);
      this.hurt(cur, dmg, { tags: ['thunder'], x: cur.x, y: cur.y, kb: 0.3, noProc });
      const c: Enemy = cur;
      cur = null;
      let bd = 60 * 60;
      this.query(c.x, c.y, 60, (e) => {
        if (hit.has(e)) return;
        const d = (e.x - c.x) ** 2 + (e.y - c.y) ** 2;
        if (d < bd) { bd = d; cur = e; }
      });
    }
    this.fx.push({ kind: 'bolt', x, y, r: 0, life: 0.16, ml: 0.16, color: 0xb48cff, pts });
    sfx('zap');
  }

  private shockwave(x: number, y: number, r: number, dmg: number, kb: number, tags: School[], noProc = false): void {
    this.fx.push({ kind: 'ring', x, y, r, life: 0.3, ml: 0.3, color: 0xf0d080 });
    this.query(x, y, r, (e) => this.hurt(e, dmg, { tags, x, y, kb, noProc }));
  }

  private fireQi(x: number, y: number, ang: number, dmg: number, pierce: number, noProc = false): void {
    const img = this.pool.get('qi0').setRotation(ang);
    this.projs.push({ kind: 'qi', img, x, y, vx: Math.cos(ang) * 230, vy: Math.sin(ang) * 230, life: 0.9, dmg, pierce, hit: new Set(), tags: ['sword'], tx: 0, ty: 0, r: 4, noProc });
  }

  // ---------------------------------------------------------------- skills
  private skillStats(id: string, l: number): Stats { return SKILLS[id].stats(l); }

  private addSkill(id: string): void {
    this.skills.push({ id, l: 1, cd: 0.3, a: 0, orbs: [], tick: 0 });
  }

  private updateSkills(dt: number): void {
    const p = this.p, S = this.S, T = this.tier;
    for (const w of this.skills) {
      const st = this.skillStats(w.id, w.l);
      w.cd -= dt;
      switch (w.id) {
        case 'flyingSword': {
          const n = Math.min(16, (st.cnt ?? 2) + S.multi + (T.sword >= 1 ? 1 : 0));
          while (w.orbs.length < n) w.orbs.push(this.pool.get('sword0'));
          while (w.orbs.length > n) this.pool.put(w.orbs.pop()!);
          w.a += dt * (st.spin ?? 3);
          const r = (st.r ?? 26) * S.area;
          w.orbs.forEach((img, i) => {
            const ang = w.a + (i * TAU) / n;
            const x = p.x + Math.cos(ang) * r, y = p.y + Math.sin(ang) * r * 0.8;
            img.setPosition(Math.round(x), Math.round(y)).setRotation(ang + Math.PI).setDepth(y);
            this.query(x, y, 4, (e) => {
              if (e.orbitCd > 0) return;
              e.orbitCd = 0.3;
              this.hurt(e, st.dmg!, { tags: ['sword'], x: p.x, y: p.y, kb: 1 });
            });
          });
          break;
        }
        case 'swordQi': {
          if (w.cd > 0) break;
          const tg = this.nearest(p.x, p.y, 170);
          if (!tg) break;
          w.cd = st.cd! * S.cd;
          const n = Math.min(20, st.cnt! + S.multi + (T.sword >= 1 ? 1 : 0));
          const a0 = Math.atan2(tg.y - p.y, tg.x - p.x);
          for (let i = 0; i < n; i++) this.fireQi(p.x, p.y, a0 + (i - (n - 1) / 2) * 0.16, st.dmg!, st.pierce!);
          sfx('qi');
          break;
        }
        case 'palmThunder': {
          if (w.cd > 0) break;
          const tg = this.nearest(p.x, p.y, 140);
          if (!tg) break;
          w.cd = st.cd! * S.cd;
          this.chain(tg, p.x, p.y - 4, st.jumps! + (T.thunder >= 1 ? 2 : 0), st.dmg!);
          break;
        }
        case 'thunderTalisman': {
          if (w.cd > 0) break;
          w.cd = st.cd! * S.cd;
          const n = st.cnt! + Math.floor(S.multi / 2);
          for (let i = 0; i < n; i++) {
            const tg = this.randomVisible();
            if (tg) this.time.delayedCall(i * 90, () => this.strike(tg.x, tg.y, st.r! * S.area, st.dmg!));
          }
          break;
        }
        case 'samadhiFire': {
          if (w.cd > 0) break;
          w.cd = st.cd! * S.cd;
          const n = st.cnt! + Math.floor(S.multi / 2);
          for (let i = 0; i < n; i++) {
            const tg = this.randomVisible();
            const tx = tg ? tg.x : p.x + (R() - 0.5) * 120, ty = tg ? tg.y : p.y + (R() - 0.5) * 80;
            const a = Math.atan2(ty - p.y, tx - p.x);
            const img = this.pool.get('fireball0');
            this.projs.push({ kind: 'fire', img, x: p.x, y: p.y, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, life: 3, dmg: st.dmg!, pierce: 0, hit: new Set(), tags: ['fire'], tx, ty, r: st.r! * S.area * S.fireArea });
          }
          break;
        }
        case 'fireLotus': {
          w.tick -= dt;
          w.a += dt;
          if (w.tick > 0) break;
          w.tick = 0.45;
          const r = st.r! * S.area * S.fireArea;
          this.query(p.x, p.y, r, (e) => this.hurt(e, st.dmg!, { tags: ['fire'], x: p.x, y: p.y, kb: 0.2 }));
          break;
        }
        case 'vajraFist': {
          if (w.cd > 0) break;
          if (!this.nearest(p.x, p.y, st.r! * S.area + 10)) break;
          w.cd = st.cd! * S.cd;
          this.shockwave(p.x, p.y, st.r! * S.area, st.dmg!, 2.6, ['body']);
          this.cameras.main.shake(80, 0.004);
          sfx('boom');
          if (this.duals.has('swordBody')) for (let i = 0; i < 8; i++) this.fireQi(p.x, p.y, (i * TAU) / 8, st.dmg! * 0.6, 3, true);
          break;
        }
      }
    }
    if (T.sword >= 3) {
      this.swordStormT -= dt;
      if (this.swordStormT <= 0) {
        this.swordStormT = 6;
        for (let i = 0; i < 24; i++) this.fireQi(p.x, p.y, (i * TAU) / 24, 12 + 2.5 * p.level, 4, true);
        sfx('ult');
      }
    }
  }

  private updateProjs(dt: number): void {
    for (const pr of this.projs) {
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.img.setPosition(Math.round(pr.x), Math.round(pr.y)).setDepth(pr.y + 100);
      if (pr.kind === 'qi') {
        this.query(pr.x, pr.y, pr.r, (e) => {
          if (pr.pierce <= 0 || pr.hit.has(e)) return;
          pr.hit.add(e);
          pr.pierce--;
          this.hurt(e, pr.dmg, { tags: pr.tags, x: pr.x - pr.vx * 0.05, y: pr.y - pr.vy * 0.05, kb: 1, noProc: pr.noProc });
        });
        if (pr.pierce <= 0) pr.life = 0;
      } else {
        pr.img.setRotation(pr.img.rotation + dt * 10);
        if (R() < 0.5) this.particle(pr.x, pr.y, 0xff8a3d, (R() - 0.5) * 20, (R() - 0.5) * 20, 0.3);
        if ((pr.tx - pr.x) ** 2 + (pr.ty - pr.y) ** 2 < 25) { this.explode(pr.tx, pr.ty, pr.r, pr.dmg); pr.life = 0; }
      }
    }
  }

  // ---------------------------------------------------------------- pickups
  private dropGem(x: number, y: number, v: number): void {
    if (this.gems.length > 350) {
      const g = this.gems[(R() * this.gems.length) | 0];
      g.v += v;
      return;
    }
    const tierIdx = v < 3 ? 0 : v < 12 ? 1 : v < 50 ? 2 : 3;
    const img = this.pool.get(`gem${tierIdx}0`).setDepth(-1000);
    this.gems.push({ img, x: x + (R() - 0.5) * 4, y: y + (R() - 0.5) * 4, v, pull: false, sp: 30 });
  }

  private dropItem(kind: Item['kind'], x: number, y: number, big = false): void {
    const img = this.pool.get(`${kind}0`).setDepth(-900);
    if (big) img.setScale(1.5);
    this.items.push({ kind, img, x, y, big });
  }

  private updatePickups(dt: number): void {
    const p = this.p;
    const mr = 24 * this.S.mag;
    for (const g of this.gems) {
      const dx = p.x - g.x, dy = p.y - g.y, d = Math.hypot(dx, dy) || 1;
      if (g.pull || d < mr) {
        g.pull = true;
        g.sp += dt * 520;
        g.x += (dx / d) * Math.min(d, g.sp * dt);
        g.y += (dy / d) * Math.min(d, g.sp * dt);
        if (d < 6) { g.dead = true; this.gainXp(g.v); }
      }
      g.img.setPosition(Math.round(g.x), Math.round(g.y + Math.sin(this.t * 4 + g.x) * 1));
    }
    for (const it of this.items) {
      const dx = p.x - it.x, dy = p.y - it.y, d = Math.hypot(dx, dy) || 1;
      if (d < mr * 0.6) { it.x += (dx / d) * 90 * dt; it.y += (dy / d) * 90 * dt; }
      it.img.setPosition(Math.round(it.x), Math.round(it.y + Math.sin(this.t * 3) * 1.5));
      if (d < 9) { it.dead = true; this.collect(it); }
    }
  }

  private collect(it: Item): void {
    if (it.kind === 'pill') {
      const h = this.p.mhp * 0.3 * (1 + 0.25 * lv(this.meta, 'pill'));
      this.p.hp = Math.min(this.p.mhp, this.p.hp + h);
      this.number(this.p.x, this.p.y - 14, Math.round(h), 0x7fffa0, false);
      hud.toast('服下回春丹，恢复生命');
      sfx('level');
    } else if (it.kind === 'orb') {
      for (const g of this.gems) g.pull = true;
      hud.toast('聚灵珠：吸取全场灵气');
      sfx('chest');
    } else {
      const n = it.big ? 3 : 1;
      const got: string[] = [];
      for (let i = 0; i < n; i++) {
        const opts = this.rollOptions(1, true);
        if (!opts.length) break;
        got.push(this.applyOption(opts[0]));
      }
      this.cameras.main.flash(200, 255, 230, 160);
      this.burst(it.x, it.y, 0xf0c060, 30, 110);
      hud.toast('宝箱：' + got.join('、'));
      sfx('chest');
    }
  }

  private gainXp(v: number): void {
    const p = this.p;
    p.xp += v * this.S.xpMul * (DEBUG ? 5 : 1);
    sfx('pick');
    while (p.xp >= p.next) {
      p.xp -= p.next;
      p.level++;
      p.next = xpNeed(p.level);
      this.pending++;
      p.hp = Math.min(p.mhp, p.hp + p.mhp * 0.04);
      if (p.level % 10 === 0) this.breakthrough();
      else {
        this.fx.push({ kind: 'flashRing', x: p.x, y: p.y, r: 50, life: 0.4, ml: 0.4, color: 0x8affd0 });
        this.query(p.x, p.y, 50, (e) => { if (!e.boss) { const dx = e.x - p.x, dy = e.y - p.y, l = Math.hypot(dx, dy) || 1; e.kx += (dx / l) * 160; e.ky += (dy / l) * 160; } });
        sfx('level');
      }
    }
  }

  private breakthrough(): void {
    const p = this.p;
    const v = this.cameras.main.worldView;
    hud.banner(`突破 · ${majorRealm(p.level)}`, '#f0c060', 2600);
    p.hp = p.mhp;
    this.cameras.main.flash(400, 200, 240, 255);
    this.cameras.main.shake(300, 0.01);
    this.stop = 0.15;
    this.fx.push({ kind: 'flashRing', x: p.x, y: p.y, r: Math.max(v.width, v.height), life: 0.6, ml: 0.6, color: 0xf0c060 });
    for (const e of this.enemies) if (!e.dead && v.contains(e.x, e.y)) this.hurt(e, 30 + 10 * p.level, { tags: [], x: p.x, y: p.y, kb: 3, noProc: true });
    sfx('realm');
  }

  // ---------------------------------------------------------------- ultimate
  private ultNeed(): number { return Math.min(320, 100 + 25 * this.ultUses); }

  private castUlt(): void {
    if (this.state !== 'play' || this.ult < this.ultNeed()) return;
    this.ult = 0;
    this.ultUses++;
    const p = this.p;
    hud.banner('神通 · 万剑归宗', '#4fd6e0', 1600);
    this.cameras.main.flash(250, 160, 240, 255);
    sfx('ult');
    const dmg = 30 + 8 * p.level;
    for (let i = 0; i < 40; i++) {
      this.time.delayedCall(i * 22, () => {
        if (this.state === 'over') return;
        const tg = this.randomVisible();
        const v = this.cameras.main.worldView;
        const tx = tg ? tg.x : v.x + R() * v.width, ty = tg ? tg.y : v.y + R() * v.height;
        const img = this.pool.get('sword0').setRotation(Math.PI).setScale(2).setDepth(1e5).setPosition(tx, ty - 80);
        this.tweens.add({
          targets: img, y: ty, duration: 120, ease: 'Quad.easeIn',
          onComplete: () => {
            this.pool.put(img);
            this.fx.push({ kind: 'ring', x: tx, y: ty, r: 16, life: 0.2, ml: 0.2, color: 0x4fd6e0 });
            this.burst(tx, ty, 0x4fd6e0, 6, 70);
            this.query(tx, ty, 16, (e) => this.hurt(e, dmg, { tags: ['sword'], x: tx, y: ty, kb: 2, noProc: true }));
            this.cameras.main.shake(40, 0.003);
          },
        });
      });
    }
  }

  // ---------------------------------------------------------------- level up & build
  private rollOptions(n: number, ownedOnly = false): { kind: 'skill' | 'passive' | 'insight'; id: string }[] {
    const owned = new Set<School>();
    for (const s of this.skills) SKILLS[s.id].tags.forEach((t) => owned.add(t));
    for (const id of this.passives.keys()) PASSIVES[id].tags.forEach((t) => owned.add(t));
    const syn = (tags: School[]) => (tags.some((t) => owned.has(t)) ? 1.6 : 1);
    const pool: { kind: 'skill' | 'passive'; id: string; w: number }[] = [];
    for (const id of Object.keys(SKILLS)) {
      const have = this.skills.some((s) => s.id === id);
      if (have) pool.push({ kind: 'skill', id, w: 2 });
      else if (!ownedOnly && this.skills.length < MAX_SKILLS) pool.push({ kind: 'skill', id, w: 3 * syn(SKILLS[id].tags) });
    }
    for (const id of Object.keys(PASSIVES)) {
      if (this.passives.has(id)) pool.push({ kind: 'passive', id, w: 1.5 });
      else if (!ownedOnly && this.passives.size < MAX_PASSIVES) pool.push({ kind: 'passive', id, w: 2 * syn(PASSIVES[id].tags) });
    }
    const out: { kind: 'skill' | 'passive' | 'insight'; id: string }[] = [];
    while (out.length < n && pool.length) {
      let r = pool.reduce((s, o) => s + o.w, 0) * R();
      const i = pool.findIndex((o) => (r -= o.w) <= 0);
      const [o] = pool.splice(i < 0 ? 0 : i, 1);
      out.push({ kind: o.kind, id: o.id });
    }
    if (!out.length) out.push({ kind: 'insight', id: 'insight' });
    return out;
  }

  private synergyHint(tags: School[]): { text: string; strong: boolean } | undefined {
    if (!tags.length) return undefined;
    const after = { ...this.tier };
    const msgs: string[] = [];
    for (const t of tags) {
      const n = this.counts[t] + 1;
      const i = TIER_AT.indexOf(n);
      if (i >= 0) { msgs.push(`${SCHOOLS[t].name}共鸣 ${n}：${SCHOOLS[t].tiers[i]}`); after[t] = i + 1; }
    }
    for (const d of DUALS) if (!this.duals.has(d.id) && after[d.need[0]] >= 1 && after[d.need[1]] >= 1) msgs.push(`双修·${d.name}：${d.desc}`);
    if (msgs.length) return { text: '选它会激活 ' + msgs.join('；'), strong: true };
    const prog = tags.map((t) => {
      const n = this.counts[t] + 1, next = TIER_AT.find((x) => x > n);
      return next ? `${SCHOOLS[t].name} ${n}/${next}` : `${SCHOOLS[t].name} ${n}`;
    });
    return { text: `流派进度 ${prog.join('，')}`, strong: false };
  }

  private describe(o: { kind: 'skill' | 'passive' | 'insight'; id: string }): CardOption {
    if (o.kind === 'insight') return { icon: 'insight', name: '悟道', tags: [], level: `第 ${this.insight + 1} 次`, isNew: false, desc: '所有伤害 +3%，可无限叠加' };
    if (o.kind === 'skill') {
      const def = SKILLS[o.id];
      const cur = this.skills.find((s) => s.id === o.id);
      if (!cur) {
        const s = def.stats(1);
        return { icon: o.id, name: def.name, tags: def.tags, level: '新功法', isNew: true, hint: this.synergyHint(def.tags), desc: `${def.desc}。伤害 ${Math.round(s.dmg!)}${s.cd ? `，冷却 ${s.cd.toFixed(1)}s` : ''}` };
      }
      const a = def.stats(cur.l), b = def.stats(cur.l + 1);
      const fmt = (k: StatKey, v: number) => (k === 'cd' ? v.toFixed(2) + 's' : String(Math.round(v)));
      const diffs = (Object.keys(STAT_LABEL) as StatKey[])
        .filter((k) => a[k] !== undefined && fmt(k, a[k]!) !== fmt(k, b[k]!))
        .map((k) => `${STAT_LABEL[k]} ${fmt(k, a[k]!)} → ${fmt(k, b[k]!)}`);
      return { icon: o.id, name: def.name, tags: def.tags, level: `Lv ${cur.l} → ${cur.l + 1}`, isNew: false, desc: diffs.join('，') };
    }
    const def = PASSIVES[o.id];
    const l = this.passives.get(o.id) ?? 0;
    return { icon: o.id, name: def.name, tags: def.tags, level: l ? `Lv ${l} → ${l + 1}` : '新心法', isNew: !l, desc: def.desc(l + 1), hint: l ? undefined : this.synergyHint(def.tags) };
  }

  private applyOption(o: { kind: 'skill' | 'passive' | 'insight'; id: string }): string {
    let label: string;
    if (o.kind === 'insight') { this.insight++; label = '悟道'; }
    else if (o.kind === 'skill') {
      const cur = this.skills.find((s) => s.id === o.id);
      if (cur) cur.l++;
      else this.addSkill(o.id);
      label = `${SKILLS[o.id].name} Lv${cur ? cur.l : 1}`;
    } else {
      const l = (this.passives.get(o.id) ?? 0) + 1;
      this.passives.set(o.id, l);
      label = `${PASSIVES[o.id].name} Lv${l}`;
    }
    this.recalc();
    this.refreshInventory();
    return label;
  }

  private openLevelUp(): void {
    this.state = 'menu';
    clearInput();
    let opts = this.rollOptions(3);
    const show = () =>
      hud.showLevelUp(
        `境界提升 · ${realmName(this.p.level - this.pending + 1)}`,
        opts.map((o) => this.describe(o)),
        this.rerolls,
        this.counts,
        [...this.duals].map((id) => DUALS.find((d) => d.id === id)!.name),
        (i) => {
          sfx('click');
          this.applyOption(opts[i]);
          this.pending--;
          this.state = 'play';
          this.saveRun();
        },
        () => {
          if (this.rerolls <= 0) return;
          this.rerolls--;
          sfx('click');
          opts = this.rollOptions(3);
          show();
        },
      );
    show();
  }

  private recalc(silent = false): void {
    const P = (id: string) => this.passives.get(id) ?? 0;
    const counts: Record<School, number> = { sword: 0, thunder: 0, fire: 0, body: 0, array: 0 };
    for (const s of this.skills) for (const t of SKILLS[s.id].tags) counts[t]++;
    for (const id of this.passives.keys()) for (const t of PASSIVES[id].tags) counts[t]++;
    const tier = {} as Tiers;
    for (const s of SCHOOL_ORDER) tier[s] = TIER_AT.filter((n) => counts[s] >= n).length;
    const duals = new Set(DUALS.filter((d) => tier[d.need[0]] >= 1 && tier[d.need[1]] >= 1).map((d) => d.id));

    if (!silent) {
      const msgs: string[] = [];
      for (const s of SCHOOL_ORDER) if (tier[s] > this.tier[s]) msgs.push(`${SCHOOLS[s].name}共鸣 ${TIER_AT[tier[s] - 1]}：${SCHOOLS[s].tiers[tier[s] - 1]}`);
      for (const d of DUALS) if (duals.has(d.id) && !this.duals.has(d.id)) msgs.push(`双修·${d.name}：${d.desc}`);
      if (msgs.length) { hud.toast(msgs.join('　'), 3600); sfx('chest'); }
    }
    this.counts = counts;
    this.tier = tier;
    this.duals = duals;

    const S = this.S;
    S.might = (1 + 0.1 * P('swordHeart')) * (1 + 0.03 * this.insight);
    S.crit = 0.05 + 0.06 * P('thunderRoot') + (tier.thunder >= 2 ? 0.1 : 0);
    S.critM = 1.8 + 0.1 * P('thunderRoot');
    S.area = (1 + 0.1 * P('fireHeart')) * (tier.array >= 3 ? 1.15 : 1);
    S.spd = 1 + Math.min(1, 0.08 * P('windStep'));
    S.mag = (1 + 0.3 * P('gatherQi')) * (tier.array >= 2 ? 1.5 : 1);
    S.xpMul = 1 + 0.05 * P('gatherQi');
    S.cd = Math.max(0.3, 0.92 ** P('cycle')) * (tier.array >= 1 ? 0.9 : 1) * (tier.array >= 3 ? 0.85 : 1);
    S.multi = P('splitLight');
    S.armor = tier.body >= 2 ? 3 : 0;
    S.regen = 0.4 * P('immortalBody');
    S.fireArea = tier.fire >= 1 ? 1.2 : 1;
    S.school = { sword: tier.sword >= 2 ? 1.25 : 1, thunder: tier.thunder >= 2 ? 1.25 : 1, fire: tier.fire >= 2 ? 1.3 : 1, body: 1, array: 1 };
    const M = (id: string) => lv(this.meta, id);
    S.might *= 1 + 0.06 * M('might');
    S.spd *= 1 + 0.04 * M('spd');
    S.mag *= 1 + 0.2 * M('mag');
    S.xpMul *= 1 + 0.08 * M('xp');
    S.armor += M('armor');
    S.regen += 0.4 * M('regen') + 0.3 * P('turtle') + (tier.body >= 1 ? 0.5 : 0);
    S.dr = Math.min(0.3, 0.06 * P('turtle'));
    S.steal = P('bloodRiver');
    S.shieldMax = Math.ceil(P('gangQi') / 2) + M('guard');
    S.shieldCd = P('gangQi') ? Math.max(4, 10 - 1.2 * P('gangQi')) : 12;
    const mhp = Math.round((100 + 25 * P('immortalBody')) * (tier.body >= 1 ? 1.2 : 1) * (1 + 0.1 * M('body')));
    this.p.hp += Math.max(0, mhp - this.p.mhp);
    this.p.mhp = mhp;
    this.p.hp = Math.min(this.p.hp, mhp);
  }

  private buildLists(): { skills: BuildItem[]; passives: BuildItem[] } {
    return {
      skills: this.skills.map((s) => ({ id: s.id, name: SKILLS[s.id].name, level: s.l })),
      passives: [...this.passives].map(([id, l]) => ({ id, name: PASSIVES[id].name, level: l })),
    };
  }

  private refreshInventory(): void {
    const b = this.buildLists();
    hud.inventory([...b.skills, ...b.passives]);
  }

  private togglePause(): void {
    if (this.state === 'play') {
      this.saveRun();
      this.state = 'pause';
      duckMusic(true);
      clearInput();
      const b = this.buildLists();
      hud.showPause(b.skills, b.passives, this.counts, [...this.duals].map((id) => DUALS.find((d) => d.id === id)!.name),
        () => { this.state = 'play'; duckMusic(false); },
        () => this.gameOver(true));
    } else if (this.state === 'pause') {
      hud.hidePause();
      this.state = 'play';
      duckMusic(false);
    }
  }

  private onClear(): void {
    this.cleared = true;
    this.clearBonus = Math.round(150 * this.map.tier);
    const first = !this.meta.cleared.includes(this.map.id);
    if (first && !DEBUG) { this.meta.cleared.push(this.map.id); saveMeta(this.meta); }
    const next = MAPS.find((m) => m.need === this.map.id);
    const show = () => {
      if (this.state !== 'play') { this.time.delayedCall(500, show); return; }
      this.state = 'menu';
      clearInput();
      hud.showClear(this.map.name, first && next ? next.name : '', this.clearBonus,
        () => { this.state = 'play'; },
        () => this.gameOver(true));
    };
    this.time.delayedCall(1800, show);
  }

  private gameOver(quit: boolean): void {
    this.state = 'over';
    this.clearRun();
    playMusic(null);
    if (!quit) {
      this.cameras.main.shake(400, 0.015);
      this.burst(this.p.x, this.p.y, 0xe8eef5, 40, 120);
      this.pImg.setVisible(false);
    }
    const got = DEBUG ? 0 : settle(this.meta, this.t, this.kills, this.bossKills, this.map.tier, this.clearBonus);
    const realm = realmName(this.p.level);
    try {
      const b = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
      if (!b || this.t > b.time) localStorage.setItem(BEST_KEY, JSON.stringify({ time: this.t, realm, kills: this.kills }));
    } catch { /* storage unavailable */ }
    const rows: [string, string][] = [
      ['地图', this.map.name + (this.cleared ? '（已通关）' : '')],
      ['坚持时间', this.fmtTime(this.t)],
      ['境界', realm],
      ['斩妖', String(this.kills)],
      ['斩杀 Boss', String(this.bossKills)],
      ['功法', this.skills.map((s) => `${SKILLS[s.id].name} ${s.l}`).join('、') || '无'],
      ['灵石', `+${got}（共 ${this.meta.stones}）`],
    ];
    this.time.delayedCall(quit ? 0 : 700, () => hud.showGameOver(quit ? (this.cleared ? '凯旋下山' : '下山歇息') : '身死道消', rows, () => this.restart(), () => hud.showSect(this.meta, 'ov-over', () => {})));
  }

  private restart(): void {
    this.clearRun();
    hud.boss(false);
    this.registry.set('autostart', true);
    this.scene.restart();
  }

  // ---------------------------------------------------------------- visuals
  private particle(x: number, y: number, color: number, vx: number, vy: number, life: number): void {
    if (this.parts.length > 700) return;
    const img = this.pool.get('px').setTint(color).setDepth(1e5).setScale(R() < 0.3 ? 1 : 0.5);
    this.parts.push({ img, x, y, vx, vy, life, ml: life });
  }

  private burst(x: number, y: number, color: number, n: number, speed: number): void {
    for (let i = 0; i < n; i++) {
      const a = R() * TAU, s = speed * (0.3 + R() * 0.7);
      this.particle(x, y, R() < 0.25 ? 0xffffff : color, Math.cos(a) * s, Math.sin(a) * s, 0.3 + R() * 0.3);
    }
  }

  private heal(v: number, capPerSec: number): void {
    const p = this.p;
    const room = Math.max(0, capPerSec - this.stealAcc);
    const h = Math.min(v, room, p.mhp - p.hp);
    if (h <= 0) return;
    this.stealAcc += h;
    p.hp += h;
  }

  private number(x: number, y: number, n: number, color: number, big: boolean): void {
    if (this.nums.length > 110 && !big) return;
    const t = this.numPool.pop() ?? this.add.bitmapText(0, 0, 'font', '').setOrigin(0.5).setLetterSpacing(-1);
    t.setText(fmtNum(n)).setTint(color).setScale(big ? 2 : 1).setVisible(true).setAlpha(1).setDepth(1e6 + 1).setPosition(Math.round(x), Math.round(y));
    this.nums.push({ t, x, y, life: big ? 0.8 : 0.6 });
  }

  // Decorations are placed by hashing 64-unit world cells, so the endless map is stable and needs no storage.
  private scenery(dt: number): void {
    const v = this.cameras.main.worldView, C = 64, M = 48;
    const x0 = Math.floor((v.x - M) / C), x1 = Math.floor((v.right + M) / C), y0 = Math.floor((v.y - M) / C), y1 = Math.floor((v.bottom + M) / C);
    const seen = new Set<number>();
    for (let cx = x0; cx <= x1; cx++)
      for (let cy = y0; cy <= y1; cy++) {
        const k = this.key(cx, cy);
        seen.add(k);
        if (this.props.has(k)) continue;
        const h = hash(cx, cy);
        if (Math.abs(cx) <= 1 && Math.abs(cy) <= 1) { this.props.set(k, null as unknown as Img); continue; }
        let kind = '', acc = 0;
        for (const [k, w] of this.map.props) { acc += w; if (h < acc) { kind = k; break; } }
        if (!kind) { this.props.set(k, null as unknown as Img); continue; }
        const ox = hash(cy, cx + 7) * (C - 16) + 8, oy = hash(cx + 3, cy - 5) * (C - 16) + 8;
        const img = this.pool.get(kind + '0').setOrigin(0.5, 1).setPosition(cx * C + ox, cy * C + oy);
        img.setDepth(FLAT.has(kind) ? -3000 : cy * C + oy).setFlipX(hash(cx * 3, cy) < 0.5);
        this.props.set(k, img);
      }
    for (const [k, img] of this.props) if (!seen.has(k)) { if (img) this.pool.put(img.setOrigin(0.5)); this.props.delete(k); }

    for (const c of this.clouds) {
      c.x += c.v * dt;
      const w = 120;
      if (c.x > v.right + w) { c.x = v.x - w; c.y = v.y + R() * v.height; }
      if (c.x < v.x - w * 1.5) c.x = v.right + w * 0.5;
      if (c.y < v.y - 60) c.y = v.bottom + 30;
      if (c.y > v.bottom + 60) c.y = v.y - 30;
      c.img.setPosition(Math.round(c.x), Math.round(c.y));
    }
    // drifting spirit motes / ghost fire / embers
    const mc = this.map.motes, hot = this.map.id === 'volcano';
    if (dt > 0 && R() < dt * (hot ? 10 : 6)) {
      this.particle(v.x + R() * v.width, v.y + R() * v.height, mc[R() < 0.5 ? 0 : 1], (R() - 0.5) * 6, (hot ? -18 : -8) - R() * 8, 1.6);
    }
    // lava burns
    if (this.map.hazard === 'lava' && this.state === 'play') {
      this.lavaT -= dt;
      const p = this.p;
      for (const img of this.props.values()) {
        if (!img || img.texture.key !== 'lava0') continue;
        const dx = (p.x - img.x) / 18, dy = (p.y - (img.y - 9)) / 8;
        if (dx * dx + dy * dy < 1 && this.lavaT <= 0) {
          this.lavaT = 0.5;
          this.hurtPlayer(6 + this.t / 40);
          this.burst(p.x, p.y + 4, 0xff6a2a, 6, 30);
        }
      }
    }
  }

  private draw(dt: number): void {
    const u = this.under, o = this.over;
    u.clear();
    o.clear();
    const p = this.p;

    // fire lotus aura
    const lotus = this.skills.find((s) => s.id === 'fireLotus');
    if (lotus) {
      const r = this.skillStats('fireLotus', lotus.l).r! * this.S.area * this.S.fireArea;
      u.fillStyle(0xff8a3d, 0.1).fillEllipse(p.x, p.y + 2, r * 2, r * 1.6);
      u.lineStyle(1, 0xffb050, 0.6).strokeEllipse(p.x, p.y + 2, r * 2, r * 1.6);
      for (let i = 0; i < 8; i++) {
        const a = lotus.a * 0.8 + (i * TAU) / 8;
        u.fillStyle(0xffb050, 0.5).fillRect(Math.round(p.x + Math.cos(a) * r * 0.85), Math.round(p.y + 2 + Math.sin(a) * r * 0.68), 2, 2);
      }
    }
    // 护体罡气
    for (let i = 0; i < this.shieldN; i++) {
      const r = 11 + i * 3, a = 0.45 + 0.15 * Math.sin(this.time.now / 200 + i);
      o.lineStyle(1, 0x8ad8ff, a).strokeEllipse(p.x, p.y - 2, r * 2, r * 2.2);
    }
    // hazards: pools and telegraphs
    const now = this.time.now / 1000;
    for (const h of this.hazards) {
      const w = h.r * 2, hh = h.r * 1.6;
      if (h.kind === 'pool') {
        const a = Math.min(1, h.life / 1.5);
        u.fillStyle(0x7a0c1c, 0.42 * a).fillEllipse(h.x, h.y, w, hh);
        u.fillStyle(0xd02040, 0.3 * a).fillEllipse(h.x, h.y, w * 0.6, hh * 0.6);
      } else if (h.delay > 0) {
        const k = 1 - h.delay / Math.max(0.01, h.d0 ?? 1);
        const col = h.kind === 'strike' ? 0x5ab8ff : 0xff3030;
        const blink = 0.55 + 0.45 * Math.sin(now * 24);
        u.fillStyle(col, 0.12 + 0.1 * blink).fillEllipse(h.x, h.y, w, hh);
        u.fillStyle(col, 0.35).fillEllipse(h.x, h.y, w * k, hh * k);
        u.lineStyle(2, col, 0.6 + 0.4 * blink).strokeEllipse(h.x, h.y, w, hh);
      }
    }
    // magnet hint & boss telegraph
    for (const e of this.enemies) {
      if (e.boss && e.st === 1) {
        u.lineStyle(2, 0xff2020, 0.5).lineBetween(e.x, e.y, p.x, p.y);
      }
    }

    for (const f of this.fx) {
      f.life -= dt;
      const k = Math.max(0, f.life / f.ml);
      if (f.kind === 'ring') {
        const r = f.r * (1 - k * 0.7);
        u.lineStyle(2, f.color, k).strokeEllipse(f.x, f.y, r * 2, r * 1.6);
        u.fillStyle(f.color, k * 0.15).fillEllipse(f.x, f.y, r * 2, r * 1.6);
      } else if (f.kind === 'flashRing') {
        const r = f.r * (1 - k);
        o.lineStyle(3, f.color, k).strokeCircle(f.x, f.y, r);
      } else if (f.kind === 'boom') {
        const r = f.r * (1 - k * k * 0.6);
        o.fillStyle(f.color, k * 0.45).fillCircle(f.x, f.y, r);
        o.fillStyle(0xfff0a0, k * 0.8).fillCircle(f.x, f.y, r * 0.45 * k);
        o.lineStyle(1, 0xffd080, k).strokeCircle(f.x, f.y, r);
      } else if (f.kind === 'bolt' || f.kind === 'strike') {
        const pts = f.pts!;
        for (const [w, c, a] of [[3, f.color, 0.45 * k], [1, 0xffffff, k]] as [number, number, number][]) {
          o.lineStyle(w, c, a);
          o.beginPath();
          pts.forEach(([x, y], i) => {
            const j = i && i < pts.length - 1 ? (R() - 0.5) * 4 : 0;
            if (i) o.lineTo(x + j, y + j); else o.moveTo(x, y);
          });
          o.strokePath();
        }
        if (f.kind === 'strike') u.lineStyle(1, f.color, k).strokeEllipse(f.x, f.y, f.r * 2, f.r * 1.4);
      }
    }
    this.fx = this.fx.filter((f) => f.life > 0);

    for (const pt of this.parts) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.92;
      pt.vy *= 0.92;
      pt.img.setPosition(Math.round(pt.x), Math.round(pt.y)).setAlpha(Math.min(1, (pt.life / pt.ml) * 2));
      if (pt.life <= 0) this.pool.put(pt.img);
    }
    this.parts = this.parts.filter((pt) => pt.life > 0);

    for (const n of this.nums) {
      n.life -= dt;
      n.y -= dt * 22;
      n.t.setPosition(Math.round(n.x), Math.round(n.y)).setAlpha(Math.min(1, n.life * 4));
      if (n.life <= 0) { n.t.setVisible(false); this.numPool.push(n.t); }
    }
    this.nums = this.nums.filter((n) => n.life > 0);

    // low health vignette
    if (this.state === 'play' && p.hp < p.mhp * 0.3) {
      const v = this.cameras.main.worldView;
      o.lineStyle(6, 0xff2030, 0.25 + 0.15 * Math.sin(this.t * 8)).strokeRect(v.x + 3, v.y + 3, v.width - 6, v.height - 6);
    }
  }

  private cleanup(): void {
    if (this.enemies.some((e) => e.dead)) {
      this.enemies = this.enemies.filter((e) => { if (e.dead) { this.pool.put(e.img); this.pool.put(e.shadow); } return !e.dead; });
    }
    if (this.projs.some((x) => x.life <= 0)) {
      this.projs = this.projs.filter((x) => { if (x.life <= 0) this.pool.put(x.img); return x.life > 0; });
    }
    if (this.gems.some((g) => g.dead)) this.gems = this.gems.filter((g) => { if (g.dead) this.pool.put(g.img); return !g.dead; });
    if (this.items.some((i) => i.dead)) this.items = this.items.filter((i) => { if (i.dead) this.pool.put(i.img); return !i.dead; });
  }
}

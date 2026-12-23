// 试炼：登仙塔（一层一个擂台，过关选门）和斩仙台（七个 Boss 连战，计时）。
// 关卡规则、流程和擂台的绘制都在这里；刷怪、伤害、发奖励由 GameScene 通过 TrialCtx 提供。只支持单人。

import type Phaser from 'phaser';
import { L } from '../i18n';
import type { LightMap } from './light';
import { KY, OVER, type Vfx } from './vfx';

const TAU = Math.PI * 2;
const R = Math.random;
const { cos, sin, min, max, floor, hypot, atan2 } = Math;

export type TrialMode = 'tower' | 'rush';
export type Rule = 'slay' | 'gather' | 'storm' | 'elite' | 'seal' | 'dark' | 'boss';
export type Reward = 'picks' | 'heal' | 'stone' | 'fruit' | 'fuse';

/** 擂台半径（横向；纵向按地面透视压扁） */
export const ARENA = 170;
/** 每隔几层一个 Boss，顺便换一张地图 */
export const BOSS_EVERY = 5;
export const RUSH_BOSSES = 7;
/** 一只 Boss 打多久之后，结界开始磨它的血 */
const MELT = 120;
/** 斩仙台两战之间最多歇多久 */
const REST = 15;

export const TRIAL_NAME: Record<TrialMode, string> = { tower: L('登仙塔', 'Ascension Tower'), rush: L('斩仙台', 'Boss Gauntlet') };

export const RULES: Record<Rule, { name: string; tip: string; from: number }> = {
  slay: { name: L('清剿', 'Purge'), tip: L('斩尽擂台上的妖怪', 'Slay every demon in the arena'), from: 1 },
  gather: { name: L('采灵', 'Pearl Run'), tip: L('在兽潮里抢到所有灵珠', 'Snatch every spirit pearl from amid the horde'), from: 2 },
  storm: { name: L('避劫', 'Storm'), tip: L('没有妖怪，只有天雷：走位和闪避，撑到时间结束', 'No demons, only lightning: move, dodge and last until time runs out'), from: 2 },
  elite: { name: L('斗精英', 'Elite Duel'), tip: L('斩杀所有精英', 'Slay every elite'), from: 3 },
  seal: { name: L('封功', 'Sealed Arts'), tip: L('功法被封：只能靠普攻、闪避和神通', 'Techniques are sealed: rely on attacks, dodges and your divine ability'), from: 4 },
  dark: { name: L('夜行', 'Nightfall'), tip: L('只看得见身边一圈，停留过的地方会起火', 'You only see what is near, and the ground you walked catches fire'), from: 6 },
  boss: { name: 'Boss', tip: L('斩杀守关 Boss', 'Slay the floor guardian'), from: 5 },
};

export const REWARDS: Record<Reward, { name: string; color: number }> = {
  picks: { name: L('功法 ×2', '2 upgrades'), color: 0x8ad8ff },
  heal: { name: L('回血 50%', 'Heal 50%'), color: 0x7fffa0 },
  stone: { name: L('灵石', 'Spirit stones'), color: 0xf0c060 },
  fruit: { name: L('道果', 'Dao Fruit'), color: 0xd890ff },
  fuse: { name: L('自创功法', 'Create a technique'), color: 0xffa050 },
};

export interface Door { rule: Rule; reward: Reward; /** 凶门：妖怪更强，奖励更好 */ peril: boolean }

/** 可以直接存档的部分 */
export interface TrialSave {
  mode: TrialMode;
  /** 第几层 / 第几个 Boss，从 1 起 */
  f: number;
  /** 正在打的这一层 */
  cur: Door;
  phase: 'fight' | 'loot' | 'gate';
  /** 过关奖励发过没有 */
  granted: boolean;
  doors: Door[];
  /** 这一层掉过几次血；无伤过了几层 */
  hits: number; clean: number;
  /** 斩仙台：只算战斗的用时 */
  clock: number;
  /** 还没选完的奖励：功法、道果、自创 */
  owe: [number, number, number];
}

/** 难度时间轴：第 n 层相当于普通局打到第几秒，血量、伤害、妖怪种类都按它来 */
export function trialPower(mode: TrialMode, f: number): number {
  return mode === 'tower' ? 20 + 24 * (f - 1) + 1.6 * (f - 1) ** 2 : 90 + 85 * (f - 1);
}
/** 境界跟着层数走，不靠捡灵气 */
export const trialLevel = (mode: TrialMode, f: number): number => (mode === 'tower' ? 2 * f : 14 + 4 * f);
/** 开局先选几次功法 */
export const TRIAL_START: Record<TrialMode, number> = { tower: 3, rush: 8 };
export const trialMechs = (mode: TrialMode, f: number): number => (mode === 'tower' ? min(4, floor(f / 10)) : f >= 7 ? 3 : f >= 5 ? 2 : f >= 3 ? 1 : 0);
/** 过一层给多少灵石 */
export const floorStones = (f: number): number => 8 + 2 * f;
/** 第一次登上 5、10、15…… 层的奖励 */
export const milestone = (f: number): number => (f % BOSS_EVERY ? 0 : 30 * f);
export const RUSH_FIRST = 500;
/** 斩仙台的 Boss 比普通局同时段的厚这么多 */
export const RUSH_HP = 4.5;
/** 擂台小，小怪一上来就在你面前，得比普通局同时段的耐打 */
const MOB_HP = 1.6;

/** 下一层的三扇门：规则和奖励都不重样；三层以后必有一扇凶门 */
export function rollDoors(f: number, last: Rule, canFruit: boolean, canFuse: boolean): Door[] {
  const shuffle = <T>(a: T[]): T[] => { for (let i = a.length - 1; i > 0; i--) { const j = floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const boss = f % BOSS_EVERY === 0;
  const rules = shuffle((Object.keys(RULES) as Rule[]).filter((r) => r !== 'boss' && r !== last && RULES[r].from <= f));
  if (rules.length < 2) rules.push(last);
  const plain: Reward[] = shuffle(['heal', 'stone']);
  const rewards: Reward[] = ['picks', plain[0], f >= 4 && canFuse && R() < 0.4 ? 'fuse' : plain[1]];
  const doors = shuffle(rewards).map((reward, i): Door => ({ rule: boss ? 'boss' : rules[i % rules.length], reward, peril: false }));
  if (f >= 3) {
    const d = doors[floor(R() * doors.length)];
    d.peril = true;
    d.reward = canFruit ? 'fruit' : 'picks';
  }
  return doors;
}

export interface TrialFoe { x: number; y: number; r: number; dead: boolean; boss: boolean; elite: boolean; hp: number; mhp: number }
export interface TrialHero { x: number; y: number; hp: number; mhp: number }
type Shot = { kind: 'strike' | 'slam' | 'beam'; x: number; y: number; r: number; delay: number; dmg: number; ang?: number; len?: number };

export interface TrialCtx<E extends TrialFoe> {
  hero(): TrialHero;
  foes(): E[];
  spawn(x: number, y: number, elite: boolean, hpScale: number, dmgScale: number): E;
  boss(f: number, peril: boolean, mechs: number): E;
  shot(s: Shot): void;
  /** 清场：剩下的妖怪、弹幕、落点都散去 */
  clear(): void;
  /** 换地图、调境界，人站到擂台下方 */
  enter(s: TrialSave): void;
  /** 过关：发奖励，n 是选功法的次数 */
  reward(s: TrialSave, n: number): void;
  /** 收起地上的掉落 */
  sweep(): void;
  canFruit(): boolean; canFuse(): boolean;
  night(sec: number): void;
  finish(): void;
  save(): void;
  banner(text: string, color?: string, ms?: number): void;
  toast(text: string, ms?: number): void;
  tracker(text: string | null, ratio?: number): void;
  sound(name: 'boss' | 'realm' | 'chest' | 'pick' | 'level'): void;
  burst(x: number, y: number, color: number, n: number, speed: number): void;
  text(): Phaser.GameObjects.Text;
}

export class Trial<E extends TrialFoe> {
  /** 本层进行到哪：计时、刷怪、灵珠 */
  private T = 0;
  private acc = 0;
  private left = 0;
  private total = 0;
  private got = 0;
  private pearl = { x: 0, y: 0 };
  private seq = 0;
  private armed: boolean[] = [];
  private tags: Phaser.GameObjects.Text[] = [];

  constructor(private c: TrialCtx<E>, readonly s: TrialSave) {}

  static fresh(mode: TrialMode): TrialSave {
    return { mode, f: 1, cur: { rule: mode === 'rush' ? 'boss' : 'slay', reward: 'picks', peril: false }, phase: 'fight', granted: false, doors: [], hits: 0, clean: 0, clock: 0, owe: [TRIAL_START[mode], 0, 0] };
  }

  get power(): number { return trialPower(this.s.mode, this.s.f); }
  /** 功法是否被封 */
  get sealed(): boolean { return this.s.phase === 'fight' && this.s.cur.rule === 'seal'; }
  get fighting(): boolean { return this.s.phase === 'fight'; }
  /** 已经过了几层 / 斩了几个 Boss */
  get done(): number { return this.s.f - (this.s.phase === 'fight' ? 1 : 0); }
  get label(): string {
    return this.s.mode === 'tower' ? L(`登仙塔 第 ${this.s.f} 层`, `Tower Floor ${this.s.f}`) : L(`斩仙台 第 ${this.s.f} 战`, `Gauntlet Fight ${this.s.f}`);
  }

  /** 开局或读档 */
  start(resumed: boolean): void {
    if (!resumed || this.s.phase === 'fight') {
      this.begin();
      // 重进打到一半的一层，不再算无伤
      if (resumed) this.s.hits = 1;
    } else {
      this.c.enter(this.s);
      // 停在发奖励那一刻的，接着走完；否则直接开门
      if (this.s.phase === 'gate' && this.s.doors.length) this.gates();
    }
  }

  private begin(): void {
    const s = this.s, f = s.f, rule = s.cur.rule, co = this.c;
    s.phase = 'fight'; s.hits = 0; s.doors = [];
    this.T = 0; this.acc = 0; this.got = 0; this.seq = 0; this.s.granted = false;
    this.hideTags();
    co.clear();
    co.enter(s);
    this.total = rule === 'slay' ? min(150, 34 + 7 * f) : rule === 'dark' ? min(100, 24 + 5 * f) : rule === 'seal' ? min(45, 14 + 2 * f)
      : rule === 'elite' ? min(5, 1 + floor(f / 6)) : rule === 'gather' ? min(12, 6 + floor(f / 4)) : rule === 'storm' ? min(32, 17 + floor(f / 2)) : 1;
    this.left = this.total;
    if (rule === 'boss') co.boss(f, s.cur.peril, trialMechs(s.mode, f));
    else co.banner(`${this.label} · ${RULES[rule].name}`, s.cur.peril ? '#ff4d5e' : '#f0c060', 2200);
    if (rule !== 'boss') co.toast(RULES[rule].tip, 4200);
    if (rule === 'elite') for (let i = 0; i < this.total; i++) this.add(true, 1);
    if (rule === 'gather') this.nextPearl();
    if (rule === 'dark') co.night(9999);
    co.save();
  }

  /** 在擂台边上、离人远一点的地方放一只 */
  private add(elite: boolean, hp: number): E {
    const h = this.c.hero();
    let x = 0, y = 0;
    for (let k = 0; k < 8; k++) {
      const a = R() * TAU, d = ARENA * (0.8 + R() * 0.14);
      x = cos(a) * d; y = sin(a) * d * KY;
      if (hypot(x - h.x, y - h.y) > 95) break;
    }
    const p = this.s.cur.peril;
    const e = this.c.spawn(x, y, elite, hp * (p ? 1.5 : 1), p ? 1.35 : 1);
    this.c.burst(x, y, 0x8a4ab0, 5, 40);
    return e;
  }

  private nextPearl(): void {
    const h = this.c.hero();
    do {
      const a = R() * TAU, d = ARENA * 0.85 * Math.sqrt(R());
      this.pearl = { x: cos(a) * d, y: sin(a) * d * KY };
    } while (hypot(this.pearl.x - h.x, this.pearl.y - h.y) < 100);
  }

  hurt(): void { if (this.fighting) this.s.hits++; }

  update(dt: number): void {
    const s = this.s;
    this.T += dt;
    if (s.phase === 'fight') { s.clock += dt; this.fight(dt); }
    else if (s.phase === 'loot') {
      // 等 Boss 的夺取神通先弹出来，再发过关奖励；选完才开门
      if (!this.s.granted && this.T > 1.3) {
        this.s.granted = true;
        const clean = s.hits === 0;
        this.c.sweep();
        this.c.reward(s, s.mode === 'rush' ? 3 : (s.cur.reward === 'picks' ? 3 : 1) + (clean ? 1 : 0));
      } else if (this.s.granted && this.T > 1.5) this.open();
    } else this.walk();
  }

  private fight(dt: number): void {
    const s = this.s, f = s.f, co = this.c, foes = co.foes(), rule = s.cur.rule;
    const live = foes.length, head = s.mode === 'tower' ? L(`第 ${f} 层`, `Floor ${f}`) : L(`第 ${f}/${RUSH_BOSSES} 战`, `Fight ${f}/${RUSH_BOSSES}`);
    const say = (t: string, k: number) => co.tracker(`${head} · ${RULES[rule].name} · ${t}${s.hits ? '' : L(' · 无伤', ' · no hits')}`, k);
    this.acc += dt;
    if (rule === 'slay' || rule === 'dark' || rule === 'seal') {
      // 分批上场：场上快清完了，或隔了几秒，就来下一批
      const batch = Math.ceil(this.total / (rule === 'seal' ? 4 : 3));
      if (this.left > 0 && (this.T === dt || live < batch * 0.4 || this.acc > 6)) {
        this.acc = 0;
        const n = min(this.left, batch);
        this.left -= n;
        for (let i = 0; i < n; i++) this.add(false, rule === 'seal' ? 0.6 : MOB_HP);
      }
      const rest = this.left + live;
      say(L(`剩 ${rest} 只`, `${rest} left`), 1 - rest / this.total);
      if (!rest) this.win();
    } else if (rule === 'elite') {
      const n = foes.filter((e) => e.elite).length;
      if (this.acc > 0.6) { this.acc = 0; if (live - n < 10 + f) this.add(false, 1); }
      say(L(`剩 ${n} 只精英`, `${n} elite${n === 1 ? '' : 's'} left`), 1 - n / this.total);
      if (!n) this.win();
    } else if (rule === 'gather') {
      const gap = max(0.12, 0.55 - 0.02 * f);
      if (this.acc > gap) { this.acc = 0; if (live < 20 + 3 * f) this.add(false, MOB_HP); }
      const h = co.hero();
      if (hypot(h.x - this.pearl.x, h.y - this.pearl.y) < 15) {
        this.got++;
        co.burst(this.pearl.x, this.pearl.y, 0x8affd0, 16, 80);
        co.sound('level');
        if (this.got >= this.total) { this.win(); return; }
        this.nextPearl();
      }
      say(L(`灵珠 ${this.got}/${this.total}`, `Pearls ${this.got}/${this.total}`), this.got / this.total);
    } else if (rule === 'storm') {
      this.storm();
      const rest = this.total - this.T;
      say(L(`剩 ${max(0, Math.ceil(rest))} 秒`, `${max(0, Math.ceil(rest))}s left`), this.T / this.total);
      if (rest <= 0) this.win();
    } else {
      const b = foes.find((e) => e.boss);
      say(s.mode === 'rush' ? L(`用时 ${fmtClock(s.clock)}`, `Time ${fmtClock(s.clock)}`) : L('斩杀守关 Boss', 'Slay the guardian'), b ? 1 - b.hp / b.mhp : 1);
      if (!b) { this.win(); return; }
      // 打太久（多半是它一直靠阵眼回血）：结界开始炼化它，免得僵住；最后一击留给玩家
      if (this.T > MELT) {
        if (this.T - dt <= MELT) co.toast(L('结界开始炼化 Boss，撑住', 'The barrier begins to burn the boss down. Hold on'), 3000);
        b.hp = max(1, b.hp - b.mhp * 0.01 * (1 + (this.T - MELT) / 20) * dt);
      }
    }
  }

  /** 天雷的几种落法轮着来，层数越高越密 */
  private storm(): void {
    const s = this.s, f = s.f, h = this.c.hero(), k = s.cur.peril ? 1.3 : 1;
    if (this.acc < max(0.8, 1.5 - 0.03 * f) / k || this.T > this.total - 0.9) return;
    this.acc = 0;
    const dmg = h.mhp * min(0.4, 0.15 + 0.006 * f) * k, off = R() * TAU;
    const kind = this.seq++ % 4;
    if (kind === 0) {
      this.c.shot({ kind: 'strike', x: h.x, y: h.y, r: 20, delay: 0.9, dmg });
      const n = min(18, 7 + floor(f / 2));
      for (let i = 0; i < n; i++) { const a = R() * TAU, d = ARENA * 0.9 * Math.sqrt(R()); this.c.shot({ kind: 'strike', x: cos(a) * d, y: sin(a) * d * KY, r: 20, delay: 0.9 + R() * 0.5, dmg }); }
    } else if (kind === 1) {
      // 平行的几道雷，留出中间的缝
      const n = min(6, 3 + floor(f / 6)), px = -sin(off), py = cos(off), gap = 46, mid = px * h.x + py * h.y;
      for (let i = 0; i < n; i++) {
        const q = mid + (i - floor(n / 2)) * gap;
        this.c.shot({ kind: 'beam', x: px * q - cos(off) * ARENA, y: py * q - sin(off) * ARENA, r: 11, delay: 1.05, dmg, ang: off, len: 2 * ARENA });
      }
    } else if (kind === 2) {
      // 合围一圈，留两个缺口，圈心最后落
      const n = 9, miss = floor(R() * n);
      for (let i = 0; i < n; i++) if (i !== miss && i !== (miss + 1) % n) this.c.shot({ kind: 'slam', x: h.x + cos((i / n) * TAU) * 46, y: h.y + sin((i / n) * TAU) * 46 * KY, r: 19, delay: 1.1, dmg });
      this.c.shot({ kind: 'slam', x: h.x, y: h.y, r: 28, delay: 1.5, dmg });
    } else {
      // 从擂台中心放射出去
      const n = min(9, 5 + floor(f / 8));
      for (let i = 0; i < n; i++) this.c.shot({ kind: 'beam', x: 0, y: 0, r: 9, delay: 1.1, dmg, ang: off + (i / n) * TAU, len: ARENA });
    }
  }

  private win(): void {
    const s = this.s, clean = s.hits === 0;
    s.phase = 'loot';
    this.T = 0;
    if (clean) s.clean++;
    this.c.night(0);
    this.c.clear();
    this.c.tracker(null);
    if (s.mode === 'rush' && s.f >= RUSH_BOSSES) { this.c.finish(); this.s.granted = true; this.T = -1e9; return; }
    this.c.banner((s.mode === 'tower' ? L(`第 ${s.f} 层 · 过关`, `Floor ${s.f} cleared`) : L(`第 ${s.f} 战 · 胜`, `Fight ${s.f} won`)) + (clean ? L(' · 无伤！', ' · Untouched!') : ''), clean ? '#fff0a0' : '#7fffa0', 2000);
    if (clean && s.mode === 'tower') this.c.toast(L('一次没伤到，多选一门功法', 'You took no damage: one extra upgrade'), 2600);
    this.c.sound('realm');
  }

  private open(): void {
    const s = this.s, n = s.f + 1;
    s.doors = s.mode === 'rush' ? [{ rule: 'boss', reward: 'picks', peril: false }] : rollDoors(n, s.cur.rule, this.c.canFruit(), this.c.canFuse());
    this.gates();
  }

  private gates(): void {
    this.s.phase = 'gate';
    this.T = 0;
    this.armed = this.s.doors.map(() => false);
    if (this.s.mode === 'tower') this.c.toast(L('走进一扇门，登上下一层', 'Step through a gate to climb to the next floor'), 3000);
    this.c.sound('chest');
    this.c.save();
  }

  private at(i: number): { x: number; y: number } {
    const n = this.s.doors.length, k = i - (n - 1) / 2;
    return { x: k * 74, y: 4 - Math.abs(k) * 14 };
  }

  private walk(): void {
    const h = this.c.hero(), s = this.s;
    if (s.mode === 'rush') {
      const rest = REST - this.T;
      this.c.tracker(L(`歇息 ${max(0, Math.ceil(rest))} 秒 · 走进传送门可提前开战`, `Rest ${max(0, Math.ceil(rest))}s · step into the gate to start now`), rest / REST);
      if (rest <= 0) { this.enterDoor(0); return; }
    } else this.c.tracker(L(`第 ${s.f} 层已过 · 选一扇门`, `Floor ${s.f} cleared · choose a gate`), 1);
    for (let i = 0; i < s.doors.length; i++) {
      const p = this.at(i), d = hypot(h.x - p.x, (h.y - p.y) / KY);
      // 门开在脚下时先走开再回来，免得没看清就被传走
      if (d > 30) this.armed[i] = true;
      else if (d < 16 && this.armed[i]) { this.enterDoor(i); return; }
    }
  }

  private enterDoor(i: number): void {
    this.s.cur = this.s.doors[i];
    this.s.f++;
    this.begin();
  }

  /** 不许走出擂台 */
  clamp(o: { x: number; y: number }, pad: number): void {
    const r = ARENA - pad, d = hypot(o.x, o.y / KY);
    if (d > r) { o.x *= r / d; o.y *= r / d; }
  }

  /** 结界、灵珠、传送门 */
  draw(v: Vfx, lm: LightMap, u: Phaser.GameObjects.Graphics, o: Phaser.GameObjects.Graphics, now: number): void {
    const pulse = 0.5 + 0.5 * sin(now * 2.4), boss = this.fighting && this.s.cur.rule === 'boss', c = this.s.cur.peril || boss ? 0xff5a4a : 0xf0c860;
    v.circle('fx-bagua', 0, 0, ARENA * 0.55, c, 0.16, now * 0.08);
    const w = ARENA * 2, h = w * KY;
    for (const [lw, col, a] of [[9, 0x000000, 0.3], [5, c, 0.55 + 0.2 * pulse], [1.5, 0xffffff, 0.9]] as const) u.lineStyle(lw, col, a).strokeEllipse(0, 0, w, h, 72);
    const posts = 12;
    for (let i = 0; i < posts; i++) {
      const a = (i / posts) * TAU, x = cos(a) * ARENA, y = sin(a) * ARENA * KY;
      v.beam(x, y, x, y - 22 - 5 * sin(now * 3 + i * 1.7), 7, c, 0.6, true, y);
      v.put('fx-dot', x, y - 1, 7, 6, 0xffffff, 0.9, { depth: y });
      if (i % 2) lm.add(x, y - 8, 36, c, 0.35);
    }
    const hero = this.c.hero();
    // 目标太远时，身边一个小箭头指过去
    const point = (x: number, y: number, col: number) => {
      const d = hypot(x - hero.x, y - hero.y);
      if (d < 75) return;
      const a = atan2(y - hero.y, x - hero.x), cx = hero.x + cos(a) * 34, cy = hero.y - 6 + sin(a) * 30;
      const p = (r: number, t: number): [number, number] => [cx + cos(a + t) * r, cy + sin(a + t) * r];
      o.fillStyle(0x000000, 0.6).fillTriangle(...p(9, 0), ...p(7, 2.4), ...p(7, -2.4));
      o.fillStyle(col, 1).fillTriangle(...p(6.5, 0), ...p(4.5, 2.4), ...p(4.5, -2.4));
    };
    if (this.fighting && this.s.cur.rule === 'gather') {
      const { x, y } = this.pearl, by = y - 9 + 2 * sin(now * 4);
      v.circle('fx-lotus', x, y, 17 + 2 * pulse, 0x40e0b0, 0.8, now);
      v.glow(x, by, 18, 0x8affd0, 0.8);
      v.put('fx-dot', x, by, 11, 11, 0x2a9a80, 1);
      v.put('fx-dot', x, by, 8.5, 8.5, 0xd8fff0, 1);
      lm.add(x, y, 60, 0x8affd0, 0.7);
      point(x, y, 0x8affd0);
    }
    if (this.s.phase !== 'gate') return;
    const k = min(1, this.T / 0.4);
    this.s.doors.forEach((d, i) => {
      const { x, y } = this.at(i), rush = this.s.mode === 'rush', col = d.peril || rush ? 0xff5a4a : REWARDS[d.reward].color;
      v.circle('fx-lotus', x, y, 22 * k, col, 0.9, now * 0.8);
      v.put('fx-dot', x, y - 19, 28 * k, 40 * k, 0x1a1030, 0.92, { depth: y });
      v.put('fx-swirl', x, y - 19, 26 * k, 26 * k, col, 0.95, { rot: -now * 2.4, depth: y + 0.1 });
      v.put('fx-ring', x, y - 19, 34 * k, 48 * k, col, 0.95, { depth: y + 0.2 });
      v.glow(x, y - 19, 30, col, 0.3 + 0.15 * pulse, OVER);
      lm.add(x, y - 14, 70, col, 0.7);
      let t = this.tags[i];
      if (!t) t = this.tags[i] = this.c.text();
      const line1 = rush ? L(`第 ${this.s.f + 1} 战`, `Fight ${this.s.f + 1}`) : `${d.peril ? L('凶 · ', 'Perilous · ') : ''}${RULES[d.rule].name}`;
      const line2 = rush ? '' : `\n${REWARDS[d.reward].name}`;
      t.setVisible(true).setText(line1 + line2).setColor('#' + col.toString(16).padStart(6, '0')).setPosition(x, y + 10); // 写在门下方：人从南边走来，先看得到
      point(x, y, col);
    });
  }

  private hideTags(): void { for (const t of this.tags) t.setVisible(false); }
}

export function fmtClock(t: number): string {
  const s = floor(t);
  return `${String(floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

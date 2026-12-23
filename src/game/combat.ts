// 手动操作：普攻三连击、闪避、完美闪避与反击。功法照旧自动释放，这里只管玩家亲手打出来的部分。
// 数值和流程都在这里；GameScene 提供伤害、特效等回调，联机时由房主模拟，队友只上传「在按攻击、朝哪打」和「闪避」。

import { L } from '../i18n';
import type { School } from './data';
import type { Foe, SeizeCtx, SeizeHolder } from './seize';

const TAU = Math.PI * 2;
const { cos, sin, atan2, hypot, abs, min, max, PI } = Math;

export const DODGE = {
  /** 可存的次数；回一次要多少秒 */
  max: 2, cd: 4,
  /** 冲出多远、用时多久、其间多久打不到（比冲刺略长一点） */
  dist: 66, time: 0.18, inv: 0.26,
  /** 起步后这么久之内，原来站的地方被打中就算完美闪避 */
  just: 0.34,
  /** 完美闪避：妖怪变慢多久、慢到几成；反击要在多久内打出；攒多少神通 */
  focus: 0.8, focusK: 0.25, counter: 3, ult: 5,
  /** 风行诀每级让闪避回得更快 */
  perWind: 0.06,
};
/** 亲手按出来的普攻比自动的更疼，还能斩落弹幕 */
export const MANUAL_MUL = 1.6;
/** 停手多久后连击从头开始 */
const COMBO_RESET = 1.1;
/** 闪避后多久内出手算冲刺斩 */
const DASH_SLASH = 0.45;

export type AtkMode = 0 | 1 | 2; // 不出手 / 自动 / 手动
export interface AtkInput { mode: AtkMode; /** 瞄准方向（弧度），null 表示自动找最近的妖怪 */ aim: number | null }

export interface CombatState {
  cd: number; step: number; idle: number;
  /** 挥击动作剩余时间，和出手时的朝向 */
  swing: number; face: number;
  /** 出手时朝目标踏出去的一步：剩余时间和速度 */
  stepT: number; vx: number; vy: number;
  /** 闪避：剩余冲刺时间、方向、起点、起步后过了多久、可用次数、无敌剩余 */
  dashT: number; dashA: number; x0: number; y0: number; age: number; charge: number; inv: number;
  /** 这次闪避是否已经触发过完美闪避 / 冲刺斩；反击还能用多久 */
  just: boolean; slashed: boolean; counter: number;
}
export const newCombat = (): CombatState => ({
  cd: 0, step: 0, idle: 9, swing: 0, face: 1, stepT: 0, vx: 0, vy: 0, dashT: 0, dashA: 0, x0: 0, y0: 0, age: 9, charge: DODGE.max, inv: 0, just: false, slashed: false, counter: 0,
});

/** 轻击、重击、反击 */
export type Power = 1 | 2 | 3;
/** 出手时最多踏出多远、用时多久 */
const STEP = { light: 16, heavy: 26, time: 0.08 };

type Hit =
  | { k: 'arc'; r: number; half: number; mul: number; kb: number }
  | { k: 'bolt'; n: number; mul: number; boom?: number }
  | { k: 'chain'; jumps: number; mul: number }
  | { k: 'strike'; r: number; mul: number }
  | { k: 'wave'; r: number; mul: number; kb: number };
interface Art { name: string; tags: School[]; color: number; cd: number; /** 自动找目标的距离 */ range: number; hits: [Hit, Hit, Hit]; /** 第三击附带的剑气 */ qi?: number }

/** 每个角色一套三连击，第三击是重击 */
export const ARTS: Record<string, Art> = {
  jianke: {
    name: L('三才剑', 'Three Powers Sword'), tags: ['sword'], color: 0x48e8ff, cd: 0.34, range: 76, qi: 0.8,
    hits: [{ k: 'arc', r: 54, half: 1.1, mul: 1, kb: 0.8 }, { k: 'arc', r: 54, half: 1.1, mul: 1, kb: 0.8 }, { k: 'arc', r: 64, half: 1.3, mul: 1.9, kb: 2.6 }],
  },
  douli: {
    name: L('赤焰刀', 'Crimson Flame Saber'), tags: ['sword'], color: 0xff6a3a, cd: 0.46, range: 80,
    hits: [{ k: 'arc', r: 58, half: 1.3, mul: 1.35, kb: 1.2 }, { k: 'arc', r: 58, half: 1.3, mul: 1.35, kb: 1.2 }, { k: 'arc', r: 66, half: PI, mul: 2.3, kb: 3 }],
  },
  baifa: {
    name: L('狐火', 'Foxfire'), tags: ['fire'], color: 0xffa050, cd: 0.38, range: 140,
    hits: [{ k: 'bolt', n: 1, mul: 0.95 }, { k: 'bolt', n: 1, mul: 0.95 }, { k: 'bolt', n: 3, mul: 0.85, boom: 18 }],
  },
  tianshi: {
    name: L('五雷指', 'Five Thunder Finger'), tags: ['thunder'], color: 0xb070ff, cd: 0.4, range: 110,
    hits: [{ k: 'chain', jumps: 1, mul: 0.85 }, { k: 'chain', jumps: 1, mul: 0.85 }, { k: 'strike', r: 22, mul: 1.8 }],
  },
  wuseng: {
    name: L('罗汉拳', 'Arhat Fist'), tags: ['body'], color: 0xffc84a, cd: 0.27, range: 64,
    hits: [{ k: 'arc', r: 46, half: 0.9, mul: 0.85, kb: 1.2 }, { k: 'arc', r: 46, half: 0.9, mul: 0.85, kb: 1.2 }, { k: 'wave', r: 56, mul: 1.7, kb: 4 }],
  },
};
export const artOf = (hero: string | undefined): Art => ARTS[hero ?? ''] ?? ARTS.jianke;

export interface Fighter extends SeizeHolder { cb: CombatState; dx: number; dy: number; face: number; inp: { x: number; y: number }; act: AtkInput; med: { sit: number }; meta: { hero: string }; passives: Map<string, number> }

/** 比夺取神通多用到的几样 */
export interface CombatCtx<H extends Fighter, E extends Foe> extends Omit<SeizeCtx<H, E>, 'sound' | 'hurt'> {
  hurt(e: E, dmg: number, by: H, tags: School[], x: number, y: number, kb: number, heavy?: boolean): void;
  /** 打在这只妖怪身上的反馈：火花、顿住、压扁，打死的飞出去 */
  impact(e: E, h: H, ang: number, power: Power, spark: boolean): void;
  /** 镜头朝挥击方向一推 */
  kick(ang: number, k: number, h: H): void;
  sound(name: 'dodge' | 'slash' | 'counter' | 'thud' | 'smash', h: H): void;
  slash(x: number, y: number, r: number, ang: number, half: number, dir: number, color: number): void;
  chain(by: H, first: E, x: number, y: number, jumps: number, dmg: number): void;
  /** 斩落扇形内的弹幕，返回斩了几颗 */
  cut(x: number, y: number, r: number, ang: number, half: number): number;
  /** 残影 */
  ghost(h: H): void;
  buzz(ms: number, h: H): void;
  /** 极短的顿帧 */
  freeze(sec: number): void;
  /** 完美闪避：时间变慢、攒神通、提示 */
  onJust(h: H): void;
}

const off = (a: number, b: number): number => { let d = (a - b) % TAU; if (d > PI) d -= TAU; else if (d < -PI) d += TAU; return abs(d); };

export const dodgeCd = (h: Fighter): number => DODGE.cd * (1 - DODGE.perWind * (h.passives.get('windStep') ?? 0));

export class Combat<H extends Fighter, E extends Foe> {
  constructor(private c: CombatCtx<H, E>) {}

  /** 往 (x, y) 方向闪一段；没给方向就朝面前。返回是否闪成了 */
  dodge(h: H, x: number, y: number): boolean {
    const s = h.cb;
    if (s.charge < 1 || s.dashT > 0) return false;
    if (!x && !y) { x = h.dx || h.face; y = h.dy; }
    s.charge--;
    s.dashA = atan2(y, x);
    s.dashT = DODGE.time; s.inv = DODGE.inv; s.age = 0; s.x0 = h.x; s.y0 = h.y;
    s.just = s.slashed = false;
    s.swing = 0;
    s.cd = min(s.cd, 0.05); // 闪避可以打断收招
    if (abs(x) > 0.1) h.face = x < 0 ? -1 : 1;
    this.c.sound('dodge', h);
    this.c.buzz(12, h);
    return true;
  }

  /** 推进计时并挪动冲刺中的角色；返回 true 表示本帧由冲刺接管移动 */
  move(h: H, dt: number): boolean {
    const s = h.cb;
    s.age += dt; s.inv -= dt; s.swing -= dt; s.cd -= dt; s.idle += dt; s.counter -= dt;
    if (s.charge < DODGE.max) s.charge = min(DODGE.max, s.charge + dt / dodgeCd(h));
    if (s.stepT > 0) { const k = min(dt, s.stepT); s.stepT -= dt; h.x += s.vx * k; h.y += s.vy * k; }
    if (s.dashT <= 0) return false;
    const step = min(dt, s.dashT);
    // 每走过约三分之一留一个残影
    const seg = (t: number) => Math.floor((t / DODGE.time) * 3.99);
    if (seg(s.dashT) !== seg(s.dashT - step) || s.dashT === DODGE.time) this.c.ghost(h);
    s.dashT -= dt;
    h.x += cos(s.dashA) * (DODGE.dist / DODGE.time) * step;
    h.y += sin(s.dashA) * (DODGE.dist / DODGE.time) * step;
    return true;
  }

  /** 一次看得见的攻击（弹幕、落点、冲撞）本该打中他，却被闪开了 */
  just(h: H): void {
    const s = h.cb;
    if (s.just) return;
    s.just = true;
    s.counter = DODGE.counter;
    this.c.onJust(h);
  }
  /** 落点打中了他起步前站的地方：他刚好闪开 */
  leftFrom(h: H): { x: number; y: number } | null {
    return h.cb.age < DODGE.just && !h.cb.just ? { x: h.cb.x0, y: h.cb.y0 } : null;
  }

  attack(h: H, cdMul: number): void {
    const s = h.cb, m = h.act.mode, c = this.c;
    if (!m || s.cd > 0 || s.dashT > 0) return;
    // 自动普攻不打断打坐
    if (m === 1 && h.med.sit > 0) return;
    const art = artOf(h.meta.hero), manual = m === 2;
    const tg = h.act.aim === null ? c.nearest(h.x, h.y, art.range + (m === 2 ? 24 : 0)) : null;
    if (!manual && !tg) return;
    const ang = h.act.aim ?? (tg ? atan2(tg.y - h.y, tg.x - h.x) : atan2(h.dy, h.dx || (h.dy ? 0 : h.face)));
    if (s.idle > COMBO_RESET) s.step = 0;
    s.idle = 0;
    s.cd = art.cd * max(0.6, cdMul);
    s.swing = 0.16;
    s.face = cos(ang) < 0 ? -1 : 1;
    const base = (10 + 2.6 * c.level()) * (manual ? MANUAL_MUL : 1);
    const dir = s.step % 2 ? -1 : 1;

    if (manual && art.hits[0].k === 'arc') this.lunge(h, tg ?? (h.act.aim === null ? null : this.ahead(h, ang, art.range + 20)), ang, s.step === 2 || s.counter > 0);

    if (s.counter > 0) {
      // 反击：一圈剑光，斩尽身边弹幕
      s.counter = 0; s.slashed = true; s.step = 0;
      const n = this.arc(h, 80, ang, PI, base * 3.2, 4, art, dir, 3);
      c.ring(h.x, h.y, 80, 0xfff0a0);
      c.cut(h.x, h.y, 90, 0, PI);
      c.sound('counter', h);
      this.landed(h, n, ang, 3, manual);
      c.shake(160, 0.008, h);
      return;
    }
    if (s.age < DASH_SLASH && !s.slashed) {
      // 冲刺斩：接在闪避后面的第一击
      s.slashed = true; s.step = 0;
      const n = this.arc(h, 68, ang, 1.4, base * 2, 3, art, dir, 2);
      if (manual) c.cut(h.x, h.y, 70, ang, 1.4);
      c.sound('slash', h);
      this.landed(h, n, ang, 2, manual);
      return;
    }

    const heavy = s.step === 2, power: Power = heavy ? 2 : 1, hit = art.hits[s.step];
    s.step = (s.step + 1) % 3;
    if (manual) c.cut(h.x, h.y, 58, ang, 1.2);
    let n = 0;
    switch (hit.k) {
      case 'arc': n = this.arc(h, hit.r, ang, hit.half, base * hit.mul, hit.kb, art, dir, power); break;
      case 'bolt':
        for (let i = 0; i < hit.n; i++) {
          const a = ang + (i - (hit.n - 1) / 2) * 0.24, boom = hit.boom, d = base * hit.mul;
          c.bolt(h, h.x, h.y, a, 260, d, 1, 'qi0', art.color, art.tags, (e) => {
            c.impact(e, h, a, power, true);
            this.landed(h, 1, a, power, manual);
            if (boom) { c.ring(e.x, e.y, boom, art.color); c.query(e.x, e.y, boom, (o) => { if (o !== e) c.hurt(o, d * 0.5, h, art.tags, e.x, e.y, 1); }); }
          });
        }
        break;
      case 'chain': {
        const first = tg ?? this.ahead(h, ang, art.range);
        if (first) { c.chain(h, first, h.x + cos(ang) * 8, h.y - 4, hit.jumps, base * hit.mul); c.impact(first, h, ang, 1, true); n = 1; }
        else c.beamFx(h.x, h.y - 4, ang, 40, 1.5, art.color, 0.12);
        break;
      }
      case 'strike': {
        const first = tg ?? this.ahead(h, ang, art.range);
        const x = first ? first.x : h.x + cos(ang) * 60, y = first ? first.y : h.y + sin(ang) * 60, near: E[] = [];
        c.query(x, y, hit.r, (e) => { near.push(e); });
        c.strike(h, x, y, hit.r, base * hit.mul);
        for (const e of near) c.impact(e, h, atan2(e.y - h.y, e.x - h.x), 2, n++ < 4);
        break;
      }
      case 'wave':
        c.ring(h.x + cos(ang) * 14, h.y + sin(ang) * 14, hit.r, art.color);
        c.query(h.x + cos(ang) * 14, h.y + sin(ang) * 14, hit.r, (e) => { c.hurt(e, base * hit.mul, h, art.tags, h.x, h.y, hit.kb); c.impact(e, h, atan2(e.y - h.y, e.x - h.x), 2, n++ < 5); });
        break;
    }
    if (heavy && art.qi) c.bolt(h, h.x, h.y, ang, 230, base * art.qi, 4, 'qi0', art.color, art.tags);
    c.sound('slash', h);
    this.landed(h, n, ang, power, manual);
  }

  /** 打中了：音效、顿帧、推镜头、手机轻震。自动普攻只出声，免得画面一直晃 */
  private landed(h: H, n: number, ang: number, power: Power, manual: boolean): void {
    if (!n) return;
    const c = this.c;
    c.sound(power > 1 ? 'smash' : 'thud', h);
    if (!manual) return;
    c.kick(ang, [0, 1.5, 3.5, 5][power], h);
    c.buzz([0, 6, 16, 30][power], h);
    if (power > 1) c.freeze(power === 3 ? 0.09 : 0.045);
  }

  /** 近战出手时朝目标踏一步，够得着就不动；正往反方向撤的时候不拽回去 */
  private lunge(h: H, tg: E | null, ang: number, heavy: boolean): void {
    const s = h.cb, most = heavy ? STEP.heavy : STEP.light;
    if (h.inp.x * cos(ang) + h.inp.y * sin(ang) < -0.2) return;
    const d = tg ? min(most, hypot(tg.x - h.x, tg.y - h.y) - tg.r - 24) : h.act.aim === null ? 0 : most * 0.4;
    if (d <= 2) return;
    s.stepT = STEP.time;
    s.vx = (cos(ang) * d) / STEP.time; s.vy = (sin(ang) * d) / STEP.time;
  }

  private arc(h: H, r: number, ang: number, half: number, dmg: number, kb: number, art: Art, dir: number, power: Power): number {
    let n = 0;
    this.c.slash(h.x, h.y - 4, r, ang, half, dir, art.color);
    this.c.query(h.x, h.y, r, (e) => {
      // 贴着身子的妖怪不管朝哪都砍得到
      if (half < PI && hypot(e.x - h.x, e.y - h.y) > e.r + 8 && off(atan2(e.y - h.y, e.x - h.x), ang) > half) return;
      this.c.hurt(e, dmg, h, art.tags, h.x, h.y, kb, power > 2);
      this.c.impact(e, h, atan2(e.y - h.y, e.x - h.x), power, n++ < 5);
    });
    return n;
  }

  /** 瞄准方向上最近的妖怪 */
  private ahead(h: H, ang: number, range: number): E | null {
    let best: E | null = null, bd = Infinity;
    this.c.query(h.x, h.y, range, (e) => {
      if (off(atan2(e.y - h.y, e.x - h.x), ang) > 0.5) return;
      const d = hypot(e.x - h.x, e.y - h.y);
      if (d < bd) { bd = d; best = e; }
    });
    return best;
  }
}

/** 扇形判定，给斩弹幕用 */
export const inFan = (dx: number, dy: number, r: number, ang: number, half: number): boolean =>
  dx * dx + dy * dy < r * r && (half >= PI || off(atan2(dy, dx), ang) < half);

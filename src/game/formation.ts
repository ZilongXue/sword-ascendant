// 插旗布阵：阵旗功法在走过的路上插旗，绕一圈回到旧旗旁边就围成阵。
// 圈的大小决定阵型：小圈杀阵（剑雨）、中圈困阵（减速）、大圈聚灵阵（灵气翻倍）；同一阵型里面积越小威力越高。
// 双人时，一人走到队友的旗旁、队友也站到自己的旗旁，两条旗链合成一个合围大阵。
// 只依赖 FormHost 这几个回调，GameScene 里只有少量挂钩。
import type { LightMap } from './light';
import { UNDER, type Vfx } from './vfx';
import type Phaser from 'phaser';
import { L } from '../i18n';
import { snap } from './view';

type Img = Phaser.GameObjects.Image;

export const FLAG_SKILL = 'formationFlag';
export const FLAG_SPACING = 46; // 走多远插一面旗
const CLOSE_R = 18; // 回到旧旗多近算合拢
const FLAG_LIFE = 30;
const MIN_AREA = 1400;
/** 阵型分界（面积，像素²）：小于 SMALL 是杀阵，小于 LARGE 是困阵，再大是聚灵阵 */
const SMALL = 7000, LARGE = 20000;

export const enum Kind { Kill = 0, Trap = 1, Gather = 2 }
export const KIND_NAME = [L('杀阵', 'Killing Array'), L('困阵', 'Binding Array'), L('聚灵阵', 'Qi-Gathering Array')];
export const KIND_COLOR = [0x4fd6e0, 0xb48cff, 0xffe14a];
const KIND_TIP = [L('阵中剑雨不停', 'Swords rain inside without end'), L('阵中妖怪寸步难行', 'Demons inside can barely move'), L('阵中斩妖灵气翻倍', 'Kills inside give double qi')];

export interface FormHero {
  idx: number; x: number; y: number; down: boolean;
  /** 阵旗功法等级，0 表示没学 */
  lv: number; evo: boolean;
  dmg: number; cnt: number; dur: number; area: number;
}

export interface FormHost<E extends { x: number; y: number; dead: boolean; boss: boolean }> {
  img(tex: string): Img;
  free(i: Img): void;
  heroes(): FormHero[];
  query(x: number, y: number, r: number, cb: (e: E) => void): void;
  hit(heroIdx: number, e: E, dmg: number, x: number, y: number): void;
  say(text: string, color: string, heroIdx: number): void;
  sfx(name: 'chest' | 'hit' | 'ult', heroIdx: number): void;
  ring(x: number, y: number, r: number, color: number): void;
}

interface Flag { img: Img; x: number; y: number; life: number; owner: number }
interface Trail { x: number; y: number; d: number; on: boolean }
interface Drop { img: Img; x: number; y: number; t: number; form: Form }
interface Form {
  kinds: Kind[]; pts: number[]; owner: number; joint: boolean;
  x0: number; y0: number; x1: number; y1: number; area: number; k: number;
  life: number; ml: number; tick: number; dmg: number; imgs: Img[];
}

export function inPoly(pts: number[], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
    const xi = pts[i], yi = pts[i + 1], xj = pts[j], yj = pts[j + 1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

export function polyArea(pts: number[]): number {
  let a = 0;
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) a += pts[j] * pts[i + 1] - pts[i] * pts[j + 1];
  return Math.abs(a) / 2;
}

/** 面积对应的阵型，以及同一阵型内的威力系数（面积越小越高，0.7 ~ 1.6） */
export function kindOf(area: number): { kind: Kind; k: number } {
  const [lo, hi, kind] = area < SMALL ? [MIN_AREA, SMALL, Kind.Kill] : area < LARGE ? [SMALL, LARGE, Kind.Trap] : [LARGE, LARGE * 2.5, Kind.Gather];
  const f = Math.min(1, Math.max(0, (area - lo) / (hi - lo)));
  return { kind, k: 1.6 - 0.9 * f };
}

export class Formations<E extends { x: number; y: number; dead: boolean; boss: boolean }> {
  flags: Flag[] = [];
  forms: Form[] = [];
  private drops: Drop[] = [];
  private trail = new Map<number, Trail>();
  private told = false;

  constructor(private host: FormHost<E>) {}

  reset(): void {
    for (const f of this.flags) this.host.free(f.img);
    for (const f of this.forms) for (const i of f.imgs) this.host.free(i);
    for (const d of this.drops) this.host.free(d.img);
    this.flags = []; this.forms = []; this.drops = []; this.trail.clear();
  }

  update(dt: number): void {
    const heroes = this.host.heroes();
    for (const h of heroes) this.walk(h);
    for (const h of heroes) if (h.lv && !h.down) this.tryClose(h, heroes);
    for (const f of this.flags) {
      f.life -= dt;
      f.img.setAlpha(f.life < 4 && Math.floor(f.life * 6) % 2 ? 0.4 : 1);
    }
    if (this.flags.some((f) => f.life <= 0)) this.flags = this.flags.filter((f) => (f.life > 0 ? true : (this.host.free(f.img), false)));
    for (const f of this.forms) this.tickForm(f, dt);
    if (this.forms.some((f) => f.life <= 0)) this.forms = this.forms.filter((f) => (f.life > 0 ? true : (f.imgs.forEach((i) => this.host.free(i)), false)));
    this.updateDrops(dt);
  }

  /** 走过的距离攒够就插一面旗 */
  private walk(h: FormHero): void {
    let t = this.trail.get(h.idx);
    if (!t) { t = { x: h.x, y: h.y, d: 0, on: false }; this.trail.set(h.idx, t); }
    if (!h.lv || h.down) { t.x = h.x; t.y = h.y; t.d = 0; return; }
    if (!t.on) { t.on = true; t.x = h.x; t.y = h.y; t.d = FLAG_SPACING; }
    t.d += Math.hypot(h.x - t.x, h.y - t.y);
    t.x = h.x; t.y = h.y;
    if (t.d < FLAG_SPACING) return;
    t.d = 0;
    const mine = this.flags.filter((f) => f.owner === h.idx);
    while (mine.length >= h.cnt) {
      const old = mine.shift()!;
      this.host.free(old.img);
      this.flags.splice(this.flags.indexOf(old), 1);
    }
    // 旗杆在图的左侧、杆底在下方，挪一下让杆底落在插旗点
    const img = this.host.img('flag0').setPosition(snap(h.x) + 3, Math.round(h.y) - 5).setDepth(Math.round(h.y) - 1);
    if (h.idx === 1) img.setTint(0xc8e0ff);
    this.flags.push({ img, x: h.x, y: h.y, life: FLAG_LIFE, owner: h.idx });
    if (!this.told && mine.length >= 2) { this.told = true; this.host.say(L('绕一圈回到旧阵旗旁，即可成阵', 'Loop back to an old flag to form an array'), '#6fe0c0', h.idx); }
  }

  private tryClose(h: FormHero, heroes: FormHero[]): void {
    const mine = this.flags.filter((f) => f.owner === h.idx);
    const near = (f: Flag, x: number, y: number) => Math.abs(f.x - x) < CLOSE_R && Math.abs(f.y - y) < CLOSE_R && Math.hypot(f.x - x, f.y - y) < CLOSE_R;
    // 自己绕一圈：回到第 i 面旗旁，i 之后至少还有两面
    for (let i = 0; i <= mine.length - 3; i++) {
      if (!near(mine[i], h.x, h.y)) continue;
      if (this.make(h, mine.slice(i), false)) return;
    }
    // 双人合围：我站在队友的旗 j 旁，队友（或队友最新插的旗）在我的旗 i 旁
    for (const o of heroes) {
      if (o.idx === h.idx || o.down) continue;
      const theirs = this.flags.filter((f) => f.owner === o.idx);
      const last = theirs[theirs.length - 1];
      for (let j = 0; j < theirs.length - 1; j++) {
        if (!near(theirs[j], h.x, h.y)) continue;
        for (let i = 0; i < mine.length - 1; i++) {
          if (!near(mine[i], o.x, o.y) && !near(mine[i], last.x, last.y)) continue;
          const chain = [...mine.slice(i), ...theirs.slice(j)];
          if (chain.length >= 3 && this.make(h, chain, true)) return;
        }
      }
    }
  }

  private make(h: FormHero, chain: Flag[], joint: boolean): boolean {
    const pts = chain.flatMap((f) => [f.x, f.y]);
    const area = polyArea(pts);
    if (area < MIN_AREA) return false;
    const { kind, k } = kindOf(area);
    const kinds = h.evo ? [Kind.Kill, Kind.Trap, Kind.Gather] : [kind];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]); }
    const ml = h.dur * (joint ? 1.3 : 1) * (h.evo ? 1.3 : 1);
    const color = KIND_COLOR[kind];
    for (const f of chain) {
      this.flags.splice(this.flags.indexOf(f), 1);
      f.img.setTint(color);
    }
    this.forms.push({ kinds, pts, owner: h.idx, joint, x0, y0, x1, y1, area, k: k * (joint ? 1.25 : 1), life: ml, ml, tick: 0, dmg: h.dmg, imgs: chain.map((f) => f.img) });
    const name = h.evo ? L('周天星斗大阵', 'Grand Star Array') : (joint ? L('合围·', 'Joint ') : '') + KIND_NAME[kind];
    this.host.say(`${name}${L('　', ' · ')}${h.evo ? L('三阵合一', 'three arrays in one') : KIND_TIP[kind]}`, '#' + color.toString(16).padStart(6, '0'), h.idx);
    this.host.ring((x0 + x1) / 2, (y0 + y1) / 2, Math.max(x1 - x0, y1 - y0) / 2, color);
    this.host.sfx('chest', h.idx);
    return true;
  }

  private tickForm(f: Form, dt: number): void {
    f.life -= dt;
    if (!f.kinds.includes(Kind.Kill)) return;
    f.tick -= dt;
    if (f.tick > 0) return;
    // 剑雨：每 0.2 秒落 1~3 把剑，大阵多落几把
    f.tick = 0.2;
    const n = 1 + Math.min(2, Math.floor(f.area / 3000));
    for (let s = 0; s < n; s++) {
      for (let tries = 0; tries < 8; tries++) {
        const x = f.x0 + Math.random() * (f.x1 - f.x0), y = f.y0 + Math.random() * (f.y1 - f.y0);
        if (!inPoly(f.pts, x, y)) continue;
        const img = this.host.img('sword0').setRotation(Math.PI).setPosition(snap(x), snap(y - 40)).setDepth(Math.round(y) + 20);
        this.drops.push({ img, x, y, t: 0.18, form: f });
        break;
      }
    }
  }

  private updateDrops(dt: number): void {
    const heroes = this.host.heroes();
    for (const d of this.drops) {
      d.t -= dt;
      d.img.setY(snap(d.y - Math.max(0, d.t) * 220));
      if (d.t > 0) continue;
      const f = d.form;
      const area = heroes.find((h) => h.idx === f.owner)?.area ?? 1;
      const r = 13 * area;
      this.host.query(d.x, d.y, r, (e) => this.host.hit(f.owner, e, f.dmg * f.k, d.x, d.y));
      this.host.ring(d.x, d.y, r, KIND_COLOR[Kind.Kill]);
      this.host.free(d.img);
    }
    this.drops = this.drops.filter((d) => d.t > 0);
  }

  /** 困阵里的移动速度倍率 */
  slowAt(x: number, y: number, boss: boolean): number {
    let m = 1;
    for (const f of this.forms) {
      if (!f.kinds.includes(Kind.Trap) || x < f.x0 || x > f.x1 || y < f.y0 || y > f.y1 || !inPoly(f.pts, x, y)) continue;
      const slow = Math.min(0.8, 0.6 * f.k) * (boss ? 0.5 : 1);
      m = Math.min(m, 1 - slow);
    }
    return m;
  }

  /** 聚灵阵里斩妖的灵气倍率 */
  xpAt(x: number, y: number): number {
    let m = 1;
    for (const f of this.forms) {
      if (!f.kinds.includes(Kind.Gather) || x < f.x0 || x > f.x1 || y < f.y0 || y > f.y1 || !inPoly(f.pts, x, y)) continue;
      m = Math.max(m, 1 + f.k);
    }
    return m;
  }

  /** 发给队友画连线和阵面：fc 每人一条旗链，fm 每个阵 [颜色序号..., 剩余比例×100, 坐标...] */
  net(): { fc: number[][]; fm: number[][] } {
    const by = new Map<number, number[]>();
    for (const f of this.flags) {
      const a = by.get(f.owner) ?? [];
      a.push(Math.round(f.x), Math.round(f.y));
      by.set(f.owner, a);
    }
    return {
      fc: [...by.values()],
      fm: this.forms.map((f) => [f.kinds.length > 1 ? 3 : f.kinds[0], Math.round((100 * f.life) / f.ml), ...f.pts.map(Math.round)]),
    };
  }
}

/** 画旗链和阵面；房主和队友都用这一份 */
export function drawFormations(v: Vfx, lm: LightMap, data: { fc: number[][]; fm: number[][] }, now: number): void {
  for (const c of data.fc)
    for (let i = 2; i < c.length; i += 2) v.beam(c[i - 2], c[i - 1] - 10, c[i], c[i + 1] - 10, 5, 0x6fe0c0, 0.7, false);
  for (const f of data.fm) {
    const [kind, left] = f, n = (f.length - 2) / 2;
    if (n < 1) continue;
    const col = kind === 3 ? KIND_COLOR[Math.floor(now * 2) % 3] : KIND_COLOR[kind];
    const fade = Math.min(1, left / 15), pulse = 0.5 + 0.5 * Math.sin(now * 5);
    let cx = 0, cy = 0, near = 1e9;
    for (let i = 2; i < f.length; i += 2) { cx += f[i] / n; cy += f[i + 1] / n; }
    for (let i = 0; i < n; i++) {
      const x1 = f[2 + i * 2], y1 = f[3 + i * 2], j = (i + 1) % n, x2 = f[2 + j * 2], y2 = f[3 + j * 2];
      // the wall of the array on the ground, and the thread of light between the flag tips
      v.beam(x1, y1, x2, y2, 12, col, (0.6 + 0.3 * pulse) * fade, false, UNDER);
      v.beam(x1, y1, x2, y2, 3, 0xffffff, (0.5 + 0.3 * pulse) * fade, true, UNDER);
      v.beam(x1, y1 - 10, x2, y2 - 10, 3.5, 0xffffff, 0.6 * fade, false);
      const L = Math.hypot(x2 - x1, y2 - y1) || 1;
      near = Math.min(near, Math.abs((x2 - x1) * (y1 - cy) - (x1 - cx) * (y2 - y1)) / L);
      lm.add(x1, y1, 46, col, 0.7 * fade);
    }
    // the circle fits inside the array, so it never claims ground the array does not hold
    if (near > 6) v.circle('fx-bagua', cx, cy, near * 0.95, col, (0.55 + 0.2 * pulse) * fade, now * 0.25);
    lm.add(cx, cy, near * 1.8, col, 0.6 * fade);
  }
}

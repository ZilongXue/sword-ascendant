// 夺取神通：斩杀 Boss 可夺其绝招（主动，自动施放），精英掉落的精魄可夺其词缀（被动）。
// 内容表、图标和施放逻辑都在这里；GameScene 只通过 SeizeCtx 提供伤害、特效等原语。

import { ICONS, SPRITES, type Sprite } from './art';
import { AFFIXES, type School } from './data';
import { L } from '../i18n';

export type MoveId = 'bloodDemon' | 'fox' | 'roc' | 'stoneGeneral' | 'taotie' | 'zhulong' | 'painter';

export const MOVE_SLOTS = 2;
export const SOUL_SLOTS = 2;
export const MOVE_MAX = 5;
export const SOUL_MAX = 3;
/** 精英被斩时掉落精魄的几率 */
export const SOUL_DROP = 0.35;

export interface MoveDef { name: string; boss: string; tags: School[]; cd: (l: number) => number; desc: (l: number) => string }

export const MOVES: Record<MoveId, MoveDef> = {
  bloodDemon: {
    name: L('血河倒卷', 'Blood River Reversal'), boss: L('血魔老祖', 'Blood Demon Patriarch'), tags: ['body'], cd: (l) => Math.max(4, 7 - 0.5 * (l - 1)),
    desc: (l) => L(`向四周放出两轮 ${4 + l} 道血光，命中回复气血`, `Two waves of ${4 + l} blood beams in all directions; hits heal you`),
  },
  fox: {
    name: L('狐火环', 'Foxfire Ring'), boss: L('九尾妖狐', 'Nine-Tailed Fox'), tags: ['fire'], cd: (l) => Math.max(3, 5.5 - 0.5 * (l - 1)),
    desc: (l) => L(`放出两圈 ${14 + 2 * l} 枚可穿透的狐火，被烧到的妖怪迷惑减速`, `Two rings of ${14 + 2 * l} piercing foxfires; burned demons are charmed and slowed`),
  },
  roc: {
    name: L('九天雷暴', 'Ninefold Thunderstorm'), boss: L('雷翼鹏王', 'Thunderwing Roc King'), tags: ['thunder'], cd: (l) => Math.max(4.5, 8 - 0.6 * (l - 1)),
    desc: (l) => L(`以自身为中心引下 ${l >= 3 ? 7 : 5}×${l >= 3 ? 7 : 5} 棋盘落雷，分两轮劈下`, `Calls a ${l >= 3 ? 7 : 5}×${l >= 3 ? 7 : 5} checkerboard of lightning around you in two waves`),
  },
  stoneGeneral: {
    name: L('山崩地裂', 'Earthsplitter'), boss: L('石魔将', 'Stone Demon General'), tags: ['body'], cd: (l) => Math.max(5, 8.5 - 0.6 * (l - 1)),
    desc: (l) => L(`震出 ${l >= 3 ? 8 : 4} 道地裂，裂缝上的妖怪定身 ${(1 + 0.2 * l).toFixed(1)} 秒`, `Opens ${l >= 3 ? 8 : 4} fissures; demons on them are rooted for ${(1 + 0.2 * l).toFixed(1)}s`),
  },
  taotie: {
    name: L('饕餮吞天', 'Sky-Devouring Maw'), boss: L('饕餮', 'Taotie'), tags: ['array'], cd: (l) => Math.max(5, 9 - 0.6 * (l - 1)),
    desc: (l) => L(`在妖群中张开巨口，把 ${80 + 10 * l} 范围内的妖怪吸到一处，随后一口嚼碎`, `Opens a giant maw in the horde, sucks in demons within ${80 + 10 * l} and crunches them in one bite`),
  },
  zhulong: {
    name: L('烛照九幽', 'Torchlight of the Nine Depths'), boss: L('烛龙', 'Zhulong'), tags: ['fire'], cd: (l) => Math.max(4, 7.5 - 0.5 * (l - 1)),
    desc: (l) => L(`睁眼吐出一道烛火，绕身横扫一周${l >= 3 ? '两次' : ''}，烧穿沿途妖怪`, `Opens its eye and sweeps a beam of candlefire around you${l >= 3 ? ' twice' : ''}, burning through every demon in its path`),
  },
  painter: {
    name: L('泼墨山河', 'Ink-Splashed Landscape'), boss: L('画中仙', 'Painted Immortal'), tags: ['array'], cd: (l) => Math.max(4, 7 - 0.5 * (l - 1)),
    desc: (l) => L(`泼出 ${2 + l} 团浓墨落进妖群，墨里的妖怪定身 ${(1.2 + 0.2 * l).toFixed(1)} 秒`, `Splashes ${2 + l} blots of ink into the horde; demons in the ink are rooted for ${(1.2 + 0.2 * l).toFixed(1)}s`),
  },
};

export interface SoulDef { name: string; desc: (l: number) => string }
export const SOULS: Record<string, SoulDef> = {
  shield: { name: L('护盾精魄', 'Shield Essence'), desc: (l) => L(`护盾 +${l} 层，回充更快`, `+${l} shield layer(s), faster recharge`) },
  split: { name: L('分裂精魄', 'Splitting Essence'), desc: (l) => L(`斩妖时 ${15 * l}% 几率从尸身迸出 3 道剑气`, `Kills have a ${15 * l}% chance to burst 3 sword qi from the corpse`) },
  berserk: { name: L('狂暴精魄', 'Berserk Essence'), desc: (l) => L(`气血低于一半时伤害 +${25 * l}%，移速 +10%`, `Below half HP: damage +${25 * l}%, move speed +10%`) },
  swift: { name: L('迅捷精魄', 'Swift Essence'), desc: (l) => L(`移速 +${8 * l}%，冷却 -${5 * l}%`, `Move speed +${8 * l}%, cooldown -${5 * l}%`) },
  ward: { name: L('抗性精魄', 'Ward Essence'), desc: (l) => L(`受到伤害 -${7 * l}%`, `Damage taken -${7 * l}%`) },
};

export interface SeizeSlot { id: MoveId; l: number; cd: number }
export interface SeizeOffer { kind: 'move' | 'soul'; id: string }
/** the parts of a hero this module reads and writes */
export interface SeizeHolder {
  x: number; y: number; hp: number; mhp: number;
  seized: SeizeSlot[]; souls: Map<string, number>; seizeQ: SeizeOffer[];
}

/** one choice on the seize card: take into a free slot, level up, replace slot i, or skip */
export type SeizeAction = 'take' | 'up' | 'skip' | `rep${number}`;

export function seizeActions(h: SeizeHolder, o: SeizeOffer): SeizeAction[] {
  const move = o.kind === 'move';
  const lvl = move ? h.seized.find((s) => s.id === o.id)?.l : h.souls.get(o.id);
  if (lvl !== undefined) return lvl < (move ? MOVE_MAX : SOUL_MAX) ? ['up', 'skip'] : ['skip'];
  const n = move ? h.seized.length : h.souls.size;
  if (n < (move ? MOVE_SLOTS : SOUL_SLOTS)) return ['take', 'skip'];
  return [...Array.from({ length: n }, (_, i) => `rep${i}` as SeizeAction), 'skip'];
}

export interface SeizeCard { icon: string; name: string; tags: School[]; level: string; isNew: boolean; desc: string; hint?: { text: string; strong: boolean } }

const moveIcon = (id: string) => `seize-${id}`;
const soulIcon = (id: string) => `soul-${id}`;
export const seizeIcon = (o: SeizeOffer) => (o.kind === 'move' ? moveIcon(o.id) : soulIcon(o.id));

export const SKIP_STONES = 20;

export function describeSeize(h: SeizeHolder, o: SeizeOffer, a: SeizeAction): SeizeCard {
  if (a === 'skip') return { icon: 'stone', name: L('放它散去', 'Let It Fade'), tags: [], level: '', isNew: false, desc: L(`不夺取，本局结算 +${SKIP_STONES} 灵石`, `Don't seize it; +${SKIP_STONES} spirit stones at the end of the run`) };
  const move = o.kind === 'move';
  const name = move ? MOVES[o.id as MoveId].name : SOULS[o.id].name;
  const tags = move ? MOVES[o.id as MoveId].tags : [];
  const desc = (l: number) => (move ? MOVES[o.id as MoveId].desc(l) : SOULS[o.id].desc(l));
  const cur = move ? h.seized.find((s) => s.id === o.id)?.l ?? 0 : h.souls.get(o.id) ?? 0;
  if (a === 'up') return { icon: seizeIcon(o), name, tags, level: `Lv ${cur} → ${cur + 1}`, isNew: false, desc: desc(cur + 1) };
  const base: SeizeCard = { icon: seizeIcon(o), name, tags, level: move ? L(`夺自${MOVES[o.id as MoveId].boss}`, `Seized from ${MOVES[o.id as MoveId].boss}`) : L('精魄', 'Essence'), isNew: true, desc: desc(1) };
  if (a === 'take') {
    base.hint = { text: move ? L(`神通每隔 ${MOVES[o.id as MoveId].cd(1).toFixed(1)} 秒自动施放，最多夺 ${MOVE_SLOTS} 门`, `Casts itself every ${MOVES[o.id as MoveId].cd(1).toFixed(1)}s; hold up to ${MOVE_SLOTS}`) : L(`被动生效，最多夺 ${SOUL_SLOTS} 种`, `Passive; hold up to ${SOUL_SLOTS}`), strong: true };
    return base;
  }
  const i = Number(a.slice(3));
  const old = move ? MOVES[h.seized[i].id].name : SOULS[[...h.souls.keys()][i]].name;
  base.hint = { text: L(`替换掉「${old}」`, `Replaces "${old}"`), strong: true };
  return base;
}

/** apply the chosen action; returns a short label for toasts */
export function applySeize(h: SeizeHolder, o: SeizeOffer, a: SeizeAction): string {
  if (a === 'skip') return '';
  const move = o.kind === 'move';
  if (move) {
    const id = o.id as MoveId;
    if (a === 'up') { const s = h.seized.find((x) => x.id === id)!; s.l++; return `${MOVES[id].name} Lv${s.l}`; }
    const slot: SeizeSlot = { id, l: 1, cd: 1.5 };
    if (a === 'take') h.seized.push(slot);
    else h.seized[Number(a.slice(3))] = slot;
    return MOVES[id].name;
  }
  if (a === 'up') { const l = h.souls.get(o.id)! + 1; h.souls.set(o.id, l); return `${SOULS[o.id].name} Lv${l}`; }
  if (a !== 'take') h.souls.delete([...h.souls.keys()][Number(a.slice(3))]);
  h.souls.set(o.id, 1);
  return SOULS[o.id].name;
}

// ---------------------------------------------------------------- passive hooks
export interface SoulStats { spd: number; cd: number; dr: number; shieldMax: number; shieldCd: number }

export function applySouls(S: SoulStats, souls: Map<string, number>): void {
  const l = (id: string) => souls.get(id) ?? 0;
  S.spd *= 1 + 0.08 * l('swift');
  S.cd *= 1 - 0.05 * l('swift');
  S.dr = Math.min(0.5, S.dr + 0.07 * l('ward'));
  if (l('shield')) { S.shieldMax += l('shield'); S.shieldCd = Math.min(S.shieldCd, 10 - l('shield')); }
}

/** damage multiplier from 狂暴精魄 */
export function soulMight(h: SeizeHolder): number {
  const l = h.souls.get('berserk');
  return l && h.hp < h.mhp * 0.5 ? 1 + 0.25 * l : 1;
}

export function soulSpeed(h: SeizeHolder): number {
  return h.souls.get('berserk') && h.hp < h.mhp * 0.5 ? 1.1 : 1;
}

// ---------------------------------------------------------------- casting
export interface Foe { x: number; y: number; r: number; dead: boolean; boss: boolean; cc?: number; ccK?: number }

/** what the scene lends this module; every effect is host-side and reaches the guest through the scene's own sync */
export interface SeizeCtx<H extends SeizeHolder, E extends Foe> {
  level(): number;
  live(): boolean;
  query(x: number, y: number, r: number, cb: (e: E) => void): void;
  nearest(x: number, y: number, r: number): E | null;
  hurt(e: E, dmg: number, by: H, tags: School[], x: number, y: number, kb: number): void;
  strike(by: H, x: number, y: number, r: number, dmg: number): void;
  bolt(by: H, x: number, y: number, ang: number, speed: number, dmg: number, pierce: number, tex: string, tint: number, tags: School[], onHit?: (e: E) => void): void;
  beamFx(x: number, y: number, ang: number, len: number, w: number, color: number, life: number): void;
  ring(x: number, y: number, r: number, color: number): void;
  burst(x: number, y: number, color: number, n: number, speed: number): void;
  heal(h: H, v: number): void;
  shake(ms: number, k: number, h: H): void;
  sound(name: 'zap' | 'boom' | 'strike' | 'ult' | 'dash', h: H): void;
  later(ms: number, fn: () => void): void;
  /** drag every enemy near (x, y) toward it; k is the share of the distance closed */
  pull(x: number, y: number, r: number, k: number): void;
  blast(by: H, x: number, y: number, r: number, dmg: number, tags: School[]): void;
  fx(kind: 'vortex' | 'ink' | 'pillar', x: number, y: number, r: number, color: number, life: number): void;
  random(h: H): E | null;
}

const TAU = Math.PI * 2;
const R = Math.random;

export class SeizeSystem<H extends SeizeHolder, E extends Foe> {
  constructor(private c: SeizeCtx<H, E>) {}

  /** per-frame: cool down every seized move and cast the ready ones */
  tick(h: H, dt: number, cdMul: number): void {
    for (const s of h.seized) {
      s.cd -= dt;
      if (s.cd > 0) continue;
      if (!this.c.nearest(h.x, h.y, 150)) { s.cd = 0.4; continue; }
      s.cd = MOVES[s.id].cd(s.l) * cdMul;
      this.cast(h, s.id, s.l);
    }
  }

  /** base damage for a seized move: grows with realm and with the move's own level */
  private dmg(l: number, k: number): number { return (14 + 4 * this.c.level()) * (1 + 0.3 * (l - 1)) * k; }

  cast(h: H, id: MoveId, l: number): void {
    const c = this.c;
    switch (id) {
      case 'bloodDemon': {
        const n = 4 + l, len = 150 + 10 * l, d = this.dmg(l, 1.1), off = R() * TAU;
        for (let w = 0; w < 2; w++)
          c.later(w * 320, () => {
            if (!c.live()) return;
            for (let i = 0; i < n; i++) this.beam(h, h.x, h.y, off + (i * TAU) / n + (w * TAU) / (2 * n), len, 9, d, ['body'], 0xd0203a, (e) => {
              if (!e.boss || R() < 0.5) c.heal(h, 0.6);
            });
            c.sound('dash', h);
          });
        c.shake(120, 0.004, h);
        break;
      }
      case 'fox': {
        const n = 14 + 2 * l, d = this.dmg(l, 0.55), slow = 1.2 + 0.2 * l;
        for (let w = 0; w < 2; w++)
          c.later(w * 380, () => {
            if (!c.live()) return;
            const off = R() * TAU;
            for (let i = 0; i < n; i++)
              c.bolt(h, h.x, h.y, off + (i * TAU) / n, 120, d, 3, 'foxfire0', 0xffb070, ['fire'], (e) => { e.cc = Math.max(e.cc ?? 0, slow); e.ccK = 0.4; });
            c.sound('zap', h);
          });
        c.ring(h.x, h.y, 26, 0xff9ad8);
        break;
      }
      case 'roc': {
        const half = l >= 3 ? 3 : 2, S = 30, d = this.dmg(l, 0.9), par = R() < 0.5 ? 0 : 1;
        const cx = h.x, cy = h.y;
        for (let wave = 0; wave < 2; wave++)
          c.later(250 + wave * 450, () => {
            if (!c.live()) return;
            for (let i = -half; i <= half; i++)
              for (let j = -half; j <= half; j++) {
                if (((i + j + 8) % 2 === par) !== (wave === 0)) continue;
                if (i === 0 && j === 0) continue;
                c.strike(h, cx + i * S, cy + j * S * 0.8, 16, d);
              }
          });
        c.ring(cx, cy, S * (half + 0.5), 0x8ad8ff);
        break;
      }
      case 'stoneGeneral': {
        const n = l >= 3 ? 8 : 4, len = 130 + 10 * l, d = this.dmg(l, 1.4), stun = 1 + 0.2 * l, off = R() < 0.5 ? 0 : TAU / 8;
        c.ring(h.x, h.y, 34, 0xc8a070);
        c.later(180, () => {
          if (!c.live()) return;
          for (let i = 0; i < n; i++) this.beam(h, h.x, h.y, off + (i * TAU) / n, len, 11, d, ['body'], 0xb08040, (e) => { e.cc = Math.max(e.cc ?? 0, stun); e.ccK = 0; });
          c.shake(260, 0.01, h);
          c.sound('boom', h);
        });
        break;
      }
      case 'taotie': {
        const tg = c.random(h) ?? c.nearest(h.x, h.y, 150);
        if (!tg) break;
        const x = tg.x, y = tg.y, r = 80 + 10 * l, d = this.dmg(l, 2.2);
        c.fx('vortex', x, y, r, 0x9a6ad0, 1.1);
        for (let i = 0; i < 5; i++) c.later(i * 180, () => { if (c.live()) c.pull(x, y, r, 0.35); });
        c.later(1000, () => {
          if (!c.live()) return;
          c.blast(h, x, y, 34 + 3 * l, d, ['array']);
          c.burst(x, y, 0xc8a0ff, 18, 90);
          c.shake(160, 0.006, h);
          c.sound('boom', h);
        });
        c.sound('dash', h);
        break;
      }
      case 'zhulong': {
        const n = 16, len = 120 + 12 * l, d = this.dmg(l, 0.7), turns = l >= 3 ? 2 : 1;
        const tg = c.nearest(h.x, h.y, 150), a0 = tg ? Math.atan2(tg.y - h.y, tg.x - h.x) : R() * TAU;
        c.fx('pillar', h.x, h.y, 14, 0xffa040, 0.4);
        for (let i = 0; i < n * turns; i++)
          c.later(i * 55, () => {
            if (!c.live()) return;
            this.beam(h, h.x, h.y, a0 + (i * TAU) / n, len, 8, d, ['fire'], 0xff7a30);
            if (i % 4 === 0) c.sound('zap', h);
          });
        break;
      }
      case 'painter': {
        const n = 2 + l, d = this.dmg(l, 1.3), stun = 1.2 + 0.2 * l;
        for (let i = 0; i < n; i++)
          c.later(i * 140, () => {
            if (!c.live()) return;
            const tg = c.random(h);
            if (!tg) return;
            const x = tg.x, y = tg.y;
            c.fx('ink', x, y, 30, 0x1a1a28, 0.9);
            c.query(x, y, 30, (e) => { c.hurt(e, d, h, ['array'], x, y, 0); e.cc = Math.max(e.cc ?? 0, stun); e.ccK = 0; });
          });
        c.sound('dash', h);
        break;
      }
    }
  }

  /** damage every enemy along a line from (x, y) */
  private beam(h: H, x: number, y: number, ang: number, len: number, w: number, dmg: number, tags: School[], color: number, onHit?: (e: E) => void): void {
    const ux = Math.cos(ang), uy = Math.sin(ang);
    this.c.beamFx(x, y, ang, len, w, color, 0.35);
    this.c.query(x + (ux * len) / 2, y + (uy * len) / 2, len / 2, (e) => {
      const px = e.x - x, py = e.y - y, along = px * ux + py * uy;
      if (along < 0 || along > len || Math.abs(px * uy - py * ux) > w + e.r) return;
      this.c.hurt(e, dmg, h, tags, x, y, 1.5);
      onHit?.(e);
    });
    this.c.burst(x + ux * len, y + uy * len, color, 6, 50);
  }

  /** 分裂精魄: called when this hero kills something */
  onKill(h: H, x: number, y: number): void {
    const l = h.souls.get('split');
    if (!l || R() >= 0.15 * l) return;
    const tg = this.c.nearest(x, y, 120);
    const a0 = tg ? Math.atan2(tg.y - y, tg.x - x) : R() * TAU;
    for (let i = -1; i <= 1; i++) this.c.bolt(h, x, y, a0 + i * 0.35, 210, 6 + 2 * this.c.level(), 2, 'qi0', 0x7fffa0, ['sword']);
  }
}

// ---------------------------------------------------------------- art
const mv = (rows: string[], pal: Record<string, string>): Sprite => ({ rows, pal });
Object.assign(ICONS, {
  [moveIcon('bloodDemon')]: mv(['a..a..a.', '.a.a.a..', '..bbb...', 'aabcbaa.', '..bbb...', '.a.a.a..', 'a..a..a.', '........'], { a: '#d0203a', b: '#ff6070', c: '#ffe0e6' }),
  [moveIcon('fox')]: mv(['..a.a...', '.a...a..', 'a..b..a.', '..bcb...', 'a..b..a.', '.a...a..', '..a.a...', '........'], { a: '#ff8a3d', b: '#ffb0e0', c: '#ffffff' }),
  [moveIcon('roc')]: mv(['a.a.a.a.', '.b.b.b..', 'a.a.a.a.', '.b.c.b..', 'a.a.a.a.', '.b.b.b..', 'a.a.a.a.', '........'], { a: '#5ab8ff', b: '#2a4a8a', c: '#ffe14a' }),
  [moveIcon('taotie')]: mv(['.aaaaaa.', 'abbbbbba', 'ab.cc.ba', 'abcddcba', 'abcddcba', 'ab.cc.ba', 'abbbbbba', '.aaaaaa.'], { a: '#3a2a5a', b: '#9a6ad0', c: '#e0c8ff', d: '#ffffff' }),
  [moveIcon('zhulong')]: mv(['...a....', '..aba...', '.abcba..', 'abcdcba.', '.abcba..', '..aba...', '...a....', '........'], { a: '#c03a1a', b: '#ff7a30', c: '#ffd060', d: '#ffffff' }),
  [moveIcon('painter')]: mv(['......a.', '.....ab.', '....ab..', '...ab...', '.aaa....', 'acca....', 'acca....', '.aa.....'], { a: '#1a1a28', b: '#c8a070', c: '#4a4a60' }),
  [moveIcon('stoneGeneral')]: mv(['...a....', '...a....', '...a....', 'aaabaaa.', '...a....', '...a....', '...a....', '........'], { a: '#8a6a3a', b: '#ffd070' }),
});
const soulRows = ['...a....', '..aba...', '..abba..', '.abccba.', '.abccba.', '..abba..', '...aa...', '........'];
for (const [id, a] of Object.entries(AFFIXES)) ICONS[soulIcon(id)] = { rows: soulRows, pal: { a: '#3a2a4a', b: a.color, c: '#ffffff' } };

/** the dropped 精魄: white so the scene can tint it with the affix colour */
const SOUL: Sprite = { rows: ['..a..', '.aba.', 'abcba', 'abcba', '.aaa.'], pal: { a: '#b8b8c8', b: '#e8e8f0', c: '#ffffff' } };
SPRITES.soul = [SOUL];

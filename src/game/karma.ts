// 因果业力：一条善恶轴。滥杀积业力，放生灵兽积功德；走到尽头分别入魔、证道，各有专属功法和神通。
// 这里只放数据、数值和纯函数，战斗里的调用都在 GameScene 的「因果业力」一节。
import { ICONS, SPRITES, type Sprite } from './art';
import { ENEMIES, SKILLS, type Stats } from './data';
import { L } from '../i18n';

/** -1 入魔，0 未定，1 证道 */
export type Path = -1 | 0 | 1;

export interface KarmaState {
  /** -100（业力）… +100（功德） */
  v: number;
  path: Path;
  freed: number;
  slain: number;
  /** 功德到 60 时送的一次续命，每局一次 */
  blessed: boolean;
}

export const newKarma = (): KarmaState => ({ v: 0, path: 0, freed: 0, slain: 0, blessed: false });

export const KARMA = {
  /** 普通斩妖与精英只把轴推到这里为止，更深的业力要靠误杀灵兽、斩正道、立心魔誓约 */
  killFloor: -60,
  kill: -0.012,
  elite: -0.5,
  boss: 5,
  hunter: -4,
  beastKill: -15,
  beastFree: 15,
  curse: -10,
  thunder: 8,
  /** 业力到这里开始刷正道追兵 */
  hunterAt: -40,
  hunterEvery: 50,
  beastFirst: 45,
  beastEvery: 60,
  beastLife: 30,
  freeR: 26,
  freeTime: 1.5,
  shieldAt: 30,
  blessAt: 60,
} as const;

/** 把一次因果加到轴上，返回是否刚好触发入魔或证道 */
export function addKarma(k: KarmaState, d: number, soft = false): Path {
  if (soft && d < 0) d = Math.max(d, Math.min(0, KARMA.killFloor - k.v));
  k.v = Math.max(-100, Math.min(100, k.v + d));
  if (k.path) return 0;
  if (k.v <= -100) return (k.path = -1);
  if (k.v >= 100) return (k.path = 1);
  return 0;
}

/** 0..1：入魔程度与证道程度 */
export const demonOf = (k: KarmaState) => Math.max(0, -k.v) / 100;
export const daoOf = (k: KarmaState) => Math.max(0, k.v) / 100;

/** 加在 HeroStats 上的修正 */
export function karmaMods(k: KarmaState): { might: number; xpMul: number; regen: number; shield: number } {
  const d = demonOf(k), g = daoOf(k);
  return {
    might: (1 + 0.3 * d) * (k.path === -1 ? 1.25 : 1),
    xpMul: 1 + 0.25 * d,
    regen: 0.6 * g + (k.path === 1 ? 0.6 : 0),
    shield: (k.v >= KARMA.shieldAt ? 1 : 0) + (k.path === 1 ? 1 : 0),
  };
}

/** 结算灵石倍率：功德越高越多 */
export const stoneMul = (k: KarmaState) => 1 + 0.3 * daoOf(k) + (k.path === 1 ? 0.2 : 0);

/** 天雷劫：业力越重，雷越狠 */
export const thunderMul = (ks: KarmaState[]) => 1 + 0.6 * Math.max(0, ...ks.map(demonOf));

export function karmaLabel(k: KarmaState): string {
  if (k.path === -1) return L('入魔', 'Demonic');
  if (k.path === 1) return L('证道', 'Enlightened');
  const v = Math.round(k.v);
  return v < 0 ? L(`业力 ${-v}`, `Sin ${-v}`) : v > 0 ? L(`功德 ${v}`, `Merit ${v}`) : L('因果未定', 'Karma unsettled');
}

export function karmaSummary(k: KarmaState): string {
  return L(
    `${karmaLabel(k)}${k.path ? `（${k.v < 0 ? '业力' : '功德'} ${Math.abs(Math.round(k.v))}）` : ''} · 放生 ${k.freed} · 误杀 ${k.slain}`,
    `${karmaLabel(k)}${k.path ? ` (${k.v < 0 ? 'Sin' : 'Merit'} ${Math.abs(Math.round(k.v))})` : ''} · Freed ${k.freed} · Wrongly slain ${k.slain}`,
  );
}

export const HERO_TINT: Record<Path, number> = { [-1]: 0xff8a8a, 0: 0, 1: 0xfff0b0 };
export const PATH_COLOR: Record<Path, string> = { [-1]: '#ff3050', 0: '#f0c060', 1: '#ffe080' };
export const ULT_NAME: Record<Path, string> = { [-1]: L('血祭', 'Blood Rite'), 0: L('神通', 'Divine'), 1: L('佛光', 'Buddha Light') };

// ---------------------------------------------------------------- 专属功法
/** 只有走上对应道途的人才会在升级里看到 */
export const PATH_SKILL: Record<string, Path> = { bloodNova: -1, goldenBell: 1 };
export const pathSkillOf = (p: Path) => Object.keys(PATH_SKILL).find((id) => PATH_SKILL[id] === p);
export const skillAllowed = (id: string, k: KarmaState) => !PATH_SKILL[id] || PATH_SKILL[id] === k.path;

Object.assign(SKILLS, {
  bloodNova: {
    name: L('血煞魔光', 'Blood Fiend Light'), tags: ['body', 'fire'], desc: L('魔功：周身爆开血光，伤及四周妖怪并吸其精血回复气血', 'Demonic art: blood light bursts around you, harming nearby demons and draining their essence to heal you'),
    stats: (l: number): Stats => ({ dmg: 18 + 6 * (l - 1), r: Math.min(100, 50 + 3 * (l - 1)), cd: Math.max(1.2, 3 * 0.94 ** (l - 1)) }),
  },
  goldenBell: {
    name: L('天罡金钟', 'Heavenly Golden Bell'), tags: ['body', 'array'], desc: L('正道：金钟罩体一震，定住四周妖怪，震散来袭的弹幕', 'Righteous art: a golden bell rings around you, freezing nearby demons and shattering incoming projectiles'),
    stats: (l: number): Stats => ({ dmg: 12 + 4 * (l - 1), r: Math.min(110, 55 + 3 * (l - 1)), cd: Math.max(2, 5 * 0.94 ** (l - 1)) }),
  },
});

/** 血煞魔光每次至多吸这么多血 */
export const NOVA_HEAL = { per: 0.6, cap: 6 };
export const BELL_STUN = 1.2;

// ---------------------------------------------------------------- 灵兽与正道追兵
Object.assign(ENEMIES, {
  deer: { name: L('灵鹿', 'Spirit Deer'), sprite: 'deer', hp: 40, spd: 18, dmg: 0, xp: 6, r: 6, color: '#f6e2b0', from: 1e9, weight: 0 },
  kit: { name: L('小灵狐', 'Spirit Fox Kit'), sprite: 'kit', hp: 30, spd: 22, dmg: 0, xp: 6, r: 5, color: '#ffffff', from: 1e9, weight: 0 },
  hunter: { name: L('正道剑修', 'Righteous Swordsman'), sprite: 'hunter', hp: 26, spd: 30, dmg: 10, xp: 3, r: 5, color: '#8ad8ff', from: 1e9, weight: 0, ranged: true },
});
export const BEASTS = ['deer', 'kit'];

/** 灵兽慢慢踱步，有人靠近时被安抚停下 */
export function beastMove(t: number, ph: number, calm: boolean, spd: number): [number, number] {
  if (calm) return [0, 0];
  const a = ph + Math.sin(t * 0.4 + ph) * 2.2;
  return [Math.cos(a) * spd, Math.sin(a) * spd * 0.8];
}

export const beastLabel = (name: string, prog: number) =>
  prog > 0 ? `${L('放生', 'Freeing')} ${'▮'.repeat(Math.ceil(prog * 5))}${'▯'.repeat(5 - Math.ceil(prog * 5))}` : L(`${name} · 靠近放生`, `${name} · stay close to free`);

// ---------------------------------------------------------------- 像素图
const DEER_PAL = { a: '#4a3020', b: '#c89860', c: '#f6e2b0', d: '#ffffff', e: '#1a1010', f: '#8ad8ff' };
const deerTop = [
  '.f.f........',
  '.aba........',
  '..aa........',
  '.abba.......',
  'aebba.......',
  '.abbbaaaaaa.',
  '..abbbbcbba.',
  '..abcbbbcba.',
  '...abbbbba..',
];
const DEER: Sprite[] = [
  { rows: [...deerTop, '...a.a.a.a..', '...a.a.a.a..'], pal: DEER_PAL },
  { rows: [...deerTop, '..a..a.a..a.', '..a..a.a..a.'], pal: DEER_PAL },
];
const KIT_PAL = { a: '#6a6070', b: '#ffffff', c: '#e8e4f0', e: '#1a1010', f: '#ffb0c8' };
const kitTop = [
  'a.a.......',
  'abba......',
  'aebba..aa.',
  '.afba.abba',
  '..abbbbcba',
  '..abcbbba.',
];
const KIT: Sprite[] = [
  { rows: [...kitTop, '...a.a.a..'], pal: KIT_PAL },
  { rows: [...kitTop, '..a.a.a.a.'], pal: KIT_PAL },
];
const HUNTER_PAL = { a: '#0a0a14', b: '#2a2a3a', c: '#f2c9a0', d: '#222233', e: '#d8ecff', f: '#2a6ad0', g: '#8ad8ff' };
const hunterTop = [
  '....aa....g..',
  '...abba...g..',
  '..abbbba..g..',
  '..abbbbba.g..',
  '..accccca.g..',
  '..acdccda.g..',
  '..accccca.f..',
  '...aaccaa.a..',
  '..aeeeeeeaa..',
  '.aeegffgeea..',
  'aceeeffeeea..',
  '.aeeeffeeea..',
  '.aeeeeeeeea..',
];
const HUNTER: Sprite[] = [
  { rows: [...hunterTop, '..ae....ea...', '..aa....aa...'], pal: HUNTER_PAL },
  { rows: [...hunterTop, '...ae..ea....', '...aa..aa....'], pal: HUNTER_PAL },
];
Object.assign(SPRITES, { deer: DEER, kit: KIT, hunter: HUNTER });

const ic = (rows: string[], a: string, b: string, c = '#ffffff'): Sprite => ({ rows, pal: { a, b, c } });
Object.assign(ICONS, {
  bloodNova: ic(['..a..a..', '.a.bb.a.', 'a.bccb.a', '.bccccb.', '.bccccb.', 'a.bccb.a', '.a.bb.a.', '..a..a..'], '#8a1020', '#ff4050', '#ffd0d0'),
  goldenBell: ic(['...aa...', '..abba..', '.abbbba.', '.abccba.', '.abbbba.', 'abbbbbba', 'aaaaaaaa', '...cc...'], '#a07a20', '#f0c060', '#fff6c4'),
});

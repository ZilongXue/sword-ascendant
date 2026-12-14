// 宗门：局外成长。灵石在每局结束时结算，用来买永久修炼和解锁起手功法。
const META_KEY = 'sword-ascendant-meta-v1';

export interface Meta {
  stones: number; total: number; up: Record<string, number>; owned: string[]; start: string; runs: number; map: string; cleared: string[];
  /** 每张图通关过的最高轮回境 */
  lunhui: Record<string, number>;
  /** 开局要选的轮回境（0 = 不入轮回） */
  lh: number;
  /** 周天等级 */
  zt: number;
  /** 当前角色与已解锁角色 */
  hero: string; heroes: string[];
}

export interface Upgrade { id: string; name: string; icon: string; max: number; base: number; desc: (l: number) => string }

export const UPGRADES: Upgrade[] = [
  { id: 'might', name: '道心', icon: 'swordHeart', max: 5, base: 40, desc: (l) => `全部伤害 +${l * 6}%` },
  { id: 'body', name: '淬体', icon: 'immortalBody', max: 5, base: 35, desc: (l) => `气血上限 +${l * 10}%` },
  { id: 'armor', name: '金身', icon: 'armor', max: 3, base: 80, desc: (l) => `每次受伤减免 ${l} 点` },
  { id: 'regen', name: '回春', icon: 'fireLotus', max: 3, base: 60, desc: (l) => `每秒回复 ${(l * 0.4).toFixed(1)} 气血` },
  { id: 'pill', name: '丹道', icon: 'pill', max: 3, base: 40, desc: (l) => `丹药回血 +${l * 25}%，掉率 +${l * 20}%` },
  { id: 'guard', name: '护体', icon: 'gangQi', max: 2, base: 90, desc: (l) => `常驻 ${l} 层罡气护盾，12 秒回充一层` },
  { id: 'spd', name: '身法', icon: 'windStep', max: 5, base: 30, desc: (l) => `移动速度 +${l * 4}%` },
  { id: 'mag', name: '灵觉', icon: 'gatherQi', max: 4, base: 25, desc: (l) => `拾取范围 +${l * 20}%` },
  { id: 'xp', name: '悟道', icon: 'insight', max: 5, base: 45, desc: (l) => `灵气获取 +${l * 8}%` },
  { id: 'reroll', name: '天机', icon: 'reroll', max: 3, base: 70, desc: (l) => `每局刷新次数 +${l}` },
  { id: 'luck', name: '福缘', icon: 'luck', max: 4, base: 50, desc: (l) => `灵石收获 +${l * 15}%` },
  { id: 'revive', name: '续命', icon: 'revive', max: 2, base: 200, desc: (l) => `每局可复活 ${l} 次` },
];

export const START_SKILLS = ['swordQi', 'flyingSword', 'palmThunder', 'thunderTalisman', 'samadhiFire', 'fireLotus', 'vajraFist'];
export const UNLOCK_COST = 150;

export const upCost = (u: Upgrade, l: number) => Math.round(u.base * (l + 1) * (1 + l * 0.35));

export function loadMeta(): Meta {
  const d: Meta = { stones: 0, total: 0, up: {}, owned: ['swordQi'], start: 'swordQi', runs: 0, map: 'qingyun', cleared: [], lunhui: {}, lh: 0, zt: 0, hero: 'jianke', heroes: ['jianke'] };
  try {
    const m = JSON.parse(localStorage.getItem(META_KEY) || 'null') as Partial<Meta> | null;
    if (m) Object.assign(d, m);
  } catch { /* storage unavailable */ }
  if (!d.owned.includes('swordQi')) d.owned.push('swordQi');
  if (!d.owned.includes(d.start)) d.start = 'swordQi';
  if (!d.heroes.includes('jianke')) d.heroes.push('jianke');
  if (!d.heroes.includes(d.hero)) d.hero = 'jianke';
  return d;
}

export function saveMeta(m: Meta): void {
  try { localStorage.setItem(META_KEY, JSON.stringify(m)); } catch { /* storage unavailable */ }
}

export const lv = (m: Meta, id: string) => m.up[id] ?? 0;

/** 结算：斩妖、坚持时间、斩杀 Boss 都给灵石 */
export function settle(m: Meta, t: number, kills: number, bossKills: number, mul = 1, bonus = 0): number {
  const raw = (kills / 6 + t / 5 + bossKills * 40) * mul + bonus;
  const got = Math.floor(raw * (1 + 0.15 * lv(m, 'luck')));
  m.stones += got;
  m.total += got;
  m.runs++;
  saveMeta(m);
  return got;
}

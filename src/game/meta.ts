// 宗门：局外成长。灵石在每局结束时结算，用来买永久修炼和解锁起手功法。
import { L } from '../i18n';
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
  /** 登仙塔最高过了几层；斩仙台最多连斩几个、全胜的最佳用时（秒，0 = 还没全胜过） */
  tower: number; rush: { n: number; time: number };
}

export interface Upgrade { id: string; name: string; icon: string; max: number; base: number; desc: (l: number) => string }

export const UPGRADES: Upgrade[] = [
  { id: 'might', name: L('道心', 'Dao Heart'), icon: 'swordHeart', max: 5, base: 40, desc: (l) => L(`全部伤害 +${l * 6}%`, `All damage +${l * 6}%`) },
  { id: 'body', name: L('淬体', 'Body Tempering'), icon: 'immortalBody', max: 5, base: 35, desc: (l) => L(`气血上限 +${l * 10}%`, `Max HP +${l * 10}%`) },
  { id: 'armor', name: L('金身', 'Golden Body'), icon: 'armor', max: 3, base: 80, desc: (l) => L(`每次受伤减免 ${l} 点`, `Each hit deals ${l} less damage`) },
  { id: 'regen', name: L('回春', 'Rejuvenation'), icon: 'fireLotus', max: 3, base: 60, desc: (l) => L(`每秒回复 ${(l * 0.4).toFixed(1)} 气血`, `Regen ${(l * 0.4).toFixed(1)} HP/s`) },
  { id: 'pill', name: L('丹道', 'Alchemy'), icon: 'pill', max: 3, base: 40, desc: (l) => L(`丹药回血 +${l * 25}%，掉率 +${l * 20}%`, `Pill healing +${l * 25}%, drop rate +${l * 20}%`) },
  { id: 'guard', name: L('护体', 'Guardian Qi'), icon: 'gangQi', max: 2, base: 90, desc: (l) => L(`常驻 ${l} 层罡气护盾，12 秒回充一层`, `${l} permanent gang qi shield layer(s), one recharges every 12s`) },
  { id: 'spd', name: L('身法', 'Footwork'), icon: 'windStep', max: 5, base: 30, desc: (l) => L(`移动速度 +${l * 4}%`, `Move speed +${l * 4}%`) },
  { id: 'mag', name: L('灵觉', 'Spirit Sense'), icon: 'gatherQi', max: 4, base: 25, desc: (l) => L(`拾取范围 +${l * 20}%`, `Pickup range +${l * 20}%`) },
  { id: 'xp', name: L('悟道', 'Enlightenment'), icon: 'insight', max: 5, base: 45, desc: (l) => L(`灵气获取 +${l * 8}%`, `Qi gain +${l * 8}%`) },
  { id: 'reroll', name: L('天机', 'Heaven\'s Secret'), icon: 'reroll', max: 3, base: 70, desc: (l) => L(`每局刷新次数 +${l}`, `+${l} reroll(s) per run`) },
  { id: 'luck', name: L('福缘', 'Fortune'), icon: 'luck', max: 4, base: 50, desc: (l) => L(`灵石收获 +${l * 15}%`, `Spirit stones +${l * 15}%`) },
  { id: 'revive', name: L('续命', 'Extended Life'), icon: 'revive', max: 2, base: 200, desc: (l) => L(`每局可复活 ${l} 次`, `Revive ${l} time(s) per run`) },
];

export const START_SKILLS = ['swordQi', 'flyingSword', 'palmThunder', 'thunderTalisman', 'samadhiFire', 'fireLotus', 'vajraFist'];
export const UNLOCK_COST = 150;
/** 开局就能选的角色，其余在宗门解锁 */
export const FREE_HEROES = ['jianke', 'douli', 'baifa'];

export const upCost = (u: Upgrade, l: number) => Math.round(u.base * (l + 1) * (1 + l * 0.35));

export function loadMeta(): Meta {
  const d: Meta = { stones: 0, total: 0, up: {}, owned: ['swordQi', 'flyingSword'], start: 'flyingSword', runs: 0, map: 'qingyun', cleared: [], lunhui: {}, lh: 0, zt: 0, hero: 'jianke', heroes: [...FREE_HEROES], tower: 0, rush: { n: 0, time: 0 } };
  try {
    const m = JSON.parse(localStorage.getItem(META_KEY) || 'null') as Partial<Meta> | null;
    if (m) Object.assign(d, m);
  } catch { /* storage unavailable */ }
  if (!d.owned.includes('swordQi')) d.owned.push('swordQi');
  if (!d.owned.includes(d.start)) d.start = 'swordQi';
  for (const id of FREE_HEROES) if (!d.heroes.includes(id)) d.heroes.push(id);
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

// 通关之后：轮回境（开局前选的高难档）、周天（不封顶的修炼）和可选角色。
// 只放数据和纯函数；GameScene 在开局、刷怪、结算几处读这里，宗门 / 开始界面负责展示。

import type { Meta } from './meta';
import { L } from '../i18n';

// ---------------------------------------------------------------- 轮回境
export interface LunhuiTier { n: number; name: string; rule: string }

/** 规则逐档叠加：选 IV 档就同时带 I–IV 的全部规则 */
export const LUNHUI: LunhuiTier[] = [
  { n: 1, name: L('轮回 I', 'Samsara I'), rule: L('妖魔气血 +50%', 'Demon HP +50%') },
  { n: 2, name: L('轮回 II', 'Samsara II'), rule: L('开局即劫数一重', 'Start at Tribulation 1') },
  { n: 3, name: L('轮回 III', 'Samsara III'), rule: L('精英多带一个词缀', 'Elites get one extra affix') },
  { n: 4, name: L('轮回 IV', 'Samsara IV'), rule: L('丹药回血减半', 'Pills heal half as much') },
  { n: 5, name: L('轮回 V', 'Samsara V'), rule: L('每只 Boss 至少带两种后期机制', 'Every boss has at least two late-game mechanics') },
  { n: 6, name: L('轮回 VI', 'Samsara VI'), rule: L('没有刷新次数，精英小队多一只', 'No rerolls; elite squads get one more member') },
];
export const LUNHUI_MAX = LUNHUI.length;
export const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

/** 灵石倍率：每档 +30% */
export const lunhuiStoneMul = (n: number) => 1 + 0.3 * n;
/** 某张图某一档第一次通关的奖励 */
export const lunhuiFirstBonus = (n: number, mapTier: number) => Math.round(200 * n * mapTier);

/** 这张图通关过的最高轮回境；-1 表示还没通关过（不能选轮回境） */
export function lunhuiBest(m: Meta, map: string): number {
  if (!m.cleared.includes(map)) return -1;
  return m.lunhui?.[map] ?? 0;
}
/** 这张图现在能选到第几档：通关过的最高档 + 1 */
export function lunhuiOpen(m: Meta, map: string): number {
  return Math.min(LUNHUI_MAX, lunhuiBest(m, map) + 1);
}
/** 所有地图里通关过的最高档，决定周天的上限 */
export function lunhuiPeak(m: Meta): number {
  return Math.max(0, ...Object.values(m.lunhui ?? {}));
}

/** 战斗里用到的规则开关，n 是本局选的档 */
export const lh = {
  hp: (n: number) => (n >= 1 ? 1.5 : 1),
  jie0: (n: number) => (n >= 2 ? 1 : 0),
  affix: (n: number) => (n >= 3 ? 1 : 0),
  pill: (n: number) => (n >= 4 ? 0.5 : 1),
  mechMin: (n: number) => (n >= 5 ? 2 : 0),
  noReroll: (n: number) => n >= 6,
  squad: (n: number) => (n >= 6 ? 1 : 0),
  /** 精英血量下限：全队这么多秒的输出（1.5 秒起，每档 +0.5 秒） */
  eliteSec: (n: number) => 1 + 0.5 * n,
};

/** 通用伤害倍率（道心、剑心、周天、悟道等相乘）的软上限，超出部分开平方 */
export const MIGHT_SOFT = 2.5;

// ---------------------------------------------------------------- 周天
/** 每级：全部伤害 +1%，气血上限 +1% */
export const ZT_STEP = 0.01;
/** 上限：10 级起步，每通关一档轮回境再开 10 级 */
export const ztCap = (m: Meta) => 10 + 10 * lunhuiPeak(m);
export const ztCost = (l: number) => 200 + 50 * l;

// ---------------------------------------------------------------- 角色
export interface HeroDef {
  id: string;
  name: string;
  /** 选中时自动换成这门起手功法（藏经阁里仍可再换） */
  start: string;
  cost: number;
  perk: string;
  cost2: string;
  /** 贴图名：走路 `<sprite>0-3`，打坐 `<sprite>Sit0` */
  sprite: string;
}

export const HEROES: HeroDef[] = [
  { id: 'jianke', name: L('御剑仙人', 'Sword Rider'), sprite: 'hero', start: 'flyingSword', cost: 0, perk: L('投射物 +1', 'Projectiles +1'), cost2: L('没有代价', 'No drawback') },
  { id: 'douli', name: L('斗笠剑客', 'Straw-Hat Swordsman'), sprite: 'heroHat', start: 'swordQi', cost: 0, perk: L('全部伤害 +15%', 'All damage +15%'), cost2: L('没有代价', 'No drawback') },
  { id: 'baifa', name: L('白发剑仙', 'White-Haired Sage'), sprite: 'heroFox', start: 'samadhiFire', cost: 0, perk: L('灵气获取 +15%，每秒回复 0.5 气血', 'Qi gain +15%, regen 0.5 HP/s'), cost2: L('没有代价', 'No drawback') },
  { id: 'tianshi', name: L('天师', 'Celestial Master'), sprite: 'heroTao', start: 'palmThunder', cost: 400, perk: L('暴击率 +15%，暴击时 25% 几率引下天雷', 'Crit rate +15%; crits have a 25% chance to call heavenly lightning'), cost2: L('气血上限 -25%', 'Max HP -25%') },
  { id: 'wuseng', name: L('武僧', 'Warrior Monk'), sprite: 'heroMonk', start: 'vajraFist', cost: 400, perk: L('气血上限 +50%，受击时震开周围妖怪', 'Max HP +50%; getting hit knocks back nearby demons'), cost2: L('移速 -10%，拾取范围 -30%', 'Move speed -10%, pickup range -30%') },
];
export const heroById = (id: string | undefined) => HEROES.find((h) => h.id === id) ?? HEROES[0];

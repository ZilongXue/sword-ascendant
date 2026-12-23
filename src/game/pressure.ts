// 后期小怪压力：围攻伤害、伤害曲线、天道压制、精英小队、阵型兽潮。
// 只放数值和小函数，GameScene 负责调用。

/** 同一只妖怪两次贴身伤害之间的间隔（秒） */
export const CONTACT_CD = 0.7;

/**
 * 被贴身打中后的全局无敌时间。前 5 分钟和以前一样是 0.6 秒，
 * 之后逐渐缩短到 0.12 秒：被一群妖怪围住时每只都能打到你。
 */
export function contactInv(t: number, jie: number): number {
  const k = Math.min(1, Math.max(0, (t - 300) / 420));
  return Math.max(0.1, 0.6 - 0.48 * k - 0.02 * jie);
}

/** 单次伤害超过最大气血的这个比例时，才给完整的 0.6 秒无敌 */
export const HEAVY_HIT = 0.15;

/** 妖怪伤害倍率：前 5 分钟线性，之后加一个平方项，跟上血量的增长 */
export function dmgMul(t: number): number {
  const late = Math.max(0, (t - 300) / 300);
  return 1 + t / 200 + late * late;
}

/** 天道压制：每重劫数，所有回复 -12%（最低剩四成），护盾回充慢 15% */
export function healMul(jie: number): number {
  return Math.max(0.4, 1 - 0.12 * jie);
}
export function shieldCdMul(jie: number): number {
  return 1 + 0.15 * jie;
}

/** 精英小队：6 分钟后两只一队，12 分钟后三只，每重劫数再多一只，最多五只 */
export function squadSize(t: number, jie: number): number {
  const base = t < 360 ? 1 : t < 720 ? 2 : 3;
  return Math.min(5, base + jie);
}
export function eliteGap(t: number): number {
  return t < 720 ? 60 : 45;
}

/** 词缀数量：小队里的每只精英都带 */
export function affixCount(t: number): number {
  return t < 300 ? 1 : t < 720 ? 2 : 3;
}

/** 特殊妖怪（夔牛、火狻猊、墨麒麟）：5 分钟后开始，越往后越频繁、一次越多 */
export const SPECIAL_FROM = 300;
export function specialGap(t: number, jie: number): number {
  return Math.max(6, 20 - (t - SPECIAL_FROM) / 40 - 2 * jie);
}
export function specialCount(t: number, jie: number): number {
  return Math.min(8, 2 + Math.floor((t - SPECIAL_FROM) / 150) + jie);
}

import { L } from '../i18n';

export type Wave = 'ring' | 'double' | 'stampede' | 'wall' | 'pincer';
export const WAVE_NAME: Record<Wave, string> = {
  ring: L('妖潮合围', 'Demon Tide · Encirclement'),
  double: L('铁桶阵 · 两重合围', 'Iron Barrel · Double Ring'),
  stampede: L('妖群狂奔', 'Demon Stampede'),
  wall: L('妖墙压境', 'Wall of Demons'),
  pincer: L('两面夹击', 'Pincer Attack'),
};

/** 5 分钟前只有合围；之后随机阵型，不连着出同一种 */
export function pickWave(t: number, last: Wave | ''): Wave {
  if (t < 300) return 'ring';
  const all: Wave[] = ['ring', 'double', 'stampede', 'wall', 'pincer'];
  const pool = all.filter((w) => w !== last);
  return pool[(Math.random() * pool.length) | 0];
}

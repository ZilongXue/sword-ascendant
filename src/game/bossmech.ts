// 后期 Boss 通用机制：镇守 Boss 和通关后的 Boss 每只随机带几个，不靠数值，靠机制逼你应对。

import { L } from '../i18n';

export type Mech = 'tianfa' | 'eyes' | 'noheal' | 'frenzy';

export const MECH_NAME: Record<Mech, string> = {
  tianfa: L('破罡天罚', 'Shieldbreaker Judgment'),
  eyes: L('阵眼', 'Array Eyes'),
  noheal: L('禁疗领域', 'No-Heal Domain'),
  frenzy: L('狂暴天怒', 'Heavenly Wrath'),
};
export const MECH_TIP: Record<Mech, string> = {
  tianfa: L('天罚落下时躲进金色安全圈，护盾和闪避都挡不住', 'When judgment falls, get into the golden safe circle; shields and dodges won\'t save you'),
  eyes: L('限时打掉阵眼，否则 Boss 回血并放出弹幕', 'Destroy the array eyes in time, or the boss heals and unleashes a barrage'),
  noheal: L('Boss 身边的黑圈里不能回血，护盾也不回充', 'Inside the dark circle around the boss you can\'t heal and shields don\'t recharge'),
  frenzy: L('久战不下 Boss 会狂暴，弹幕一圈比一圈密', 'Drag the fight out and the boss goes berserk, each barrage denser than the last'),
};

/** 天罚：最大气血的这个比例，无视护盾、闪避和无敌 */
export const TIANFA_DMG = 0.45;
export const TIANFA_WARN = 2.4;
export const TIANFA_EVERY = 20;
export const SAFE_R = 22;

export const EYE_EVERY = 30;
export const EYE_TIME = 15;
export const EYE_N = 3;
/** 每个阵眼的血量占 Boss 最大血量的比例 */
export const EYE_HP = 0.05;
/** 阵眼没打完：Boss 回复的血量比例 */
export const EYE_HEAL = 0.2;

export const NOHEAL_R = 72;

/** 狂暴天怒：Boss 出场这么多秒后开始，弹幕间隔越来越短 */
export const FRENZY_AT = 75;
export function frenzyGap(age: number): number {
  return Math.max(1.1, 4 - (age - FRENZY_AT) / 15);
}
export function frenzyCount(age: number): number {
  return Math.min(28, 12 + Math.floor((age - FRENZY_AT) / 8));
}

/**
 * 第几只 Boss 带几个机制：前两只不带；镇守（第 3 只）带 2 个；
 * 通关后的 Boss 带 2 个，每两重劫数多 1 个，最多 4 个。
 */
export function mechCount(bossNo: number, cleared: boolean, jie: number): number {
  // 第一只 Boss 不带机制，第二只带一种，镇守和之后的带两种起
  if (bossNo < 3 && !cleared) return bossNo === 2 ? 1 : 0;
  return Math.min(4, 2 + Math.floor(jie / 2));
}

export function pickMechs(n: number): Mech[] {
  const all: Mech[] = ['tianfa', 'eyes', 'noheal', 'frenzy'];
  return all.sort(() => Math.random() - 0.5).slice(0, n);
}

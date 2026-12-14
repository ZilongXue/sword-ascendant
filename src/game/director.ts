// 天道：局内动态难度。小怪还没走近就被清光，新刷的小怪就越硬，直到它们又能走到你身边；
// 只放数值和纯函数，GameScene 在刷怪、击杀和每帧里调用。

export const DAO = {
  /** 这之前不调整，留给开局成长 */
  from: 90,
  /** 每秒最多涨 / 落多少：约 20 秒翻一倍，约 25 秒回落一半 */
  up: 1.035,
  down: 0.973,
  max: 80,
  /** 怪的伤害只跟着涨这个次方，主要压力来自「打不死、贴上来」 */
  dmgPow: 0.35,
};

/**
 * 看小怪死在哪：记录每只小怪死时离最近玩家的距离，除以画面半对角线（0 = 贴身，1 = 画面边缘）。
 * 平均值高，说明怪还没走近就被清光了（割草），新怪就变硬；平均值低，说明怪已经贴脸，就慢慢放松。
 * 怪越硬越能走近，所以这个量会自己回到目标附近，不会越调越离谱。
 */
export function daoTarget(lh: number): [number, number] {
  const mid = 0.4 - 0.02 * lh;
  return [mid - 0.05, mid + 0.05];
}

/** 每秒调一次：avg 是这一秒里被杀小怪的平均相对距离，n 是数量 */
export function daoStep(dao: number, t: number, lh: number, avg: number, n: number): number {
  if (t < DAO.from) return 1;
  const [lo, hi] = daoTarget(lh);
  let k = 1;
  if (n >= 3 && avg > hi) k = DAO.up;
  else if (n < 3 || avg < lo) k = DAO.down;
  return Math.min(DAO.max, Math.max(1, dao * k));
}

// 打坐顿悟：松开摇杆就盘膝打坐。坐得越久悟得越快，悟满一次换一次额外的功法选择。
// 代价：站着不动会被妖物围住；身边妖物多时心神不宁、进度变慢；挨打会打断入定并散去一部分进度。
// 纯逻辑 + 绘制辅助，GameScene 只在几个地方挂钩，联机时由房主模拟、把进度随快照发给队友。

import type Phaser from 'phaser';

const TAU = Math.PI * 2;

export const MED = {
  /** 松开摇杆多久后才算坐下（秒） */
  settle: 0.5,
  /** 速度随入定时长线性增长，这么多秒后到顶 */
  rampTime: 12,
  /** 顶速倍率 */
  maxRate: 4,
  /** 身边这个范围内的妖物算作「围攻」 */
  crowdR: 44,
  /** 围攻的妖物达到这个数，进度减半；再多就停滞 */
  crowdSlow: 4,
  crowdStop: 10,
  /** 挨打一次散去当前所需进度的这个比例 */
  hitLoss: 0.2,
};

export interface MedState {
  /** 没动的时间 */
  still: number;
  /** 已入定时间（坐下后才开始计） */
  sit: number;
  /** 当前顿悟进度，满 need() 触发 */
  prog: number;
  /** 本局已顿悟次数 */
  done: number;
  /** 待选的顿悟次数（和境界提升共用一个选卡队列，用它来改标题） */
  queued: number;
  /** 本局是否已提示过玩法 */
  told: boolean;
  /** 心神不宁（围攻中），给绘制用 */
  uneasy: boolean;
}

export const newMed = (): MedState => ({ still: 0, sit: 0, prog: 0, done: 0, queued: 0, told: false, uneasy: false });

/** 第 n 次顿悟所需进度（以「基础速度下的秒数」计）。第一次大约连续静坐 12 秒。 */
export const medNeed = (done: number): number => Math.round(30 * 1.4 ** done);

export const sitting = (m: MedState): boolean => m.sit > 0;

export const medFrac = (m: MedState): number => Math.min(1, m.prog / medNeed(m.done));

/** 当前速度倍率（给 UI 看） */
export const medRate = (m: MedState): number => 1 + (MED.maxRate - 1) * Math.min(1, m.sit / MED.rampTime);

/**
 * 每帧推进。moving：本帧有输入；crowd：身边妖物数。
 * 返回 true 表示刚刚顿悟一次。
 */
export function tickMed(m: MedState, moving: boolean, crowd: number, dt: number): boolean {
  if (moving) { m.still = 0; m.sit = 0; m.uneasy = false; return false; }
  m.still += dt;
  if (m.still < MED.settle) return false;
  m.sit += dt;
  m.uneasy = crowd >= MED.crowdSlow;
  const calm = crowd >= MED.crowdStop ? 0 : m.uneasy ? 0.5 : 1;
  m.prog += medRate(m) * calm * dt;
  const need = medNeed(m.done);
  if (m.prog < need) return false;
  m.prog -= need;
  m.done++;
  m.queued++;
  // 顿悟后心境回落，下一次重新积累速度
  m.sit = 0.01;
  return true;
}

/** 受到伤害：打断入定，散去一部分进度 */
export function medHit(m: MedState): void {
  if (!m.sit && !m.prog) return;
  m.prog = Math.max(0, m.prog - medNeed(m.done) * MED.hitLoss);
  m.sit = 0;
  m.still = 0;
}

/** 下线：放弃入定状态但保留进度 */
export function medStand(m: MedState): void { m.still = 0; m.sit = 0; m.uneasy = false; }

/** 快照里每个英雄附带的两个数：[进度 0..1, 入定状态 0=没坐 1=入定 2=心神不宁] + 速度倍率 */
export const medRow = (m: MedState): number[] => [+medFrac(m).toFixed(3), sitting(m) ? (m.uneasy ? 2 : 1) : 0, +medRate(m).toFixed(2)];

/**
 * 在英雄身上画打坐效果：脚下灵气圈、头顶进度弧。
 * u：脚下图层；o：上层；now：秒；puff：生成一颗上升的灵气粒子（调用方决定是否本地生成）。
 */
export function drawMed(
  u: Phaser.GameObjects.Graphics, o: Phaser.GameObjects.Graphics,
  x: number, y: number, frac: number, state: number, rate: number, now: number,
  puff: (x: number, y: number, color: number, vx: number, vy: number, life: number) => void,
): void {
  const col = state === 2 ? 0xff9a9a : 0xc8a8ff;
  if (state > 0) {
    const k = (rate - 1) / (MED.maxRate - 1);
    const pulse = 0.5 + 0.5 * Math.sin(now * (3 + 4 * k));
    const r = 14 + 4 * k;
    u.fillStyle(col, 0.08 + 0.08 * pulse).fillEllipse(x, y + 7, r * 2, r * 1.1);
    u.lineStyle(1, col, 0.35 + 0.3 * pulse).strokeEllipse(x, y + 7, r * 2, r * 1.1);
    // 八瓣莲印，随速度转快
    for (let i = 0; i < 8; i++) {
      const a = now * (0.6 + 1.6 * k) + (i * TAU) / 8;
      u.fillStyle(col, 0.7).fillRect(Math.round(x + Math.cos(a) * r * 0.9), Math.round(y + 7 + Math.sin(a) * r * 0.5), 1, 1);
    }
    if (Math.random() < 0.15 + 0.35 * k) puff(x + (Math.random() - 0.5) * 16, y + 4, Math.random() < 0.3 ? 0xffffff : col, (Math.random() - 0.5) * 6, -18 - 20 * k, 0.6 + Math.random() * 0.4);
  }
  if (frac > 0.005) {
    const cy = y - 15;
    o.lineStyle(3, 0x2a2238, 0.55).beginPath();
    o.arc(x, cy, 6, 0, TAU, false);
    o.strokePath();
    o.lineStyle(2, frac >= 0.999 ? 0xfff3a0 : col, state > 0 ? 0.95 : 0.55).beginPath();
    o.arc(x, cy, 6, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.02, frac), false);
    o.strokePath();
  }
}

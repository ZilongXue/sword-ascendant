// 角色和妖怪身上不断逸出的光屑：剑光、火苗、雷屑、墨点。按贴图名查表，所以联机时队友那边不用额外传数据。
interface Aura {
  /** 冒出的位置，占贴图宽高的比例（朝右时） */
  at: [number, number][];
  /** 冒出位置的散布，像素 */
  spread: number;
  c: number[];
  /** 初速：x 朝身后为负 */
  vx: number; vy: number;
  /** 每秒几粒 */
  rate: number;
  life: number;
  /** 夜里照亮周围：[半径, 颜色] */
  glow?: [number, number];
}

const FIRE = [0xff5a24, 0xff9a34, 0xffd860], ICE = [0x38d8f8, 0xa8f4ff], BOLT = [0x3aa0ff, 0xd8f6ff], VIOLET = [0xb070ff, 0xf0dcff], GOLD = [0xffb02c, 0xfff0a0];

export const AURAS: Record<string, Aura> = {
  hero: { at: [[0.35, 0.86], [0.6, 0.82], [0.85, 0.76]], spread: 6, c: [0x48e8ff, 0xc8fbff], vx: -34, vy: 3, rate: 16, life: 0.5, glow: [46, 0x48e8ff] },
  heroHat: { at: [[0.72, 0.42], [0.8, 0.26], [0.88, 0.1]], spread: 3, c: [0xff4a3a, 0xffc060], vx: -5, vy: -18, rate: 13, life: 0.5, glow: [42, 0xff6a3a] },
  heroFox: { at: [[0.86, 0.12]], spread: 4, c: [0x4ab4ff, 0xe6f8ff], vx: -8, vy: -20, rate: 11, life: 0.55, glow: [46, 0x4ab4ff] },
  heroTao: { at: [[0.84, 0.12]], spread: 6, c: VIOLET, vx: -6, vy: -10, rate: 11, life: 0.4, glow: [44, 0xb070ff] },
  heroMonk: { at: [[0.88, 0.12], [0.32, 0.6]], spread: 4, c: GOLD, vx: -8, vy: -20, rate: 13, life: 0.5, glow: [42, 0xffb02c] },
  zheng: { at: [[0.06, 0.4], [0.12, 0.2]], spread: 2, c: FIRE, vx: -8, vy: -10, rate: 1.4, life: 0.4 },
  spirit: { at: [[0.2, 0.25], [0.8, 0.25], [0.5, 0.9]], spread: 4, c: ICE, vx: 0, vy: 6, rate: 1.4, life: 0.5 },
  falcon: { at: [[0.2, 0.3]], spread: 4, c: GOLD, vx: -20, vy: 0, rate: 1, life: 0.3 },
  tiger: { at: [[0.6, 0.2]], spread: 5, c: ICE, vx: -6, vy: 6, rate: 1.2, life: 0.5 },
  bifang: { at: [[0.15, 0.7], [0.3, 0.2]], spread: 4, c: FIRE, vx: -12, vy: -8, rate: 2, life: 0.4 },
  suanni: { at: [[0.15, 0.2], [0.6, 0.15]], spread: 4, c: FIRE, vx: -14, vy: -16, rate: 5, life: 0.4 },
  turtle: { at: [[0.43, 0.08]], spread: 3, c: FIRE, vx: 0, vy: -26, rate: 3, life: 0.6 },
  lion: { at: [[0.88, 0.45]], spread: 2, c: FIRE, vx: 8, vy: 6, rate: 1.2, life: 0.4 },
  kui: { at: [[0.92, 0.08], [0.1, 0.65]], spread: 4, c: VIOLET, vx: 0, vy: -4, rate: 4, life: 0.35 },
  qilin: { at: [[0.1, 0.25], [0.5, 0.25]], spread: 7, c: BOLT, vx: -26, vy: -4, rate: 7, life: 0.35 },
  eye: { at: [[0.5, 0.5]], spread: 12, c: VIOLET, vx: 0, vy: -10, rate: 3, life: 0.5 },
  general: { at: [[0.36, 0.14], [0.6, 0.14], [0.84, 0.16]], spread: 6, c: FIRE, vx: 0, vy: -22, rate: 18, life: 0.7, glow: [80, 0xffa040] },
  boss: { at: [[0.15, 0.3], [0.85, 0.3], [0.5, 0.85]], spread: 14, c: [0xff3a50, 0xff8a7a, 0xffe0d0], vx: 0, vy: -14, rate: 20, life: 0.8, glow: [90, 0xff4a48] },
  fox: { at: [[0.08, 0.45], [0.2, 0.18], [0.32, 0.08], [0.45, 0.08]], spread: 5, c: [0x4a8cff, 0xd8f2ff], vx: -6, vy: -18, rate: 20, life: 0.6, glow: [80, 0x6aa8ff] },
  roc: { at: [[0.08, 0.3], [0.92, 0.3], [0.45, 0.08]], spread: 12, c: [0xffd83a, 0xfffbd0], vx: 0, vy: 8, rate: 20, life: 0.4, glow: [90, 0xffe070] },
  taotie: { at: [[0.5, 0.62], [0.15, 0.1], [0.85, 0.1]], spread: 5, c: [0x30e8c0, 0xdcfff2], vx: 0, vy: -16, rate: 14, life: 0.6, glow: [80, 0x30e8c0] },
  zhulong: { at: [[0.92, 0.6], [0.62, 0.25], [0.06, 0.45]], spread: 5, c: FIRE, vx: -8, vy: -22, rate: 22, life: 0.6, glow: [95, 0xffa040] },
  painter: { at: [[0.1, 0.35], [0.9, 0.12]], spread: 9, c: [0x14141e, 0x2e3044, 0x5c6078], vx: -8, vy: 14, rate: 16, life: 0.8, glow: [60, 0xd8f0f0] },
};

/** 贴图名去掉帧号；打坐用同一套 */
const base = new Map<string, Aura | null>();
const find = (tex: string): Aura | null => {
  let a = base.get(tex);
  if (a === undefined) { a = AURAS[tex.replace(/(Sit)?\d$/, '')] ?? null; base.set(tex, a); }
  return a;
};

/** 主角脚下光环的颜色；不是主角返回 0 */
export const heroRing = (tex: string): number => (tex.startsWith('hero') ? find(tex)?.glow?.[1] ?? 0 : 0);

interface Body { x: number; y: number; displayWidth: number; displayHeight: number; flipX: boolean; visible: boolean; alpha: number; rotation: number; texture: { key: string } }

/** 每帧对画面内的每个身影调一次。minor=false 时小怪不冒光屑（省性能） */
export function drawAura(
  o: Body, dt: number, scale: number, minor: boolean,
  puff: (x: number, y: number, color: number, vx: number, vy: number, life: number) => void,
  glow: (x: number, y: number, r: number, c: number, a: number) => void,
): void {
  const a = find(o.texture.key);
  if (!a || !o.visible || o.rotation) return;
  const dir = o.flipX ? -1 : 1, w = o.displayWidth, h = o.displayHeight;
  const spot = ([u, v]: [number, number]): [number, number] => [o.x + (u - 0.5) * w * dir, o.y + (v - 0.5) * h];
  if (a.glow) { const [x, y] = spot(a.at[0]); glow(x, y, a.glow[0], a.glow[1], 0.45); }
  else if (!minor) return;
  if (Math.random() >= a.rate * dt * scale) return;
  const [x, y] = spot(a.at[(Math.random() * a.at.length) | 0]), r = () => (Math.random() - 0.5) * 2;
  puff(x + r() * a.spread, y + r() * a.spread, a.c[(Math.random() * a.c.length) | 0], a.vx * dir + r() * 7, a.vy + r() * 7, a.life * (0.6 + Math.random() * 0.6));
}

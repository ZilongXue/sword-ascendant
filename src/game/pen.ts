// 隔着一层坐标映射往 G 上画：同一套造型，靠位移、形变、缩放得到走路、飘动、打坐的各帧。
import type { G } from './pix.ts';

export type Warp = (x: number, y: number) => [number, number];

export class Pen {
  private readonly g: G;
  private readonly w: Warp;
  /** 笔画粗细和方块大小的缩放；坐标的缩放由 warp 负责 */
  private readonly k: number;
  constructor(g: G, w: Warp, k = 1) { this.g = g; this.w = w; this.k = k; }
  area(p: number[][], c: string): this { this.g.area(p.map(([x, y]) => this.w(x, y)), c); return this; }
  stroke(p: number[][], c: string): this { this.g.stroke(p.map(([x, y, r]) => [...this.w(x, y), r * this.k]), c); return this; }
  ell(x: number, y: number, a: number, b: number, c: string): this { this.g.ell(...this.w(x, y), a * this.k, b * this.k, c); return this; }
  disc(x: number, y: number, r: number, c: string): this { return this.ell(x, y, r, r, c); }
  rect(x: number, y: number, w: number, h: number, c: string): this { this.g.rect(...this.w(x, y), w * this.k, h * this.k, c); return this; }
  dot(x: number, y: number, c: string): this { this.g.dot(...this.w(x, y), c); return this; }
}

/** 四帧一圈的摆动，-1..1 */
export const wag = (f: number, ph = 0): number => Math.sin((f / 4) * 2 * Math.PI + ph);

/** 一把剑：从 (x,y) 沿角度 a 伸出 l，半宽 w；c 剑身，e 发光的刃 */
export function blade(g: Pen, x: number, y: number, a: number, l: number, w: number, c: string, e: string): void {
  const u = Math.cos(a), v = Math.sin(a), at = (t: number, s: number) => [x + u * t - v * s, y + v * t + u * s];
  g.area([at(0, -w), at(l * 0.8, -w), at(l, 0), at(l * 0.8, w), at(0, w)], c).area([at(0, 0), at(l * 0.8, 0), at(l, 0), at(l * 0.8, w), at(0, w)], e);
}

// The drawing kit behind every sprite: chunky pixel art, one pixel per world unit. Shapes carry a
// palette letter; `shade` splits a shape into three flat tones (lit, base, shadow) with hard edges.
// No gradients, no soft auras, one ink colour for every contour: that is the look of the game.
// Pure data: no DOM / Phaser, so build scripts can use it too.

/** the ink every contour is drawn in */
export const INK = '#1a1b2e';

export type Pal = Record<string, string>;
export interface Sprite {
  /** hand-typed art: one letter per cell; empty for art drawn with G */
  rows: string[];
  pal: Pal;
  hd?: G;
}
export interface Bitmap { w: number; h: number; data: Uint8ClampedArray }

type RGBA = [number, number, number, number];
const cache = new Map<string, RGBA>();
export function rgba(c: string): RGBA {
  let v = cache.get(c);
  if (v) return v;
  if (c[0] === '#') {
    const n = (i: number) => parseInt(c.slice(i, i + 2), 16);
    v = [n(1), n(3), n(5), c.length > 7 ? n(7) : 255];
  } else {
    const m = c.match(/[\d.]+/g)!.map(Number);
    v = [m[0], m[1], m[2], Math.round((m[3] ?? 1) * 255)];
  }
  cache.set(c, v);
  return v;
}

const inside = (pts: number[][], x: number, y: number): boolean => {
  let r = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) r = !r;
  }
  return r;
};

/** where the light comes from: up and to the left */
const LX = -0.5, LY = -0.86;
/** how far a surface is probed for its edges, in pixels */
const REACH = 7;

export class G {
  /** size in pixels, including a margin so outlines are not clipped */
  readonly w: number;
  readonly h: number;
  private readonly pad: number;
  /** palette letter per pixel, '' = empty */
  private d: string[];
  /** light level per pixel, -1 (shadow side) .. 1 (lit side) */
  private tone: Float32Array;
  /** per shaded pixel: index + 1 into `ramps` */
  private ramp: Uint8Array;
  private ramps: [string, string][] = [];
  private edge = '';

  /** `pad`: empty cells around the drawing */
  constructor(w: number, h: number, pad = 1) {
    this.pad = pad;
    this.w = Math.ceil(w + pad * 2);
    this.h = Math.ceil(h + pad * 2);
    const n = this.w * this.h;
    this.d = Array<string>(n).fill('');
    this.tone = new Float32Array(n);
    this.ramp = new Uint8Array(n);
  }

  private plot(X: number, Y: number, c: string): void {
    if (X < 0 || Y < 0 || X >= this.w || Y >= this.h) return;
    const i = Y * this.w + X;
    this.d[i] = c === '.' ? '' : c;
    this.ramp[i] = 0;
  }
  /** run `fn` on every pixel of a logical box, with the pixel's centre in logical units */
  private scan(x0: number, y0: number, x1: number, y1: number, fn: (lx: number, ly: number) => boolean, c: string): this {
    const o = this.pad, a = Math.max(0, Math.floor((x0 + o))), b = Math.min(this.w - 1, Math.ceil((x1 + o + 1)));
    const t = Math.max(0, Math.floor((y0 + o))), s = Math.min(this.h - 1, Math.ceil((y1 + o + 1)));
    for (let Y = t; Y <= s; Y++) for (let X = a; X <= b; X++) if (fn((X + 0.5) - o - 0.5, (Y + 0.5) - o - 0.5)) this.plot(X, Y, c);
    return this;
  }

  /** one whole cell */
  set(x: number, y: number, c: string): this { return this.rect(x, y, 1, 1, c); }
  /** one pixel */
  dot(x: number, y: number, c: string): this { this.plot(Math.round((x + this.pad)), Math.round((y + this.pad)), c); return this; }
  rect(x: number, y: number, w: number, h: number, c: string): this {
    const X = Math.round((x + this.pad)), Y = Math.round((y + this.pad)), W = Math.max(1, Math.round(w)), H = Math.max(1, Math.round(h));
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) this.plot(X + i, Y + j, c);
    return this;
  }
  ell(cx: number, cy: number, rx: number, ry: number, c: string): this {
    const a = rx + 0.3, b = ry + 0.3;
    return this.scan(cx - a, cy - b, cx + a, cy + b, (x, y) => ((x - cx) / a) ** 2 + ((y - cy) / b) ** 2 <= 1, c);
  }
  disc(cx: number, cy: number, r: number, c: string): this { return this.ell(cx, cy, r, r, c); }
  /** thick polyline whose radius is interpolated between points: [x, y, r] */
  stroke(pts: number[][], c: string): this {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0, r0] = pts[i], [x1, y1, r1] = pts[i + 1];
      const dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy || 1e-6, m = Math.max(r0, r1) + 0.5;
      this.scan(Math.min(x0, x1) - m, Math.min(y0, y1) - m, Math.max(x0, x1) + m, Math.max(y0, y1) + m, (x, y) => {
        const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / len2));
        const r = r0 + (r1 - r0) * t + 0.3;
        return (x - x0 - dx * t) ** 2 + (y - y0 - dy * t) ** 2 <= r * r;
      }, c);
    }
    return this;
  }
  line(x0: number, y0: number, x1: number, y1: number, c: string): this { return this.stroke([[x0, y0, 0.1], [x1, y1, 0.1]], c); }
  poly(pts: number[][], c: string): this {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    return this.scan(Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1, (x, y) => inside(pts, x, y), c);
  }

  /** a filled shape including its border, so points can be given as the outermost cells */
  area(pts: number[][], c: string): this {
    this.poly(pts, c);
    pts.forEach(([x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]; this.line(x, y, u, v, c); });
    return this;
  }
  /** an ellipse given by its bounding box */
  oval(x0: number, y0: number, x1: number, y1: number, c: string): this { return this.ell((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, c); }

  /** model a colour region as a rounded surface: `light` towards the light, `dark` away from it.
   *  Regions already shaded are left alone, so later shapes of the same colour stay separate. */
  shade(base: string, light: string, dark: string, soft = 1): this {
    this.ramps.push([light, dark]);
    const id = this.ramps.length, { w, h, d, ramp } = this;
    const px: number[] = [];
    for (let i = 0; i < d.length; i++) if (d[i] === base && !ramp[i]) px.push(i);
    const on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[y * w + x] === base && (ramp[y * w + x] === 0 || ramp[y * w + x] === id);
    const run = (x: number, y: number, dir: number) => {
      for (let k = 1; k <= REACH * soft; k++) if (!on(Math.round(x + LX * dir * k), Math.round(y + LY * dir * k))) return k;
      return REACH * soft + 1;
    };
    for (const i of px) {
      const x = i % w, y = (i / w) | 0, lit = run(x, y, 1), dim = run(x, y, -1);
      // 1 at the lit edge, -1 at the shadow edge, flat across the middle of wide surfaces
      let t = lit > REACH * soft && dim > REACH * soft ? 0 : (dim - lit) / (dim + lit);
      if (lit > 5 && dim > 5) t *= 0.5;
      this.tone[i] = t > 0.42 ? 1 : t < -0.42 ? -1 : 0;
    }
    for (const i of px) ramp[i] = id;
    return this;
  }

  /** a one-pixel contour in ink */
  outline(c: string): this {
    this.edge = c;
    const { w, h, d } = this, add: number[] = [];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (d[i]) continue;
        if ((x && d[i - 1]) || (x < w - 1 && d[i + 1]) || (y && d[i - w]) || (y < h - 1 && d[i + w])) add.push(i);
      }
    for (const i of add) { d[i] = c; this.ramp[i] = c === 'o' ? 255 : 0; } // 'o' 总是墨线，别的字母按调色板上色
    return this;
  }

  /** deterministic stone / fur texture */
  speckle(base: string, c: string, density: number, seed = 7): this {
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const i = y * this.w + x;
        if (this.d[i] !== base || (Math.abs(Math.sin(x * 12.9898 + y * 78.233 + seed) * 43758.5453) % 1) >= density) continue;
        this.d[i] = c;
        this.ramp[i] = 0;
      }
    return this;
  }

  /** copy the left half onto the right half (for front-facing figures) */
  mirror(): this {
    const { w, h } = this;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w >> 1; x++) {
        const a = y * w + x, b = y * w + (w - 1 - x);
        this.d[b] = this.d[a]; this.tone[b] = this.tone[a]; this.ramp[b] = this.ramp[a];
      }
    return this;
  }

  /** lay another finished drawing of the same size over this one */
  stamp(top: G): this {
    for (let i = 0; i < this.d.length; i++) if (top.d[i]) { this.d[i] = top.d[i]; this.ramp[i] = top.ramp[i] === 255 ? 254 : 0; }
    return this;
  }

  sprite(pal: Pal): Sprite { return { rows: [], pal, hd: this }; }

  /** colour the drawing with a palette */
  render(pal: Pal): Bitmap {
    const { w, h, d, tone, ramp, ramps } = this;
    const out = new Uint8ClampedArray(w * h * 4);
    const ink = rgba(INK);
    for (let i = 0; i < d.length; i++) {
      if (!d[i]) continue;
      let col = pal[d[i]];
      if (!col) continue;
      let c = rgba(col);
      // a see-through contour (a ghost's) keeps its own colour
      if (ramp[i] >= 254 && d[i] === this.edge) c = c[3] < 255 ? c : ink;
      else if (ramp[i] && ramp[i] < 254 && tone[i]) {
        const [light, dark] = ramps[ramp[i] - 1];
        col = pal[tone[i] > 0 ? light : dark] ?? col;
        const al = c[3];
        c = [...rgba(col)];
        c[3] = al;
      }
      out.set(c, i * 4);
    }
    return { w, h, data: out };
  }
}

/** hand-typed art, one pixel per letter */
function flat(s: Sprite): Bitmap {
  const w = Math.max(...s.rows.map((r) => r.length)), h = s.rows.length;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < s.rows[y].length; x++) {
      const c = s.pal[s.rows[y][x]];
      if (c) data.set(rgba(c), (y * w + x) * 4);
    }
  return { w, h, data };
}

/** pixels of a sprite, one per world unit */
export const render = (s: Sprite): Bitmap => (s.hd ? s.hd.render(s.pal) : flat(s));

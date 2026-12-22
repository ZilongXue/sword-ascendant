// The drawing kit behind every sprite. Art is described on a small logical grid (1 cell = 1 world
// unit) but rasterised at DENSITY pixels per cell, so curves are smooth and details can be half a
// cell wide. Shapes carry a palette letter; `shade` adds a light direction on top, which `render`
// turns into in-between tones, coloured outlines and soft auras.
// Pure data: no DOM / Phaser, so build scripts can use it too.

export const DENSITY = 2;
const D = DENSITY;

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
const REACH = 7 * D;

export class G {
  /** size in pixels, including a margin so outlines and auras are not clipped */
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
  private auras: { cx: number; cy: number; rx: number; ry: number; c: string }[] = [];
  private edge = '';

  /** `pad`: empty cells around the drawing */
  constructor(w: number, h: number, pad = 1) {
    this.pad = pad;
    this.w = Math.ceil(w + pad * 2) * D;
    this.h = Math.ceil(h + pad * 2) * D;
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
    const o = this.pad, a = Math.max(0, Math.floor((x0 + o) * D)), b = Math.min(this.w - 1, Math.ceil((x1 + o + 1) * D));
    const t = Math.max(0, Math.floor((y0 + o) * D)), s = Math.min(this.h - 1, Math.ceil((y1 + o + 1) * D));
    for (let Y = t; Y <= s; Y++) for (let X = a; X <= b; X++) if (fn((X + 0.5) / D - o - 0.5, (Y + 0.5) / D - o - 0.5)) this.plot(X, Y, c);
    return this;
  }

  /** one whole cell */
  set(x: number, y: number, c: string): this { return this.rect(x, y, 1, 1, c); }
  /** one pixel: half a cell */
  dot(x: number, y: number, c: string): this { this.plot(Math.round((x + this.pad) * D), Math.round((y + this.pad) * D), c); return this; }
  rect(x: number, y: number, w: number, h: number, c: string): this {
    const X = Math.round((x + this.pad) * D), Y = Math.round((y + this.pad) * D), W = Math.max(1, Math.round(w * D)), H = Math.max(1, Math.round(h * D));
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
      if (lit > 5 * D && dim > 5 * D) t *= 0.5;
      this.tone[i] = Math.round(Math.max(-1, Math.min(1, t * 1.25)) * 4) / 4;
    }
    for (const i of px) ramp[i] = id;
    return this;
  }

  /** thin dark contour; it picks up some of the colour it surrounds */
  outline(c: string): this {
    this.edge = c;
    const { w, h, d } = this, add: number[] = [];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (d[i]) continue;
        if ((x && d[i - 1]) || (x < w - 1 && d[i + 1]) || (y && d[i - w]) || (y < h - 1 && d[i + w])) add.push(i);
      }
    for (const i of add) { d[i] = c; this.ramp[i] = 255; }
    return this;
  }

  /** soft aura behind everything, fading outwards */
  glow(cx: number, cy: number, rx: number, ry: number, c: string): this { this.auras.push({ cx, cy, rx, ry, c }); return this; }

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

  sprite(pal: Pal): Sprite { return { rows: [], pal, hd: this }; }

  /** colour the drawing with a palette */
  render(pal: Pal): Bitmap {
    const { w, h, d, tone, ramp, ramps } = this;
    const out = new Uint8ClampedArray(w * h * 4);
    for (const a of this.auras) {
      const col = pal[a.c];
      if (!col) continue;
      const [r, g, b, al] = rgba(col), cx = (a.cx + this.pad + 0.5) * D, cy = (a.cy + this.pad + 0.5) * D, rx = a.rx * D, ry = a.ry * D;
      for (let y = Math.max(0, Math.floor(cy - ry)); y < Math.min(h, cy + ry); y++)
        for (let x = Math.max(0, Math.floor(cx - rx)); x < Math.min(w, cx + rx); x++) {
          const q = 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2, i = (y * w + x) * 4;
          if (q <= 0) continue;
          const v = al * Math.min(1, q * 1.6);
          if (v > out[i + 3]) { out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = v; }
        }
    }
    const near = [-1, 1, -w, w];
    for (let i = 0; i < d.length; i++) {
      if (!d[i]) continue;
      const base = pal[d[i]];
      if (!base) continue;
      let [r, g, b] = rgba(base);
      const al = rgba(base)[3], o = i * 4;
      if (ramp[i] === 255 && d[i] === this.edge) {
        // contour: a third of the neighbouring colour, darkened
        for (const n of near) {
          const j = i + n;
          if (j < 0 || j >= d.length || !d[j] || ramp[j] === 255 || !pal[d[j]]) continue;
          const c = rgba(pal[d[j]]);
          r += (c[0] * 0.42 - r) * 0.5; g += (c[1] * 0.42 - g) * 0.5; b += (c[2] * 0.42 - b) * 0.5;
          break;
        }
      } else if (ramp[i]) {
        const t = tone[i], [li, dk] = ramps[ramp[i] - 1], c = rgba(pal[t > 0 ? li : dk] ?? base), k = Math.abs(t);
        r += (c[0] - r) * k; g += (c[1] - g) * k; b += (c[2] - b) * k;
      }
      out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = al;
    }
    return { w, h, data: out };
  }
}

/** Scale2x on letters: doubles hand-typed art while rounding its corners */
function scale2x(rows: string[]): string[] {
  const W = Math.max(...rows.map((r) => r.length)), at = (x: number, y: number) => rows[y]?.[x] ?? '.';
  const out: string[] = [];
  for (let y = 0; y < rows.length; y++) {
    let a = '', b = '';
    for (let x = 0; x < W; x++) {
      const p = at(x, y), u = at(x, y - 1), l = at(x - 1, y), r = at(x + 1, y), n = at(x, y + 1);
      const ok = u !== n && l !== r;
      a += (ok && l === u ? l : p) + (ok && u === r ? r : p);
      b += (ok && l === n ? l : p) + (ok && n === r ? r : p);
    }
    out.push(a, b);
  }
  return out;
}

/** hand-typed art, doubled `times` times and lit across its whole shape */
export function refine(s: Sprite, times = 1, lit = true): Bitmap {
  let rows = s.rows;
  for (let i = 0; i < times; i++) rows = scale2x(rows);
  const w = Math.max(...rows.map((r) => r.length)), h = rows.length;
  const data = new Uint8ClampedArray(w * h * 4);
  const full = (x: number, y: number) => { const c = rows[Math.round(y)]?.[Math.round(x)]; return !!c && !!s.pal[c]; };
  const reach = Math.min(12, Math.max(3, Math.round(Math.min(w, h) / 3)));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = s.pal[rows[y][x]];
      if (!c) continue;
      let [r, g, b] = rgba(c);
      if (lit) {
        let a = 1, z = 1;
        while (a <= reach && full(x + LX * a, y + LY * a)) a++;
        while (z <= reach && full(x - LX * z, y - LY * z)) z++;
        const t = Math.round(((z - a) / (z + a)) * 4) / 4;
        // lit side warms up a little, shadow side cools down
        const k = t > 0 ? 1 + t * 0.14 : 1 + t * 0.24;
        r *= k * (t < 0 ? 0.97 : 1.02); g *= k; b *= k * (t < 0 ? 1.05 : 0.98);
      }
      const o = (y * w + x) * 4;
      data[o] = r; data[o + 1] = g; data[o + 2] = b; data[o + 3] = rgba(c)[3];
    }
  return { w, h, data };
}

/** pixels of a sprite at DENSITY per cell */
export const render = (s: Sprite): Bitmap => (s.hd ? s.hd.render(s.pal) : refine(s, 1));

/** the same doubling and lighting for a finished picture (0xAABBGGRR pixels) */
export function refineImage(src: Uint32Array, w: number, h: number, lit = 1): Bitmap {
  const W = w * 2, H = h * 2, out = new Uint32Array(W * H);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : src[y * w + x]);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = at(x, y), u = at(x, y - 1), l = at(x - 1, y), r = at(x + 1, y), n = at(x, y + 1), i = y * 2 * W + x * 2;
      const ok = u !== n && l !== r;
      out[i] = ok && l === u ? l : p; out[i + 1] = ok && u === r ? r : p;
      out[i + W] = ok && l === n ? l : p; out[i + W + 1] = ok && n === r ? r : p;
    }
  const data = new Uint8ClampedArray(out.buffer);
  if (lit) {
    const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && out[y * W + x] >>> 24 > 200;
    const reach = 10, k = new Float32Array(W * H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (!solid(x, y)) continue;
        let a = 1, z = 1;
        while (a <= reach && solid(Math.round(x + LX * a), Math.round(y + LY * a))) a++;
        while (z <= reach && solid(Math.round(x - LX * z), Math.round(y - LY * z))) z++;
        k[y * W + x] = Math.round(((z - a) / (z + a)) * 4) / 4;
      }
    for (let i = 0; i < k.length; i++) {
      const t = k[i];
      if (!t) continue;
      const m = 1 + t * (t > 0 ? 0.13 : 0.22) * lit, o = i * 4;
      data[o] *= m; data[o + 1] *= m; data[o + 2] *= t < 0 ? m * 1.04 : m;
    }
  }
  return { w: W, h: H, data };
}

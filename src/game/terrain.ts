import Phaser from 'phaser';
import { perf } from './perf';
import { rgba } from './pix';
import { TUFT } from './ground';
import { keepTexture } from './texkeep';

// The ground layer under the props: winding flagstone paths, streams with stone banks and plank
// bridges, gulfs of cloud with far peaks standing in them, flower meadows, tall grass and gravel,
// painted in flat colours, one pixel per world unit, into 256-unit chunks from seeded noise. Stable for a seed, so co-op peers see the same ground.

export interface TerrainPal {
  path: [string, string, string, string]; // main, darker stones, lit edge, joints
  water?: [string, string, string, string]; // deep, mid, glint, bank stones
  ice?: boolean;
  /** 云海: the gulfs beyond the cliffs. cloud crest, body, shade; peak dark, mid, light; what grows there */
  sea: [string, string, string, string, string, string, string];
  dots: string[]; dotK: number; // meadow flowers and how thick they grow
  grass: [string, string]; // blade, tip
  gravel: [string, string];
  dark: string; light: string; // broad shading
  cliff: [string, string, string, string]; // rim on top, wall light, wall dark, wall foot
}

const WATER: TerrainPal['water'] = ['#4a94b8', '#6cb4d0', '#e4f6fc', '#b3bac8'];
const SEA: TerrainPal['sea'] = ['#f7fbff', '#dceaf6', '#bdd4ea', '#5f86a6', '#86a9c2', '#a9c6d8', '#2f6a5c'];
export const TERRAIN: Record<string, TerrainPal> = {
  spring: { path: ['#cfc6ae', '#b9ae96', '#e2dbc6', '#938a78'], water: WATER, sea: SEA, gravel: ['#b3bac8', '#8c93a4'], dots: ['#ffffff', '#f0d070', '#f6b8c8'], dotK: 0.9, grass: ['#5b9070', '#b4dcae'], dark: '#4a8068', light: '#c8ecc0', cliff: ['#b4dcae', '#b3bac8', '#8c93a4', '#626a80'] },
  summer: { path: ['#c4bda8', '#aea690', '#d8d2be', '#877f6e'], water: WATER, sea: SEA, gravel: ['#b3bac8', '#8c93a4'], dots: ['#ffffff', '#f0d070', '#a8d8f0'], dotK: 0.8, grass: ['#437f5c', '#a4d49a'], dark: '#34705a', light: '#b8e4ac', cliff: ['#a4d49a', '#a9b1bf', '#838b9c', '#5a6278'] },
  autumn: { path: ['#cbbca2', '#b6a68a', '#dfd2ba', '#8e806a'], water: WATER, sea: ['#fff6e8', '#f4dcc4', '#dcb8a4', '#8a6a78', '#a88892', '#c8a8aa', '#a84a34'], gravel: ['#c4beb4', '#968e84'], dots: ['#de6a3a', '#f0a84a', '#b83e30'], dotK: 0.75, grass: ['#968050', '#eedda6'], dark: '#8a7448', light: '#f4e8b8', cliff: ['#eedda6', '#bcae9c', '#94887a', '#665c58'] },
  winter: { path: ['#b9c2d2', '#a2adc2', '#d4dbe7', '#8290a8'], water: ['#93b8d4', '#b8d6e8', '#ffffff', '#a8b4c8'], ice: true, sea: ['#ffffff', '#e3ebf7', '#c0cfe6', '#5a7093', '#8199b8', '#aabdd5', '#f4f8fd'], gravel: ['#b4bdcc', '#8a96ac'], dots: ['#e0506a', '#ffffff'], dotK: 0.25, grass: ['#a9bbd4', '#ffffff'], dark: '#b4c6dc', light: '#ffffff', cliff: ['#ffffff', '#a4afc4', '#7f8aa3', '#5b6580'] },
  bamboo: { path: ['#b4b6a6', '#9ea292', '#cacbbc', '#767c70'], water: ['#3f8a8c', '#62a8a0', '#dcf4ec', '#98a49c'], sea: ['#f2faf4', '#d4e8dc', '#b0d0c2', '#4f7f78', '#76a096', '#9cc0b2', '#2a5c48'], gravel: ['#a4ada6', '#78827c'], dots: ['#ffffff', '#e4eec0', '#e8d890'], dotK: 0.4, grass: ['#437358', '#9fcc9a'], dark: '#356650', light: '#b4dcaa', cliff: ['#9fcc9a', '#9ca69e', '#76827a', '#4c5852'] },
  bambooAutumn: { path: ['#b8ae9c', '#a29886', '#cec5b2', '#7c7262'], water: ['#3f8a8c', '#62a8a0', '#dcf4ec', '#a49c90'], sea: ['#fff8ea', '#f0e2c4', '#d4c2a0', '#7a7264', '#9a9280', '#bcb49c', '#8a6a34'], gravel: ['#b0a89a', '#7c7468'], dots: ['#f0c050', '#d89a3a', '#d8583a'], dotK: 0.4, grass: ['#7e7046', '#e0d49a'], dark: '#746640', light: '#ecdfa8', cliff: ['#e0d49a', '#aca292', '#847a6c', '#585048'] },
  volcano: { path: ['#5e4c50', '#524045', '#6e5a5c', '#2a1d24'], sea: ['#ffc050', '#f0702c', '#b03a1c', '#22161c', '#36262c', '#4a363a', '#ff8a34'], gravel: ['#6e5a5c', '#33242a'], dots: ['#ff7a34', '#ffb050'], dotK: 0.15, grass: ['#2a1d24', '#6a5458'], dark: '#241820', light: '#7a6064', cliff: ['#7a6064', '#54424a', '#392a32', '#1c1218'] },
};

const CH = 256; // chunk size in world units
const PX = CH; // and in texture pixels
/** milliseconds a frame may spend painting ground that is about to scroll in */
const SLICE = 3;
const COLD = 6; // chunks kept painted after they leave the view
// half-widths, in world units, of paths and streams and their edges
const P_IN = 10, P_OUT = 11, W_IN = 6, W_OUT = 9;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export const enum Ground { Grass = 0, Path = 1, Water = 2, Bank = 3, Bridge = 4, Cliff = 5, Sea = 6 }

const CLIFF = 9; // height of a rock wall under a raised terrace, in world units
const PL_T = 0.68;
/** how deep the rock face drops below the near side of a gulf before the clouds hide it */
const DROP = 12;
/** the first gulf a run sees: just above the starting point */
const VISTA = { x: 70, y: -138, r: 78 };

export class Terrain {
  private chunks = new Map<number, Phaser.GameObjects.Image>();
  /** foot points of waterfalls painted into the chunk being built (x, y pairs) */
  private fallBuf: number[] = [];
  private spare: Phaser.GameObjects.Image[] = [];
  /** chunks that scrolled out of view, kept painted for a while so walking back costs nothing */
  private cold = new Map<number, Phaser.GameObjects.Image>();
  private n = 0;
  private pal: TerrainPal = TERRAIN.spring;
  /** the chunk being painted, a few rows per frame */
  private job: { k: number; img: Phaser.GameObjects.Image; tex: Phaser.Textures.CanvasTexture; data: ImageData; run: Generator<void>; ms: number } | null = null;
  private seed = 1;

  constructor(private scene: Phaser.Scene) {}

  reset(pal: TerrainPal, seed: number): void {
    this.pal = pal;
    this.seed = seed >>> 0 || 1;
    if (this.job) this.spare.push(this.job.img);
    this.job = null;
    for (const img of this.chunks.values()) this.spare.push(img.setVisible(false));
    for (const img of this.cold.values()) this.spare.push(img);
    this.chunks.clear();
    this.cold.clear();
  }

  private hash(x: number, y: number): number {
    let h = (Math.imul(x ^ this.seed, 374761393) + Math.imul(y + (this.seed >>> 9), 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  private noise(x: number, y: number, s: number, salt: number): number {
    const fx0 = x / s, fy0 = y / s, gx = Math.floor(fx0), gy = Math.floor(fy0), fx = fx0 - gx, fy = fy0 - gy;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), o = salt * 7919;
    const a = this.hash(gx + o, gy), b = this.hash(gx + 1 + o, gy), c = this.hash(gx + o, gy + 1), d = this.hash(gx + 1 + o, gy + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }

  private field(x: number, y: number, s: number, salt: number): number {
    return this.noise(x, y, s, salt) * 0.7 + this.noise(x, y, s * 0.35, salt + 1) * 0.3;
  }

  /** world-unit distance from a winding line (the field's 0.5 contour), scaled so the line
   *  thins out at the ends of its stretch; -1 where the line is switched off */
  private line(x: number, y: number, s: number, salt: number, maskS: number, maskT: number): number {
    const m = this.noise(x, y, maskS, salt + 50);
    if (m < maskT) return -1;
    const v = this.field(x, y, s, salt);
    const gx = this.field(x + 1.5, y, s, salt) - v, gy = this.field(x, y + 1.5, s, salt) - v;
    const g = Math.hypot(gx, gy) / 1.5;
    return Math.abs(v - 0.5) / Math.max(g, 1e-5) / clamp((m - maskT) / 0.08, 0.05, 1);
  }

  /** rough distance outside a gulf's edge (negative inside); gulfs are blobs of slow noise */
  gulf(x: number, y: number): number {
    const v = this.noise(x, y, 240, 11) * 0.75 + this.noise(x, y, 80, 12) * 0.25;
    const first = Math.hypot((x - VISTA.x) / 2, y - VISTA.y) - VISTA.r + (this.noise(x, y, 46, 13) - 0.5) * 34;
    // never under the starting point itself
    return Math.min(Math.max((0.78 - v) * 260, 170 - Math.hypot(x, y)), first);
  }

  /** distance from a stream's centre line or a gulf's edge; 999 when there is neither */
  private water(x: number, y: number): number {
    const l = this.pal.water ? this.line(x, y, 340, 2, 700, 0.5) : -1;
    return Math.min(l < 0 ? 999 : l, this.gulf(x, y));
  }

  /** raised terraces: inside where this is above PL_T */
  private plateau(x: number, y: number): number {
    return this.noise(x, y, 220, 21) * 0.85 + this.noise(x, y, 90, 22) * 0.15;
  }

  /** what the ground is at a world point */
  at(x: number, y: number): Ground {
    if (this.plateau(x, y) <= PL_T && this.plateau(x, y - CLIFF) > PL_T && this.plateau(x, y - 3) > PL_T - 0.02) return Ground.Cliff;
    const wd = this.water(x, y);
    if (wd < W_IN && this.gulf(x, y) < W_IN) return Ground.Sea;
    const pd = this.line(x, y, 260, 1, 600, 0.38);
    const onPath = pd >= 0 && pd < P_IN;
    if (wd < W_IN) return onPath ? Ground.Bridge : Ground.Water;
    if (onPath) return Ground.Path;
    if (wd < W_OUT) return Ground.Bank;
    return Ground.Grass;
  }

  /** waterfall feet in the chunks on screen, as x, y pairs */
  falls(): number[] {
    const out: number[] = [];
    for (const img of this.chunks.values()) { const f = img.getData('falls') as number[] | undefined; if (f?.length) out.push(...f); }
    return out;
  }

  update(v: Phaser.Geom.Rectangle): void {
    const key = (cx: number, cy: number) => (cx + 32768) * 65536 + (cy + 32768);
    const span = (M: number) => [Math.floor((v.x - M) / CH), Math.floor((v.right + M) / CH), Math.floor((v.y - M) / CH), Math.floor((v.bottom + M) / CH)];
    const first = this.chunks.size === 0;
    // whatever is in view must be there; a wider ring is painted ahead of time
    const [nx0, nx1, ny0, ny1] = span(4), [x0, x1, y0, y1] = span(110);
    const want = new Set<number>();
    let next: [number, number] | null = null, best = Infinity;
    const mx = v.centerX / CH - 0.5, my = v.centerY / CH - 0.5;
    for (let cy = y0; cy <= y1; cy++)
      for (let cx = x0; cx <= x1; cx++) {
        const k = key(cx, cy), near = cx >= nx0 && cx <= nx1 && cy >= ny0 && cy <= ny1;
        want.add(k);
        if (this.chunks.has(k)) continue;
        const warm = this.cold.get(k);
        if (warm) { this.cold.delete(k); this.chunks.set(k, warm.setVisible(true)); continue; }
        if (first && near) { this.begin(cx, cy); this.step(Infinity); continue; } // a run opens on a finished view
        const d = Math.hypot(cx - mx, cy - my) - (near ? 100 : 0);
        if (d < best) { best = d; next = [cx, cy]; }
      }
    if (this.job && !want.has(this.job.k)) { this.spare.push(this.job.img); this.job = null; }
    if (!this.job && next) this.begin(next[0], next[1]);
    if (this.job) this.step(best < 0 ? SLICE * 2 : SLICE);
    for (const [k, img] of this.chunks) if (!want.has(k)) { this.cold.set(k, img.setVisible(false)); this.chunks.delete(k); }
    // keep the most recently left chunks (a Map iterates oldest first)
    for (const [k, img] of this.cold) { if (this.cold.size <= COLD) break; this.spare.push(img); this.cold.delete(k); }
  }

  private begin(cx: number, cy: number): void {
    let img = this.spare.pop();
    if (!img) {
      const key = `terrain-${this.n++}`;
      if (!this.scene.textures.exists(key)) { // still there after the scene restarts
        this.scene.textures.createCanvas(key, PX, PX);
      }
      img = this.scene.add.image(0, 0, key).setOrigin(0).setDepth(-9e5);
    }
    const tex = this.scene.textures.get(img.texture.key) as Phaser.Textures.CanvasTexture;
    const data = tex.context.createImageData(PX, PX);
    this.fallBuf = [];
    img.setPosition(cx * CH, cy * CH).setVisible(false);
    this.job = { k: (cx + 32768) * 65536 + (cy + 32768), img, tex, data, run: this.paint(data.data, cx * CH, cy * CH), ms: 0 };
  }

  private step(ms: number): void {
    const j = this.job!, t0 = performance.now();
    let done = false;
    while (!done && performance.now() - t0 < ms) done = !!j.run.next().done;
    j.ms += performance.now() - t0;
    if (!done) return;
    j.img.setData('falls', this.fallBuf).setVisible(true);
    j.tex.context.putImageData(j.data, 0, 0);
    j.tex.source[0].update();
    keepTexture(j.tex.key, j.data);
    perf.chunk(j.ms);
    this.chunks.set(j.k, j.img);
    this.job = null;
  }

  /** paints one chunk; yields every few rows so the work can be spread over frames */
  private *paint(d: Uint8ClampedArray, ox: number, oy: number): Generator<void> {
    const P = this.pal;
    /** paint a colour over whatever is there */
    const put = (x: number, y: number, c: string, a = 255) => {
      if (x < 0 || y < 0 || x >= PX || y >= PX) return;
      const i = (y * PX + x) * 4, k = rgba(c), was = d[i + 3];
      if (a >= 255 || !was) { d[i] = k[0]; d[i + 1] = k[1]; d[i + 2] = k[2]; d[i + 3] = a; return; }
      const f = a / 255;
      d[i] += (k[0] - d[i]) * f; d[i + 1] += (k[1] - d[i + 1]) * f; d[i + 2] += (k[2] - d[i + 2]) * f;
      d[i + 3] = Math.max(was, a);
    };

    // fields sampled every 4 units and interpolated per pixel; three extra rows above the chunk
    // let cliff walls look up at their rim
    const G = CH / 4 + 1, GH = G + 4, N = G * GH;
    const pdG = new Float32Array(N), seaG = new Float32Array(N), wdG = new Float32Array(N), plG = new Float32Array(N), shG = new Float32Array(N);
    for (let j = 0; j < GH; j++) {
      for (let i = 0; i < G; i++) {
        const wx = ox + i * 4, wy = oy + (j - 3) * 4, k = j * G + i, pd = this.line(wx, wy, 260, 1, 600, 0.38);
        pdG[k] = pd < 0 ? 999 : pd;
        wdG[k] = this.water(wx, wy);
        seaG[k] = this.gulf(wx, wy);
        plG[k] = this.plateau(wx, wy);
        shG[k] = this.noise(wx, wy, 180, 9) * 0.8 + this.noise(wx, wy, 46, 10) * 0.2;
      }
      if (j % 8 === 7) yield;
    }
    /** a field at chunk position (x, y), in world units */
    const at = (A: Float32Array, x: number, y: number) => {
      x = x < 0 ? 0 : x > CH - 0.01 ? CH - 0.01 : x;
      y = y < -12 ? 0 : y > CH + 3.9 ? CH + 15.9 : y + 12;
      const i = (x / 4) | 0, j = (y / 4) | 0, fx = x / 4 - i, fy = y / 4 - j, k = j * G + i;
      const a = A[k], b = A[k + 1], c = A[k + G], e = A[k + G + 1];
      return (a + (b - a) * fx) * (1 - fy) + (c + (e - c) * fx) * fy;
    };

    // shading and everything with a shape: paths, water, banks, terraces, gulfs
    const peaks = this.peaks(ox, oy);
    for (let y = 0; y < CH; y++) {
      const wy = oy + y;
      for (let x = 0; x < CH; x++) {
        const wx = ox + x, sea = at(seaG, x, y);
        if (sea < W_IN) {
          // the rock face under the near edge, then cloud
          let k = 1;
          while (k <= DROP && at(seaG, x, y - k) < W_IN) k++;
          if (k <= DROP - 2 * this.hash(wx >> 2, 77)) this.wall(put, x, y, wx, wy, k, false, false);
          else this.sky(put, x, y, wx, wy, peaks);
          continue;
        }
        const sh = at(shG, x, y);
        // broad light and shade, one flat step each
        if (sh < 0.33) put(x, y, P.dark, 30); else if (sh > 0.68) put(x, y, P.light, 34);
        const pd = at(pdG, x, y), wd = at(wdG, x, y), pl = at(plG, x, y), high = pl > PL_T;
        if (sea < W_IN + 2) { put(x, y, P.cliff[0]); continue; } // sunlit brink
        if (!high && pl < PL_T - 0.16 && pd > P_OUT + 2 && wd > W_OUT + 2) continue;
        if (!high && at(plG, x, y - CLIFF) > PL_T) {
          let k = 1;
          while (k < CLIFF && at(plG, x, y - k) <= PL_T) k++;
          this.wall(put, x, y, wx, wy, k, wd < W_IN, pd < P_IN);
          continue;
        }
        // shade where a wall meets the lower ground
        if (!high && at(plG, x, y - CLIFF - 2) > PL_T) { put(x, y, P.cliff[3], 110); continue; }
        if (high && (at(plG, x, y + 1) <= PL_T || at(plG, x - 1, y) <= PL_T || at(plG, x + 1, y) <= PL_T || at(plG, x, y - 1) <= PL_T)) { put(x, y, P.cliff[0]); continue; }
        if (wd < W_IN) this.wet(put, x, y, wx, wy, wd, pd, at(wdG, x, y - 2) > W_IN);
        else if (wd < W_OUT && sea > W_OUT) this.bank(put, x, y, wx, wy);
        else if (pd < P_OUT) this.walk(put, x, y, wx, wy, pd);
      }
      if (y % 4 === 3) yield;
    }

    // things that stand on the ground: tufts, flowers, gravel, reeds, lily pads
    for (let y = 0; y < CH; y += 6) {
      for (let x = 0; x < CH; x += 6) {
        const wx = ox + x + 2, wy = oy + y + 2, h1 = this.hash(wx, wy), h2 = this.hash(wx + 9001, wy);
        const X = Math.floor(x + h1 * 6), Y = Math.floor(y + h2 * 6), wd = at(wdG, X, Y), pd = at(pdG, X, Y);
        if (at(seaG, X, Y) < W_IN + 5) continue;
        if (wd < W_IN) { if (!P.ice && wd < 1 && h1 < 0.06) this.lily(put, X, Y, h2); continue; }
        if (at(plG, X, Y) <= PL_T && at(plG, X, Y - CLIFF - 1) > PL_T) continue;
        if (wd < W_OUT + 5) { if (P.water && !P.ice && wd > W_OUT - 1 && h1 < 0.4) this.reed(put, X, Y, h2); continue; }
        if (pd < P_OUT + 3) continue;
        const fl = this.noise(wx, wy, 90, 5) * 0.7 + this.noise(wx, wy, 30, 6) * 0.3;
        const gr = this.noise(wx, wy, 70, 7) * 0.7 + this.noise(wx, wy, 24, 17) * 0.3;
        if (fl > 0.62 && h1 < (fl - 0.62) * 3 * P.dotK) {
          const c = P.dots[Math.floor(h2 * P.dots.length)];
          for (const [u, v] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) put(X + u, Y + v, c);
          put(X, Y, c === '#f0d070' ? '#ffffff' : '#f0c060');
        } else if (gr > 0.6 && h2 < (gr - 0.6) * 4) {
          for (const [u, v] of TUFT) put(X + u, Y + v, P.grass[0]);
          put(X, Y - 3, P.grass[1]);
          if (h1 > 0.5) { put(X + 2, Y - 2, P.grass[1]); put(X - 2, Y - 2, P.grass[0]); }
        } else if (this.noise(wx, wy, 50, 8) > 0.8 && h1 < 0.3) this.stone(put, X, Y, h2);
      }
      if (y % 24 === 0) yield;
    }
  }

  /** `k`: units below the rim */
  private wall(put: Put, px: number, py: number, wx: number, wy: number, k: number, water: boolean, path: boolean): void {
    const P = this.pal, C = P.cliff;
    if (water && P.water) {
      // a waterfall where a stream spills over
      const W = P.water, strand = this.hash(wx, 71), run = this.hash(wx, Math.floor((wy + strand * 40) / 3));
      if (k === CLIFF - 1 && ((wx % 4) + 4) % 4 === 0) this.fallBuf.push(wx, wy);
      put(px, py, P.ice ? (strand < 0.4 ? W[2] : W[1]) : k < 2 || run < 0.3 ? W[2] : strand < 0.5 ? W[1] : W[0]);
      return;
    }
    if (path) { const s = k % 3; put(px, py, s === 1 ? P.path[2] : s === 0 ? P.path[3] : P.path[0]); return; } // steps
    // uneven courses of rock, each block lit along its top
    const e = k + Math.floor(this.hash(Math.floor(wx / 7), 5) * 2), row = Math.floor(e / 4), bx = wx + row * 4, col = Math.floor(bx / 7), fx = bx - col * 7, fy = e - row * 4;
    const t = this.hash(col + 31, row * 7);
    if (k === 1) put(px, py, C[0]);
    else if (fx === 0 || fy === 0) put(px, py, this.pal === TERRAIN.volcano && t < 0.24 ? '#ff7a34' : C[3]);
    else put(px, py, fy === 1 || t < 0.25 ? C[1] : C[2]);
    if (t < 0.14 && k > 1 && fy > 1 && fx > 2 && !P.ice) put(px, py, P.grass[0]);
  }

  /** the far peaks whose tops may show in a chunk */
  private peaks(ox: number, oy: number): Peak[] {
    const out: Peak[] = [];
    for (let j = Math.floor(oy / 26); j <= (oy + CH) / 26 + 2; j++)
      for (let i = Math.floor(ox / 34) - 1; i <= (ox + CH) / 34 + 1; i++) {
        if (this.hash(i + 60, j + 700) > 0.7) continue;
        const h = 22 + this.hash(i, j + 900) * 24, x = Math.floor((i + 0.2 + this.hash(i + 5, j) * 0.6) * 34), y = Math.floor((j + this.hash(i, j + 5) * 0.8) * 26);
        // it stands well inside a gulf, clear of the edges
        if (this.gulf(x, y) < -6 && this.gulf(x, y - h) < -DROP && this.gulf(x - 14, y) < 0 && this.gulf(x + 14, y) < 0) out.push({ x, y, h, w: h * (0.34 + this.hash(i + 9, j) * 0.14) });
      }
    return out.sort((a, b) => b.y - a.y);
  }

  /** a sea of cloud in scalloped rows, with peaks rising between them */
  private sky(put: Put, px: number, py: number, wx: number, wy: number, peaks: Peak[]): void {
    const C = this.pal.sea, H = 10, near = Math.floor(wy / H) + 1;
    // the frontmost row whose crest reaches this pixel
    let depth = 0, foot = 0;
    for (let j = near; j >= near - 2; j--) {
      const s = wx + j * 13.7, c = Math.floor(s / 17), f = s - (c + 0.5) * 17;
      let up = 0;
      for (const n of [-1, 0, 1]) { const r = 8.5 + this.hash(c + n, j) * 6, u = (f - n * 17) / (r * 1.25); if (u * u < 1) up = Math.max(up, Math.sqrt(1 - u * u) * r); }
      depth = wy - (j * H - up);
      foot = j * H;
      if (depth >= 0) break;
    }
    for (const p of peaks) {
      if (p.y <= foot) break;
      const t = (wy - p.y + p.h) / p.h;
      if (t < 0 || t > 1) continue;
      const dx = wx - p.x, w = p.w * (0.06 + 0.94 * t ** 1.15) + (this.hash(wy >> 1, p.x) - 0.5) * 3 * t;
      if (Math.abs(dx) > w) continue;
      const ridge = (this.hash(wy >> 2, p.x + 3) - 0.5) * 5 * t;
      put(px, py, t < 0.22 && dx < ridge + 1 ? C[0] : this.hash(wx >> 1, wy >> 1) < 0.1 && t > 0.25 ? C[6] : dx < ridge ? C[5] : dx < w * 0.6 ? C[4] : C[3]);
      return;
    }
    put(px, py, depth < 2 ? C[0] : depth < 7 ? C[1] : C[2]);
  }

  private wet(put: Put, px: number, py: number, wx: number, wy: number, wd: number, pd: number, underBank: boolean): void {
    const P = this.pal, W = P.water!;
    if (pd < P_IN - 2) {
      // plank bridge
      const s = (((wx + wy) % 5) + 5) % 5;
      put(px, py, pd > P_IN - 4 ? '#5a3a34' : s === 0 ? '#4a2f2c' : s === 1 ? '#c0926a' : '#9a6e52');
      return;
    }
    if (underBank) { put(px, py, P.cliff[3]); return; }
    if (P.ice) { put(px, py, Math.abs(((wx * 0.7 + wy * 1.9 + this.noise(wx, wy, 14, 41) * 26) % 34) - 17) < 0.8 || W_IN - wd < 1 ? W[2] : wd < 3 ? W[0] : W[1]); return; }
    if (W_IN - wd < 1) { put(px, py, W[2]); return; } // foam line
    // short level glints drifting with the flow
    const glint = this.hash(Math.floor((wx + (wy % 3) * 5) / 7), wy >> 1) < 0.1 && (wy & 1) === 0;
    put(px, py, glint ? W[2] : wd < 3 ? W[0] : W[1]);
  }

  /** 青石路: courses of cut stone, each with a lit top edge; the outer ones have gone to grass */
  private walk(put: Put, px: number, py: number, wx: number, wy: number, pd: number): void {
    const P = this.pal, row = Math.floor(wy / 7), fy = wy - row * 7, bx = wx + (row & 1) * 6, col = Math.floor(bx / 13), fx = bx - col * 13, t = this.hash(col, row + 500);
    if (pd > P_IN - 2.5 && t < 0.45) { if (t < 0.12) put(px, py, P.dark, 60); return; }
    put(px, py, fx === 0 || fy === 0 ? P.path[3] : fy === 1 ? P.path[2] : t < 0.72 && t > 0.45 ? P.path[1] : P.path[0]);
  }

  /** a line of rounded stones along the water */
  private bank(put: Put, px: number, py: number, wx: number, wy: number): void {
    const P = this.pal, row = Math.floor(wy / 4), bx = wx + (row & 1) * 3, col = Math.floor(bx / 6), fx = bx - col * 6, fy = wy - row * 4, t = this.hash(col, row + 999);
    if (t > 0.78) { if (fx % 2) put(px, py, P.grass[0]); return; }
    const corner = (fx === 0 || fx === 5) && (fy === 0 || fy === 3);
    put(px, py, corner || fy === 3 || fx === 5 ? P.cliff[3] : fy === 0 || fx === 0 ? P.cliff[1] : P.cliff[2]);
  }

  private stone(put: Put, X: number, Y: number, h: number): void {
    const g = this.pal.gravel, w = 2 + Math.floor(h * 3);
    for (let u = 0; u <= w; u++) { put(X + u, Y, g[1]); put(X + u, Y + 1, this.pal.dark, 90); if (u && u < w) put(X + u, Y - 1, g[0]); }
  }

  private reed(put: Put, X: number, Y: number, h: number): void {
    const g = this.pal.grass;
    for (let b = -1; b < 2; b++) { const L = 4 + Math.floor(this.hash(X + b * 3, Y) * 5); for (let k = 0; k < L; k++) put(X + b * 2 + (k > 4 ? b : 0), Y - k, k > L - 2 ? g[1] : g[0]); }
    if (h < 0.4) { put(X, Y - 9, '#8a5a44'); put(X, Y - 8, '#8a5a44'); put(X, Y - 10, '#8a5a44'); }
  }

  private lily(put: Put, X: number, Y: number, h: number): void {
    const pads: [number, number, number][] = [[-1, 3, 0], [-3, 2, 1], [0, 4, 1], [-2, 3, 2]]; // from, to, row
    for (const [a, b, v] of pads) for (let u = a; u <= b; u++) put(X + u, Y + v, v < 1 ? '#8dc096' : v > 1 ? '#2f6a5c' : '#4a8f74');
    if (h > 0.5) { for (const [u, v] of [[-1, -1], [1, -1], [0, -2], [0, 0]]) put(X + u, Y + v, '#f2a5b8'); put(X, Y - 1, '#ffffff'); }
  }
}

interface Peak { x: number; y: number; h: number; w: number }
type Put = (x: number, y: number, c: string, a?: number) => void;

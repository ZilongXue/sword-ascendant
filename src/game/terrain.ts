import Phaser from 'phaser';
import { perf } from './perf';
import { DENSITY, rgba } from './pix';
import { setDensity } from './hd';
import { keepTexture } from './texkeep';

// The ground layer under the props: winding dirt or flagstone paths, streams with stone banks
// and plank bridges, flower meadows, tall grass, gravel and soft light/dark patches, painted
// into 256-unit chunks from seeded noise. Stable for a seed, so co-op peers see the same ground.

export interface TerrainPal {
  path: [string, string, string]; // main, light, edge
  slab?: boolean; // flagstones instead of dirt
  water?: [string, string, string, string]; // deep, mid, glint, bank stones
  ice?: boolean;
  dots: string[]; dotK: number; // meadow flowers and how thick they grow
  grass: [string, string];
  gravel: [string, string];
  dark: string; light: string; // broad shading
  cliff: [string, string, string, string]; // rim on top, wall light, wall dark, wall foot
}

const QY = { water: ['#3a90c0', '#5ab0d8', '#e0f8ff', '#a8b0c0'] as [string, string, string, string], gravel: ['#c8ccd2', '#9aa0aa'] as [string, string] };
export const TERRAIN: Record<string, TerrainPal> = {
  spring: { path: ['#c8b484', '#dccaa0', '#a89468'], ...QY, dots: ['#ffffff', '#ffd24a', '#f2a6c0', '#c8b0ff', '#ff8a8a'], dotK: 1, grass: ['#5a9a50', '#78b868'], dark: '#3a6a30', light: '#e0f4c8' , cliff: ['#c8e8b0', '#a8a094', '#868074', '#5a544c'] },
  summer: { path: ['#c0ac7c', '#d4c294', '#a08c60'], ...QY, dots: ['#ffffff', '#ffd24a', '#8ad8ff', '#ff8ab0'], dotK: 0.8, grass: ['#3f8a40', '#5aaa50'], dark: '#2a5a28', light: '#d0f0b0' , cliff: ['#b8e0a0', '#a09a8c', '#7e786c', '#54504a'] },
  autumn: { path: ['#b89a64', '#ccb07a', '#9a7c4c'], ...QY, dots: ['#e0602a', '#f0a040', '#c04028', '#f8c050'], dotK: 0.75, grass: ['#a89040', '#c0a850'], dark: '#7a6a30', light: '#f4e4a8' , cliff: ['#ece4a8', '#b0a084', '#8e7e64', '#62563e'] },
  winter: { path: ['#cdd6e0', '#dde4ec', '#b0bccb'], water: ['#9ac8e0', '#bfe0f0', '#ffffff', '#a8b4c4'], ice: true, gravel: ['#b8c2ce', '#98a2b0'], dots: ['#d84050', '#ffffff'], dotK: 0.25, grass: ['#a8bcc8', '#c4d2dc'], dark: '#b8c6d4', light: '#ffffff' , cliff: ['#ffffff', '#b0bccc', '#8e9aae', '#6a7688'] },
  bamboo: { path: ['#a8a898', '#c0c0b0', '#787868'], slab: true, water: ['#2a7a7a', '#4a9a90', '#d0f0e8', '#6a7a6a'], gravel: ['#a0a49a', '#80847a'], dots: ['#f0e0f0', '#c8e8a0', '#ffe0a0', '#a8d0ff'], dotK: 0.35, grass: ['#3f7a40', '#5a9a50'], dark: '#2a5028', light: '#c8e8a8' , cliff: ['#a8d090', '#8e988c', '#6e786c', '#4a544a'] },
  bambooAutumn: { path: ['#a8a090', '#c0b8a8', '#787060'], slab: true, water: ['#2a7a7a', '#4a9a90', '#d0f0e8', '#6a7a6a'], gravel: ['#a0a49a', '#80847a'], dots: ['#f0c060', '#ffd24a', '#e8a050'], dotK: 0.4, grass: ['#9a9040', '#b8a850'], dark: '#6a6028', light: '#f0e0a0' , cliff: ['#e8dca0', '#a09888', '#80786a', '#565048'] },
  volcano: { path: ['#2a1c1a', '#3a2824', '#1a0e0c'], gravel: ['#5a4038', '#7a5a48'], dots: ['#ff6a2a', '#ffb050'], dotK: 0.15, grass: ['#2a1a18', '#3a2420'], dark: '#1a0c0a', light: '#6a4a40' , cliff: ['#6a4a40', '#4a3632', '#2e201e', '#140a08'] },
};

const CH = 256; // chunk size in world units
const PX = CH * DENSITY; // and in texture pixels
/** milliseconds a frame may spend painting ground that is about to scroll in */
const SLICE = 3;
const COLD = 6; // chunks kept painted after they leave the view
// half-widths, in world units, of paths and streams and their edges
const P_IN = 7, P_OUT = 9, W_IN = 6, W_OUT = 9;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export const enum Ground { Grass = 0, Path = 1, Water = 2, Bank = 3, Bridge = 4, Cliff = 5 }

const CLIFF = 9; // height of a rock wall under a raised terrace, in world units
const PL_T = 0.68;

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

  /** rough distance outside a lake's shore (negative inside); lakes are blobs of slow noise */
  lake(x: number, y: number): number {
    const v = this.noise(x, y, 240, 11) * 0.75 + this.noise(x, y, 80, 12) * 0.25;
    return (0.78 - v) * 260;
  }

  /** distance from water: a stream's centre line or a lake's shore; 999 when there is none */
  private water(x: number, y: number): number {
    if (!this.pal.water) return 999;
    const l = this.line(x, y, 340, 2, 700, 0.5);
    return Math.min(l < 0 ? 999 : l, this.lake(x, y));
  }

  /** raised terraces: inside where this is above PL_T */
  private plateau(x: number, y: number): number {
    return this.noise(x, y, 220, 21) * 0.85 + this.noise(x, y, 90, 22) * 0.15;
  }

  /** what the ground is at a world point */
  at(x: number, y: number): Ground {
    if (this.plateau(x, y) <= PL_T && this.plateau(x, y - CLIFF) > PL_T && this.plateau(x, y - 3) > PL_T - 0.02) return Ground.Cliff;
    const wd = this.water(x, y);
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
        if (this.scene.game.renderer.type === Phaser.WEBGL) setDensity(this.scene.textures.get(key));
      }
      img = this.scene.add.image(0, 0, key).setOrigin(0).setDepth(-9e5);
      if (this.scene.game.renderer.type !== Phaser.WEBGL) img.setScale(1 / DENSITY);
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
    // the image keeps its half-size frame: refresh() would reset it, so upload the pixels only
    j.tex.source[0].update();
    keepTexture(j.tex.key, j.data);
    perf.chunk(j.ms);
    this.chunks.set(j.k, j.img);
    this.job = null;
  }

  /** paints one chunk; yields every few rows so the work can be spread over frames */
  private *paint(d: Uint8ClampedArray, ox: number, oy: number): Generator<void> {
    const P = this.pal, volcano = P === TERRAIN.volcano;
    const mul = (x: number, y: number, k: number) => { if (x < 0 || y < 0 || x >= PX || y >= PX) return; const i = (y * PX + x) * 4; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; };
    /** paint a colour, `b` brightens or darkens it, over whatever is there */
    const put = (x: number, y: number, c: string, a = 255, b = 1) => {
      if (x < 0 || y < 0 || x >= PX || y >= PX) return;
      const i = (y * PX + x) * 4, k = rgba(c), was = d[i + 3];
      if (a >= 255 || !was) { d[i] = k[0] * b; d[i + 1] = k[1] * b; d[i + 2] = k[2] * b; d[i + 3] = a; return; }
      const f = a / 255;
      d[i] += (k[0] * b - d[i]) * f; d[i + 1] += (k[1] * b - d[i + 1]) * f; d[i + 2] += (k[2] * b - d[i + 2]) * f;
      d[i + 3] = Math.max(was, a);
    };

    // fields sampled every 4 units and interpolated per pixel; three extra rows above the chunk
    // let cliff walls look up at their rim
    const G = CH / 4 + 1, GH = G + 4, N = G * GH;
    const pdG = new Float32Array(N), wdG = new Float32Array(N), plG = new Float32Array(N), shG = new Float32Array(N);
    for (let j = 0; j < GH; j++) {
      for (let i = 0; i < G; i++) {
        const wx = ox + i * 4, wy = oy + (j - 3) * 4, k = j * G + i, pd = this.line(wx, wy, 260, 1, 600, 0.38);
        pdG[k] = pd < 0 ? 999 : pd;
        wdG[k] = this.water(wx, wy);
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

    // shading and everything with a shape: paths, water, banks, terraces
    for (let py = 0; py < PX; py++) {
      const y = py / DENSITY, WY = oy * DENSITY + py, wy = oy + y;
      for (let px = 0; px < PX; px++) {
        const x = px / DENSITY, sh = at(shG, x, y);
        // broad light and shade, in flat steps like the rest of the art
        if (sh < 0.36) put(px, py, P.dark, Math.min(4, Math.ceil((0.36 - sh) * 26)) * 13);
        else if (sh > 0.64) put(px, py, P.light, Math.min(4, Math.ceil((sh - 0.64) * 26)) * 14);
        const pd = at(pdG, x, y), wd = at(wdG, x, y), pl = at(plG, x, y);
        const high = pl > PL_T;
        if (!high && pl < PL_T - 0.16 && pd > P_OUT + 2 && wd > W_OUT + 7) continue;
        const WX = ox * DENSITY + px, wx = ox + x, r = this.hash(WX, WY);
        const lake = wd < W_IN && at(wdG, x - 9, y) < W_IN && at(wdG, x + 9, y) < W_IN;
        if (!lake && !high && at(plG, x, y - CLIFF) > PL_T) {
          let k = 0.5;
          while (k < CLIFF && at(plG, x, y - k) <= PL_T) k += 0.5;
          this.wall(put, px, py, wx, wy, k, wd < W_IN, pd < P_IN);
          continue;
        }
        // soft shade where a wall meets the lower ground
        if (!lake && !high && at(plG, x, y - CLIFF - 3) > PL_T) put(px, py, P.cliff[3], 90);
        if (high && !lake) {
          const s = at(plG, x, y + 1) <= PL_T || at(plG, x, y + 0.5) <= PL_T;
          if (s) { put(px, py, P.cliff[0], 255, 1.04); continue; }
          if (at(plG, x - 1, y) <= PL_T || at(plG, x + 1, y) <= PL_T || at(plG, x, y - 1) <= PL_T) put(px, py, P.cliff[0], 200);
          else put(px, py, P.light, 26);
        }
        if (pd > P_OUT + 2 && wd > W_OUT + 7) continue;
        const wob = (this.hash(WX >> 2, WY >> 2) - 0.5) * 1.1;
        if (wd < W_IN) this.wet(put, px, py, wx, wy, wd, pd, r, at(wdG, x, y - 2.5) > W_IN);
        else if (pd + wob < P_IN) this.walk(put, px, py, wx, wy, pd + wob, r);
        else if (wd < W_OUT + wob) this.bank(put, px, py, wx, wy, r);
        else if (pd + wob < P_OUT) put(px, py, P.path[2], 170 - (pd + wob - P_IN) * 60);
        else if (pd + wob < P_OUT + 1.2) put(px, py, P.dark, 40);
      }
      if (py % 6 === 5) yield;
    }

    // things that stand on the ground: tufts, flowers, gravel, reeds, lily pads
    for (let y = 0; y < CH; y += 4) {
      for (let x = 0; x < CH; x += 4) {
        const wx = ox + x + 2, wy = oy + y + 2, h1 = this.hash(wx, wy), h2 = this.hash(wx + 9001, wy);
        const X = Math.floor((x + h1 * 4) * DENSITY), Y = Math.floor((y + h2 * 4) * DENSITY);
        const cx = X / DENSITY, cy = Y / DENSITY, wd = at(wdG, cx, cy), pd = at(pdG, cx, cy);
        if (wd < W_IN) {
          if (!P.ice && wd < -5 && h1 < 0.05) this.lily(put, X, Y, h2);
          continue;
        }
        if (at(plG, cx, cy) <= PL_T && at(plG, cx, cy - CLIFF - 1) > PL_T) continue;
        if (wd < W_OUT + 6) {
          if (P.water && !P.ice && wd > W_OUT - 1 && h1 < 0.42) this.reed(put, X, Y, h2);
          continue;
        }
        if (pd < P_OUT + 1) continue;
        const fl = this.noise(wx, wy, 90, 5) * 0.7 + this.noise(wx, wy, 30, 6) * 0.3;
        const gr = this.noise(wx, wy, 70, 7) * 0.7 + this.noise(wx, wy, 24, 17) * 0.3;
        if (fl > 0.62 && h1 < (fl - 0.62) * 3.4 * P.dotK) this.bloom(put, X, Y, P.dots[Math.floor(h2 * P.dots.length)], h1, volcano);
        else if (gr > 0.64 && h2 < (gr - 0.64) * 4) this.tuft(put, mul, X, Y, h1);
        else if (this.noise(wx, wy, 50, 8) > 0.8 && h1 < 0.3) this.stone(put, mul, X, Y, h2);
      }
      if (y % 32 === 28) yield;
    }
  }

  /** `k`: units below the rim */
  private wall(put: Put, px: number, py: number, wx: number, wy: number, k: number, water: boolean, path: boolean): void {
    const P = this.pal, C = P.cliff;
    if (water && P.water) {
      // a waterfall where a stream spills over
      const W = P.water, strand = this.hash(Math.floor(wx * 2), 71), run = this.hash(Math.floor(wx * 2), Math.floor((wy + strand * 40) / 3));
      if (k >= CLIFF - 0.5 && Math.floor(wx) % 4 === 0 && px % 2 === 0) this.fallBuf.push(Math.floor(wx), Math.floor(wy));
      put(px, py, P.ice ? (strand < 0.4 ? W[2] : W[1]) : k < 1.2 || run < 0.3 ? W[2] : strand < 0.5 ? W[1] : W[0], 255, P.ice ? 1 : 1.06);
      return;
    }
    if (path) { const s = k % 3; put(px, py, s < 0.6 ? P.path[1] : s > 2.4 ? P.path[2] : P.path[0], 255, 1.05 - k * 0.03); return; } // steps
    // uneven courses of rock, each block lit along its top
    const row = Math.floor((k + this.hash(Math.floor(wx / 7), 5) * 1.6) / 3), bx = (wx + row * 3.7) / 5.4, col = Math.floor(bx), fx = (bx - col) * 5.4, fy = (k + this.hash(Math.floor(wx / 7), 5) * 1.6) - row * 3;
    const t = this.hash(col + 31, row * 7 + Math.floor(wy / 40));
    const crack = fx < 0.55 || fy < 0.5 && k > 1;
    if (crack) { put(px, py, this.pal === TERRAIN.volcano && t < 0.24 ? '#ff6a2a' : C[3]); return; }
    put(px, py, k < 1 ? C[0] : fy < 1.1 || fx < 1.1 ? C[1] : C[2], 255, (0.9 + t * 0.2) * (k < 1 ? 0.96 : 1.06 - k * 0.03));
    if (t < 0.12 && k > 1.4 && fx > 1.4 && !P.ice) put(px, py, P.grass[0], 170);
  }

  private wet(put: Put, px: number, py: number, wx: number, wy: number, wd: number, pd: number, r: number, underBank: boolean): void {
    const P = this.pal, W = P.water!;
    if (pd < P_IN - 0.5) {
      // plank bridge
      const s = ((Math.floor(wx + wy) % 4) + 4) % 4, f = (wx + wy) - Math.floor((wx + wy) / 4) * 4;
      if (pd > P_IN - 1.6) put(px, py, '#5a3a24'); else put(px, py, f < 0.5 ? '#4a2e1c' : f < 1.1 ? '#c0925e' : '#a0744a', 255, 0.94 + this.hash(Math.floor((wx + wy) / 4), 3) * 0.12 + s * 0);
      return;
    }
    if (underBank) { put(px, py, W[0], 255, 0.72); return; }
    const edge = W_IN - wd;
    if (P.ice) { const c = Math.abs(((wx * 0.7 + wy * 1.9 + this.noise(wx, wy, 14, 41) * 26) % 34) - 17) < 0.5; put(px, py, c ? W[2] : edge < 1 ? W[2] : wd < 0 ? W[0] : W[1], 255, r < 0.01 ? 1.06 : 1); return; }
    if (edge < 0.9) { put(px, py, W[2], 235); return; } // foam line
    // ripples: thin broken highlights running across the flow
    const n = this.noise(wx, wy * 2.4, 15, 42) + this.noise(wx, wy * 2.4, 6, 43) * 0.35, rip = Math.abs((n * 5) % 1 - 0.5) < 0.05;
    const depth = Math.min(1, Math.max(0, (3 - wd) / 14)), c = depth > 0.5 || (wd < W_IN / 2 && depth > 0.02 && n > 0.75) ? W[0] : W[1];
    put(px, py, rip && n > 0.62 ? W[2] : c, 255, rip && n > 0.62 ? 0.94 : edge < 2.4 ? 1.12 : 1.04 - depth * 0.12);
  }

  private walk(put: Put, px: number, py: number, wx: number, wy: number, pd: number, r: number): void {
    const P = this.pal, rim = pd > P_IN - 1.4;
    if (P.slab) {
      // flagstones: each one its own tone, bevelled, moss in the joints
      const row = Math.floor(wy / 7), fy = wy - row * 7, bx = (wx + row * 5) / 11, col = Math.floor(bx), fx = (bx - col) * 11, t = this.hash(col, row + 500);
      if (fx < 0.6 || fy < 0.6) { put(px, py, t < 0.4 ? P.grass[0] : P.path[2], 255, 0.82); return; }
      put(px, py, fx < 1.2 || fy < 1.2 ? P.path[1] : fx > 10.3 || fy > 6.3 ? P.path[2] : P.path[0], 255, 0.92 + t * 0.15 - (r < 0.03 ? 0.08 : 0));
      return;
    }
    if (rim) { put(px, py, P.path[2], 255, 0.96); return; }
    const n = this.noise(wx, wy, 9, 31), peb = this.hash(Math.floor(wx / 3), Math.floor(wy / 3) + 70);
    if (peb < 0.05) { // a small rounded pebble, lit from the upper left
      const u = wx - Math.floor(wx / 3) * 3 - 1.5, v = wy - Math.floor(wy / 3) * 3 - 1.5, q = u * u + v * v * 1.7;
      if (q < 0.7 + peb * 14) { put(px, py, P.path[u + v < -0.2 ? 1 : 2], 255, u + v < -0.2 ? 1.06 : 0.9); return; }
    }
    put(px, py, n > 0.66 ? P.path[1] : n < 0.24 ? P.path[2] : P.path[0], 255, (pd < 3 ? 1.03 : 1) - (r < 0.02 ? 0.07 : 0) + (n < 0.24 ? 0.08 : 0));
  }

  /** a line of rounded stones along the water */
  private bank(put: Put, px: number, py: number, wx: number, wy: number, r: number): void {
    const P = this.pal, S = 3.4, cy = Math.floor(wy / 2.8), sx = wx + (cy & 1) * 1.7, cx = Math.floor(sx / S);
    const t = this.hash(cx, cy + 999), dx = (sx / S - cx - 0.5) * 2, dy = (wy / 2.8 - cy - 0.5) * 2, q = dx * dx + dy * dy;
    if (t > 0.82) { put(px, py, P.grass[r < 0.5 ? 0 : 1], 190); return; }
    if (q > 0.95) { put(px, py, P.cliff[3], 200); return; }
    put(px, py, P.water![3], 255, (dx + dy * 1.4 < -0.6 ? 1.16 : dx + dy * 1.4 > 0.8 ? 0.74 : 0.96) + (t - 0.4) * 0.16);
  }

  private bloom(put: Put, X: number, Y: number, c: string, h: number, ember: boolean): void {
    if (ember) { put(X, Y, c); put(X + 1, Y, c, 160); return; }
    const g = this.pal.grass;
    for (let k = 1; k < 5; k++) put(X, Y + k, g[0]);
    put(X + 1, Y + 3, g[1]); put(X - 1, Y + 2, g[1]);
    for (const [u, v] of h < 0.1 ? [[0, -2], [2, 0], [-2, 0], [0, 2], [1, -1], [-1, -1], [1, 1], [-1, 1], [0, -1], [1, 0], [-1, 0], [0, 1]] : [[0, -1], [1, 0], [-1, 0], [0, 1]]) put(X + u, Y + v, c, 255, v > 0 ? 0.86 : 1);
    put(X, Y, c === '#ffd24a' ? '#ffffff' : '#ffe070');
  }

  private tuft(put: Put, mul: Mul, X: number, Y: number, h: number): void {
    const g = this.pal.grass, n = 4 + Math.floor(h * 4);
    for (let k = -n; k <= n; k++) mul(X + k, Y + 1, 0.85);
    for (let b = 0; b < n; b++) {
      const u = b - (n - 1) / 2, L = 7 + this.hash(X + b, Y) * 6 - Math.abs(u);
      for (let k = 0; k < L; k++) { const x = Math.round(X + u * 1.6 + (u * k * k) / 46); put(x, Y - k, k > L * 0.4 ? g[1] : g[0], 255, k > L - 2 ? 1.22 : 1); }
    }
  }

  private stone(put: Put, mul: Mul, X: number, Y: number, h: number): void {
    const g = this.pal.gravel, w = 2 + h * 3;
    for (let k = -w - 1; k <= w + 2; k++) mul(Math.round(X + k), Math.round(Y + w * 0.7 + 1), 0.78);
    for (let v = -w; v <= w; v++) for (let u = -w; u <= w; u++) if ((u / w) ** 2 + (v / (w * 0.75)) ** 2 <= 1) put(Math.round(X + u), Math.round(Y + v), u + v * 1.5 < -w * 0.4 ? g[0] : g[1], 255, u + v * 1.5 > w ? 0.78 : 1);
  }

  private reed(put: Put, X: number, Y: number, h: number): void {
    const g = this.pal.grass;
    for (let b = 0; b < 3; b++) {
      const L = 9 + this.hash(X + b * 3, Y) * 9, u = b - 1;
      for (let k = 0; k < L; k++) put(Math.round(X + u * 2 + (u * k * k) / 90), Y - k, k > L * 0.5 ? g[1] : g[0]);
      if (h < 0.4 && b === 1) for (let k = 0; k < 4; k++) { put(X, Math.round(Y - L - k), '#8a5a34'); put(X + 1, Math.round(Y - L - k), '#6a4024'); }
    }
  }

  private lily(put: Put, X: number, Y: number, h: number): void {
    const w = 4 + h * 4;
    for (let v = -w; v <= w; v++)
      for (let u = -w; u <= w; u++) {
        const q = (u / w) ** 2 + (v / (w * 0.6)) ** 2;
        if (q > 1 || (u > 0 && Math.abs(v) < u * 0.35)) continue;
        put(Math.round(X + u), Math.round(Y + v), q > 0.7 ? '#2f7a40' : u + v < -1 ? '#8ed078' : '#4fa050');
      }
    if (h > 0.55) for (const [u, v, c] of [[0, -3, '#ffd8e6'], [-2, -2, '#f28ab0'], [2, -2, '#f28ab0'], [-1, -3, '#f8b0cc'], [1, -3, '#f8b0cc'], [0, -2, '#ffffff'], [0, -1, '#ffe070'], [-1, -1, '#f28ab0'], [1, -1, '#f28ab0']] as [number, number, string][]) put(X + u, Y + v, c);
  }
}

type Put = (x: number, y: number, c: string, a?: number, bright?: number) => void;
type Mul = (x: number, y: number, k: number) => void;

import Phaser from 'phaser';
import { perf } from './perf';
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

const CH = 256; // chunk size in world units (= texture pixels)
// half-widths, in world units, of paths and streams and their edges
const P_IN = 7, P_OUT = 9, W_IN = 6, W_OUT = 9;
const rgb = (c: string): [number, number, number] => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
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
  private cols: Record<string, [number, number, number]> = {};
  private seed = 1;

  constructor(private scene: Phaser.Scene) {}

  reset(pal: TerrainPal, seed: number): void {
    this.pal = pal;
    this.seed = seed >>> 0 || 1;
    this.cols = {};
    for (const img of this.chunks.values()) this.spare.push(img.setVisible(false));
    for (const img of this.cold.values()) this.spare.push(img);
    this.chunks.clear();
    this.cold.clear();
  }

  private col(c: string): [number, number, number] { return (this.cols[c] ??= rgb(c)); }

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
    const M = 64;
    const x0 = Math.floor((v.x - M) / CH), x1 = Math.floor((v.right + M) / CH), y0 = Math.floor((v.y - M) / CH), y1 = Math.floor((v.bottom + M) / CH);
    const want = new Set<number>();
    let built = 0;
    for (let cy = y0; cy <= y1; cy++)
      for (let cx = x0; cx <= x1; cx++) {
        const k = (cx + 32768) * 65536 + (cy + 32768);
        want.add(k);
        if (this.chunks.has(k)) continue;
        const warm = this.cold.get(k);
        if (warm) { this.cold.delete(k); this.chunks.set(k, warm.setVisible(true)); continue; }
        // one new chunk a frame at most; the first frame of a run builds the whole view
        if (built >= 1 && this.chunks.size > 0) continue;
        const t0 = performance.now();
        this.chunks.set(k, this.build(cx, cy));
        perf.chunk(performance.now() - t0);
        built++;
      }
    for (const [k, img] of this.chunks) if (!want.has(k)) { this.cold.set(k, img.setVisible(false)); this.chunks.delete(k); }
    // keep the 16 most recently left chunks (a Map iterates oldest first)
    for (const [k, img] of this.cold) { if (this.cold.size <= 16) break; this.spare.push(img); this.cold.delete(k); }
  }

  private build(cx: number, cy: number): Phaser.GameObjects.Image {
    let img = this.spare.pop();
    if (!img) {
      const key = `terrain-${this.n++}`;
      this.scene.textures.createCanvas(key, CH, CH);
      img = this.scene.add.image(0, 0, key).setOrigin(0).setDepth(-9e5);
    }
    const tex = this.scene.textures.get(img.texture.key) as Phaser.Textures.CanvasTexture;
    const data = tex.context.createImageData(CH, CH);
    this.fallBuf = [];
    this.paint(data.data, cx * CH, cy * CH);
    img.setData('falls', this.fallBuf);
    tex.context.putImageData(data, 0, 0);
    tex.refresh();
    keepTexture(tex.key, data);
    return img.setPosition(cx * CH, cy * CH).setVisible(true);
  }

  private paint(d: Uint8ClampedArray, ox: number, oy: number): void {
    const P = this.pal;
    const put = (x: number, y: number, c: string, a = 255) => {
      if (x < 0 || y < 0 || x >= CH || y >= CH) return;
      const i = (y * CH + x) * 4, [r, g, b] = this.col(c);
      d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a;
    };
    const flat = !P.water;
    // 4-unit cells: soft patches, meadows, tall grass, gravel
    for (let y = 0; y < CH; y += 4)
      for (let x = 0; x < CH; x += 4) {
        const wx = ox + x + 2, wy = oy + y + 2;
        const sh = this.noise(wx, wy, 180, 9);
        const fl = this.noise(wx, wy, 90, 5) * 0.7 + this.noise(wx, wy, 30, 6) * 0.3;
        const gr = this.noise(wx, wy, 70, 7) * 0.7 + this.noise(wx, wy, 24, 17) * 0.3;
        const gv = this.noise(wx, wy, 50, 8);
        for (let k = 0; k < 16; k++) {
          const px = x + (k & 3), py = y + (k >> 2), r = this.hash(ox + px, oy + py);
          if (sh < 0.3 && r < (0.3 - sh) * 1.6) put(px, py, P.dark, 60);
          else if (sh > 0.72 && r < (sh - 0.72) * 1.4) put(px, py, P.light, 70);
          if (fl > 0.66 && r > 1 - (fl - 0.66) * 0.7 * P.dotK) {
            put(px, py, P.dots[Math.floor(this.hash(ox + px + 7, oy + py) * P.dots.length)]);
            if (!flat) put(px, py + 1, P.grass[0]);
          }
          if (gr > 0.69 && r < (gr - 0.69) * 0.6) {
            const c = r < (gr - 0.64) * 0.5 ? P.grass[1] : P.grass[0];
            put(px, py, c); put(px, py - 1, c);
            if (r < 0.05) put(px, py - 2, P.grass[1]);
          }
          if (gv > 0.84 && r < (gv - 0.84) * 0.35) { put(px, py, P.gravel[0]); put(px + 1, py, P.gravel[0]); put(px, py + 1, P.gravel[1]); put(px + 1, py + 1, P.gravel[1]); }
        }
      }
    // paths, streams, banks and fords: distances sampled every 4 units, interpolated per pixel
    const G = CH / 4 + 1, pdG = new Float32Array(G * G), wdG = new Float32Array(G * G), plG = new Float32Array(G * (G + 4));
    for (let j = 0; j < G; j++)
      for (let i = 0; i < G; i++) {
        const wx = ox + i * 4, wy = oy + j * 4;
        const pd = this.line(wx, wy, 260, 1, 600, 0.38);
        pdG[j * G + i] = pd < 0 ? 999 : pd;
        wdG[j * G + i] = this.water(wx, wy);
      }
    // terraces, with three extra rows above the chunk so walls can look up at their rim
    for (let j = -3; j < G + 1; j++) for (let i = 0; i < G; i++) plG[(j + 3) * G + i] = this.plateau(ox + i * 4, oy + j * 4);
    const plAt = (x: number, y: number) => {
      x = x < 0 ? 0 : x > CH - 1 ? CH - 1 : x;
      const yy = Math.min(y + 12, CH + 11), i = x >> 2, j = yy >> 2, fx = (x & 3) / 4, fy = (yy & 3) / 4, k = j * G + i;
      const a = plG[k], b = plG[k + 1], c = plG[k + G], e = plG[k + G + 1];
      return (a + (b - a) * fx) * (1 - fy) + (c + (e - c) * fx) * fy;
    };
    const lerp2 = (A: Float32Array, x: number, y: number) => {
      const i = x >> 2, j = y >> 2, fx = (x & 3) / 4, fy = (y & 3) / 4, k = j * G + i;
      const a = A[k], b = A[k + 1], c = A[k + G], e = A[k + G + 1];
      return (a + (b - a) * fx) * (1 - fy) + (c + (e - c) * fx) * fy;
    };
    for (let py = 0; py < CH; py++)
      for (let px = 0; px < CH; px++) {
        const pd = lerp2(pdG, px, py), wd = lerp2(wdG, px, py), pl = plAt(px, py);
        const WX = ox + px, WY = oy + py, r = this.hash(WX * 3, WY * 5), onPath = pd < P_IN;
        const lakeHere = wd < W_IN && lerp2(wdG, Math.max(0, px - 9), py) < W_IN && lerp2(wdG, Math.min(CH - 1, px + 9), py) < W_IN;
        if (!lakeHere && pl <= PL_T && (plAt(px, py - 3) > PL_T || plAt(px, py - 6) > PL_T || plAt(px, py - CLIFF) > PL_T)) {
          // rock wall below a terrace's south rim
          let k = 1;
          while (k <= CLIFF && plAt(px, py - k) <= PL_T) k++;
          const C = P.cliff;
          if (wd < W_IN && P.water) {
            // a waterfall where a stream spills over
            const W = P.water;
            if (k >= CLIFF && WX % 4 === 0) this.fallBuf.push(WX, WY);
            put(px, py, P.ice ? ((WX + k) % 4 ? W[1] : W[2]) : (WX * 3 + WY * 7 + Math.floor(WY / 2)) % 5 < 2 ? W[2] : (WX & 1) ? W[1] : W[0]);
          } else if (onPath) put(px, py, k % 3 === 0 ? P.path[2] : k % 3 === 1 ? P.path[1] : P.path[0]); // steps cut into the wall
          else {
            const crack = this.hash(Math.floor(WX / 3), Math.floor(WY / 5) + 77) < 0.18 && (WX % 3 === 0);
            const col = k >= CLIFF ? C[3] : crack ? C[3] : k < 3 ? C[1] : (WX + Math.floor(WY / 3)) % 7 === 0 ? C[3] : C[2];
            put(px, py, P === TERRAIN.volcano && crack && r < 0.3 ? '#ff6a2a' : col);
            if (k >= CLIFF) put(px, py + 1, C[3], 90);
          }
          continue;
        }
        if (pl > PL_T) {
          // terrace top: a little lighter, with a bright rim along its edges
          if (plAt(px, py + 1) <= PL_T || plAt(px - 1, py) <= PL_T || plAt(px + 1, py) <= PL_T) put(px, py, P.cliff[0]);
          else if (r < 0.35) put(px, py, P.light, 40);
        }
        if (pd > P_OUT && wd > W_OUT + 6) continue;
        if (wd < W_IN) {
          const W = P.water!;
          if (onPath && (Math.floor(WX / 4) + Math.floor(WY / 4)) % 3 === 0 && (WX & 3) && (WY & 3)) {
            // stepping stones where the path fords the stream
            put(px, py, (WY & 3) === 1 ? P.gravel[0] : W[3]);
          } else put(px, py, P.ice ? (r < 0.04 ? W[2] : wd < W_IN / 2 ? W[1] : W[0]) : wd < W_IN / 2 ? W[0] : r < 0.025 ? W[2] : W[1]);
          // lily pads out on open water
          if (!P.ice && wd < -6) {
            const cx = Math.floor(WX / 9), cy = Math.floor(WY / 7), hc = this.hash(cx + 4242, cy);
            if (hc < 0.035) {
              const dx = WX - (cx * 9 + 4), dy = WY - (cy * 7 + 3);
              if (dx * dx + dy * dy * 2 < 7) put(px, py, dx === 1 && dy === -1 && hc < 0.04 ? '#f2a6c0' : dx + dy < 0 ? '#7cc070' : '#4a9a48');
            }
          }
        } else if (onPath) {
          if (P.slab) {
            const row = Math.floor(WY / 7), seam = WY % 7 === 0 || (WX + row * 5) % 11 === 0;
            put(px, py, seam ? P.path[2] : r < 0.08 ? P.path[1] : P.path[0]);
          } else put(px, py, r < 0.07 ? P.path[1] : r < 0.12 ? P.path[2] : P.path[0]);
        } else if (wd < W_OUT) {
          const st = this.hash(Math.floor(WX / 3), Math.floor(WY / 2) + 999);
          put(px, py, st < 0.45 ? P.water![3] : st < 0.6 ? P.gravel[0] : P.grass[0], st < 0.6 ? 255 : 160);
        } else if (wd < W_OUT + 6 && !P.ice && P.water) {
          // reeds along the shore
          if (r < 0.09) { put(px, py, P.grass[0]); put(px, py - 1, P.grass[0]); put(px, py - 2, P.grass[1]); if (r < 0.025) put(px, py - 3, '#c8a868'); }
        } else if (pd < P_OUT && r < 0.5) put(px, py, P.path[2], 200);
      }
  }
}

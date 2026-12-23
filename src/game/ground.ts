import type Phaser from 'phaser';
import { rgba } from './pix';

// Seamless ground tiles, one pixel per world unit: three close flat tones in broad patches, then
// small tufts, pebbles and flowers. The terrain layer (terrain.ts) draws paths and water on top.

/** tile size in world units; a power of two, which tile sprites need to repeat cheaply */
export const TILE = 256;
const S = TILE;

interface GroundPal {
  base: string; tones: [string, string]; // darker, lighter patches
  tuft: [string, string]; // blade, tip
  pebble: [string, string]; dots: string[];
  tuftN: number; dotN: number; cracks?: boolean; snow?: boolean;
}

const GROUNDS: Record<string, [number, GroundPal]> = {
  'tile-qingyun': [1337, { base: '#7fb38a', tones: ['#74a681', '#8dc096'], tuft: ['#5b9070', '#b4dcae'], pebble: ['#b3bac8', '#8c93a4'], dots: ['#ffffff', '#f6b8c8', '#f0d070'], tuftN: 120, dotN: 7 }],
  'tile-qingyun-summer': [2024, { base: '#69a878', tones: ['#5d9b6f', '#78b584'], tuft: ['#437f5c', '#a4d49a'], pebble: ['#b3bac8', '#8c93a4'], dots: ['#ffffff', '#f0d070', '#a8d8f0'], tuftN: 150, dotN: 6 }],
  'tile-qingyun-autumn': [1031, { base: '#c4b47a', tones: ['#b6a56c', '#d1c38a'], tuft: ['#968050', '#eedda6'], pebble: ['#c4beb4', '#968e84'], dots: ['#de6a3a', '#f0a84a', '#b83e30'], tuftN: 105, dotN: 12 }],
  'tile-qingyun-winter': [1225, { base: '#dfe8f3', tones: ['#d0dcec', '#ebf2f9'], tuft: ['#a9bbd4', '#ffffff'], pebble: ['#b4bdcc', '#8a96ac'], dots: ['#e0506a', '#ffffff'], tuftN: 80, dotN: 3, snow: true }],
  'tile-bamboo': [808, { base: '#6a9c78', tones: ['#5e8f6d', '#78aa84'], tuft: ['#437358', '#9fcc9a'], pebble: ['#a4ada6', '#78827c'], dots: ['#e4eec0', '#ffffff', '#e8d890'], tuftN: 150, dotN: 6 }],
  'tile-bamboo-autumn': [909, { base: '#b0a36c', tones: ['#a29560', '#beb17b'], tuft: ['#7e7046', '#e0d49a'], pebble: ['#b0a89a', '#7c7468'], dots: ['#f0c050', '#d89a3a', '#d8583a'], tuftN: 120, dotN: 11 }],
  'tile-volcano': [777, { base: '#46343a', tones: ['#3b2a31', '#524046'], tuft: ['#2a1d24', '#6a5458'], pebble: ['#6e5a5c', '#33242a'], dots: [], tuftN: 46, dotN: 0, cracks: true }],
};

export function makeGrounds(scene: Phaser.Scene): void {
  for (const [key, [seed, P]] of Object.entries(GROUNDS)) scene.textures.addCanvas(key, paint(seed, P));
}

/** a tuft of grass around its foot, as offsets */
export const TUFT = [[0, 0], [0, -1], [0, -2], [2, 0], [2, -1], [-2, 0], [-2, -1]];

function paint(seed: number, P: GroundPal): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d')!, img = ctx.createImageData(S, S), d = img.data;
  const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  /** one pixel; wraps around, so the tile has no seams */
  const put = (col: string, x: number, y: number) => {
    d.set(rgba(col), (((Math.floor(y) % S) + S) % S * S + (((Math.floor(x) % S) + S) % S)) * 4);
  };
  const lattice = (n: number) => { const g = Float32Array.from({ length: n * n }, r); return (x: number, y: number) => {
    const u = (x / S) * n, v = (y / S) * n, i = Math.floor(u), j = Math.floor(v), f = u - i, h = v - j, a = f * f * (3 - 2 * f), b = h * h * (3 - 2 * h);
    const at = (p: number, q: number) => g[(q % n) * n + (p % n)];
    const t = at(i, j) + (at(i + 1, j) - at(i, j)) * a, w = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * a;
    return t + (w - t) * b;
  }; };
  const big = lattice(7), fine = lattice(26);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const v = big(x, y) + 0.25 * fine(x, y);
      put(v > 0.8 ? P.tones[1] : v < 0.4 ? P.tones[0] : P.base, x, y);
    }
  // wind ripples on the snow
  if (P.snow) for (let i = 0; i < 40; i++) { const x = r() * S, y = r() * S, n = 5 + r() * 9; for (let k = 0; k < n; k++) put(P.tones[r() < 0.5 ? 1 : 0], x + k, y + (k > n / 2 ? 1 : 0)); }
  for (let i = 0; i < P.tuftN; i++) {
    const x = r() * S, y = r() * S;
    for (const [u, v] of TUFT) put(P.tuft[0], x + u, y + v);
    put(P.tuft[1], x, y - 3);
  }
  for (let i = 0; i < 9; i++) { const x = r() * S, y = r() * S; for (const [u, v, k] of [[0, 0, 1], [1, 0, 1], [2, 0, 1], [0, -1, 0], [1, -1, 0]]) put(P.pebble[k], x + u, y + v); }
  // flowers grow in little groups of one colour
  for (let i = 0; i < P.dotN; i++) {
    const X = r() * S, Y = r() * S, col = P.dots[(r() * P.dots.length) | 0];
    for (let k = 0; k < 4; k++) {
      const x = X + r() * 16 - 8, y = Y + r() * 10 - 5;
      for (const [u, v] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) put(col, x + u, y + v);
      put(col === '#f0d070' ? '#ffffff' : '#f0c060', x, y);
    }
  }
  if (P.cracks)
    for (let i = 0; i < 9; i++) {
      // fissures with heat showing through
      let x = r() * S, y = r() * S, a = r() * 6.28;
      const n = 20 + r() * 26;
      for (let k = 0; k < n; k++) {
        const w = Math.sin((k / n) * Math.PI) * 1.8;
        for (let u = -w; u <= w; u++) put('#1f1318', x - Math.sin(a) * u, y + Math.cos(a) * u);
        if (w > 1) put(w > 1.6 ? '#ff9a40' : '#d8481c', x, y);
        a += (r() - 0.5) * 0.9;
        x += Math.cos(a); y += Math.sin(a);
      }
    }
  ctx.putImageData(img, 0, 0);
  return c;
}

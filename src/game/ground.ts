import type Phaser from 'phaser';
import { DENSITY, rgba } from './pix';

// Seamless ground tiles, painted at DENSITY pixels per world unit: broad soft tones first, then
// tufts, pebbles and small flowers. The terrain layer (terrain.ts) draws paths and water on top.

/** tile size in world units; its texture is a power of two, which tile sprites need to repeat cheaply */
export const TILE = 256;
const S = TILE * DENSITY;

interface GroundPal {
  base: string; tones: [string, string, string]; // darker, lighter, lightest
  tuft: [string, string, string]; pebble: [string, string]; dots: string[]; stem: string;
  tuftN: number; dotN: number; cracks?: boolean; snow?: boolean;
}

const GROUNDS: Record<string, [number, GroundPal]> = {
  'tile-qingyun': [1337, { base: '#8ecb78', tones: ['#7fbd6c', '#9dd686', '#b0e097'], tuft: ['#4f9850', '#6bb364', '#c4ecaa'], pebble: ['#d6dae0', '#8a929e'], dots: ['#ffffff', '#ffd24a', '#f2a6c0', '#c8b0ff'], stem: '#4f9850', tuftN: 230, dotN: 46 }],
  'tile-qingyun-summer': [2024, { base: '#74bb64', tones: ['#66ab58', '#84c972', '#9ad886'], tuft: ['#3c8642', '#55a352', '#b0e492'], pebble: ['#d6dae0', '#8a929e'], dots: ['#ffffff', '#ffd24a', '#8ad8ff'], stem: '#3c8642', tuftN: 320, dotN: 40 }],
  'tile-qingyun-autumn': [1031, { base: '#c8b868', tones: ['#b8a75a', '#d5c77a', '#e2d892'], tuft: ['#94803c', '#b09a50', '#f0e4a4'], pebble: ['#d6d2c8', '#968e80'], dots: ['#e0602a', '#f0a040', '#c04028', '#f8c050'], stem: '#8a6a38', tuftN: 190, dotN: 90 }],
  'tile-qingyun-winter': [1225, { base: '#e2eaf4', tones: ['#d2ddec', '#edf3fa', '#fbfdff'], tuft: ['#a4b6c8', '#c2d0de', '#ffffff'], pebble: ['#c4ccd8', '#8c98aa'], dots: ['#d84050', '#ffffff'], stem: '#94a8a0', tuftN: 70, dotN: 10, snow: true }],
  'tile-bamboo': [808, { base: '#6ea25c', tones: ['#5f9250', '#7db16a', '#90c07c'], tuft: ['#39713a', '#4f8c48', '#a4d48c'], pebble: ['#b0b6aa', '#6c746a'], dots: ['#c8e8a0', '#ffffff', '#e8d890'], stem: '#39713a', tuftN: 320, dotN: 44 }],
  'tile-bamboo-autumn': [909, { base: '#b2a55e', tones: ['#a29450', '#c0b46e', '#d0c684'], tuft: ['#7a6c34', '#94863f', '#e0d490'], pebble: ['#b0a89a', '#756c60'], dots: ['#f0c040', '#d8a030', '#e05030'], stem: '#6e6030', tuftN: 230, dotN: 80 }],
  'tile-volcano': [777, { base: '#46302c', tones: ['#382523', '#543b35', '#644840'], tuft: ['#241616', '#34221f', '#705248'], pebble: ['#6e5248', '#1e1212'], dots: [], stem: '#000000', tuftN: 80, dotN: 0, cracks: true }],
};

export function makeGrounds(scene: Phaser.Scene): void {
  for (const [key, [seed, P]] of Object.entries(GROUNDS)) scene.textures.addCanvas(key, paint(seed, P));
}

function paint(seed: number, P: GroundPal): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d')!, img = ctx.createImageData(S, S), d = img.data;
  const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const put = (col: string, x: number, y: number, a = 1) => {
    // wraps around, so the tile has no seams
    const i = (((Math.round(y) % S) + S) % S * S + (((Math.round(x) % S) + S) % S)) * 4, k = rgba(col);
    d[i] += (k[0] - d[i]) * a; d[i + 1] += (k[1] - d[i + 1]) * a; d[i + 2] += (k[2] - d[i + 2]) * a; d[i + 3] = 255;
  };

  // two octaves of wrapping value noise give broad patches in four close tones
  const lattice = (n: number) => { const g = Float32Array.from({ length: n * n }, r); return (x: number, y: number) => {
    const u = (x / S) * n, v = (y / S) * n, i = Math.floor(u), j = Math.floor(v), f = u - i, h = v - j, a = f * f * (3 - 2 * f), b = h * h * (3 - 2 * h);
    const at = (p: number, q: number) => g[(q % n) * n + (p % n)];
    const t = at(i, j) + (at(i + 1, j) - at(i, j)) * a, w = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * a;
    return t + (w - t) * b;
  }; };
  const big = lattice(7), mid = lattice(22), fine = lattice(74);
  const tone = [P.tones[0], P.base, P.base, P.tones[1]].map(rgba);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const v = big(x, y) * 0.5 + mid(x, y) * 0.32 + fine(x, y) * 0.18, k = tone[v < 0.36 ? 0 : v < 0.62 ? 1 : 3], i = (y * S + x) * 4;
      d[i] = k[0]; d[i + 1] = k[1]; d[i + 2] = k[2]; d[i + 3] = 255;
    }
  // short strokes of light grass (or snow crust) lying across the patches
  for (let i = 0; i < (P.snow ? 260 : 900); i++) {
    const x = r() * S, y = r() * S, n = 2 + r() * (P.snow ? 9 : 3), col = r() < 0.55 ? P.tones[1] : r() < 0.6 ? P.tones[2] : P.tones[0];
    for (let k = 0; k < n; k++) put(col, x + k * (P.snow ? 1 : 0.4), y - (P.snow ? 0 : k), 0.8);
  }
  // tufts: a fan of blades, lit at the tips, standing in their own shade
  for (let i = 0; i < P.tuftN; i++) {
    const x = r() * S, y = r() * S, n = 3 + Math.floor(r() * 4);
    for (let k = -n; k <= n; k++) put(P.tuft[0], x + k * 0.8, y + 1, 0.35);
    for (let b = 0; b < n; b++) {
      const u = b - (n - 1) / 2, h = 5 + r() * 4 - Math.abs(u);
      for (let k = 0; k < h; k++) put(k > h - 2 ? P.tuft[2] : k > h * 0.45 ? P.tuft[1] : P.tuft[0], x + u * 1.6 + (u * k * k) / 40, y - k);
    }
  }
  for (let i = 0; i < 26; i++) {
    const x = r() * S, y = r() * S, w = 2 + r() * 2.4;
    for (let v = -w; v <= w; v++) for (let u = -w * 1.4; u <= w * 1.4; u++) { const q = (u / (w * 1.4)) ** 2 + (v / w) ** 2; if (q <= 1) put(u + v < -w * 0.2 ? P.pebble[0] : v > w * 0.5 ? P.tuft[0] : P.pebble[1], x + u, y + v); }
  }
  for (let i = 0; i < P.dotN; i++) {
    const x = r() * S, y = r() * S, col = P.dots[(r() * P.dots.length) | 0];
    for (let k = 1; k < 5; k++) put(P.stem, x, y + k);
    for (const [u, v] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) { put(col, x + u, y + v); if (r() < 0.5) put(col, x + u * 2, y + v * 2, 0.7); }
    put(col === '#ffd24a' ? '#ffffff' : '#ffe070', x, y);
  }
  if (P.cracks)
    for (let i = 0; i < 12; i++) {
      // forked fissures with heat showing through
      let x = r() * S, y = r() * S, a = r() * 6.28;
      const n = 30 + r() * 46;
      for (let k = 0; k < n; k++) {
        const w = Math.sin((k / n) * Math.PI) * 2.6;
        for (let u = -w - 1; u <= w + 1; u++) put('#170b0b', x - Math.sin(a) * u, y + Math.cos(a) * u);
        if (w > 1.2) { put('#d8481c', x, y); put('#ff8a38', x + 1, y); if (w > 2.2) put('#ffd070', x, y); }
        a += (r() - 0.5) * 0.9;
        x += Math.cos(a); y += Math.sin(a);
      }
    }
  ctx.putImageData(img, 0, 0);
  return c;
}

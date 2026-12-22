// Scenery, pickups and player projectiles, drawn with the shape kit in pix.ts.
// Palette letters of the plants, rocks and buildings are shared with stageArt.ts, which recolours
// them for each season. Pure data: no DOM / Phaser.
import { G, type Sprite } from './pix.ts';

const PI = Math.PI, sin = Math.sin, cos = Math.cos;
const rng = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const frames = (n: number, fn: (f: number) => Sprite): Sprite[] => Array.from({ length: n }, (_, i) => fn(i));

/** a leafy mass: overlapping lit balls, broken up by clumps of leaves */
function foliage(g: G, blobs: [number, number, number][], seed: number, c: { rim: string; mid: string; lit: string; spark?: string }): void {
  const r = rng(seed);
  // a lumpy silhouette instead of clean circles
  const lump = (x: number, y: number, s: number, grow: number, col: string) => {
    g.ell(x, y, s * 0.92 + grow, s * 0.76 + grow, col);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2 + s, d = 0.8 + 0.12 * sin(i * 2.7 + s); g.disc(x + cos(a) * s * d, y + sin(a) * s * 0.8 * d, s * 0.24 + grow, col); }
  };
  for (const [x, y, s] of blobs) lump(x, y, s, 0.6, c.rim);
  for (const [x, y, s] of blobs) {
    lump(x, y, s, 0, c.mid);
    g.shade(c.mid, c.lit, c.rim, 1.2);
    for (let i = 0; i < s * s * 0.55; i++) {
      const a = r() * PI * 2, d = Math.sqrt(r()) * 1.02, px = x + cos(a) * s * d, py = y + sin(a) * s * 0.8 * d;
      const up = -sin(a) * d - cos(a) * d * 0.45 + (r() - 0.5) * 0.5, col = up > 0.2 ? c.lit : up < -0.35 ? c.rim : c.mid;
      // a leaf clump: three short strokes fanning down
      g.dot(px, py, col).dot(px + 0.5, py, col).dot(px - 0.5, py + 0.5, col).dot(px + 1, py + 0.5, col);
      if (up > 0.2) g.dot(px, py + 0.5, c.mid);
      if (c.spark && r() < 0.1) g.dot(px, py - 0.5, c.spark).dot(px + 0.5, py - 0.5, c.spark);
    }
  }
}

const PINE = (() => {
  const g = new G(28, 38), r = rng(5);
  g.stroke([[13.5, 36, 2], [13.8, 20, 1.2]], 'e').shade('e', 'l', 'f');
  g.stroke([[12, 36, 0.8], [9.6, 37, 0.4]], 'f').stroke([[15, 36, 0.8], [17.4, 37, 0.4]], 'f');
  const tiers: [number, number, number][] = [[29, 13, 9], [22.5, 11, 8], [16, 8.8, 7.4], [10, 6.4, 7], [5, 4, 6]];
  for (const [y, w, h] of tiers) {
    const pts: number[][] = [[13.5, y - h]];
    for (let i = 0; i <= 6; i++) { const u = 1 - i / 3; pts.push([13.5 + u * w, y + (i % 2 ? -1.4 : 0.6) + (1 - Math.abs(u)) * 1.6]); }
    g.poly(pts.map(([x, yy]) => [13.5 + (x - 13.5) * 1.05, yy + 0.7]), 'a').poly(pts, 'c').shade('c', 'd', 'b', 1.6);
    for (let i = 0; i < w * 2.4; i++) {
      const u = r() * 2 - 1, t = r(), x = 13.5 + u * w * t, yy = y - h * (1 - t) + 0.5;
      g.stroke([[x, yy, 0.05], [x + u * 1.2, yy + 1, 0.05]], u < 0.1 ? 'd' : 'b');
    }
  }
  return g.outline('o').sprite({ o: '#10241e', a: '#173a30', b: '#256048', c: '#3a8a5c', d: '#7cc880', e: '#7a5236', f: '#4a3222', l: '#a87850' });
})();

const PEACH = (() => {
  const g = new G(38, 36, 2);
  g.stroke([[19, 34, 2.4], [18, 27, 1.7], [20, 20, 1.3]], 'e').stroke([[18, 27, 1.2], [11, 19, 0.8]], 'e').stroke([[19, 24, 1.1], [27, 17, 0.7]], 'e').shade('e', 'l', 'f');
  g.stroke([[17, 34, 0.9], [13.6, 35, 0.4]], 'f').stroke([[21, 34, 0.9], [24.4, 35, 0.4]], 'f');
  foliage(g, [[9, 16, 6.6], [29, 15, 7], [19, 17, 7], [14, 9, 6.8], [24, 8, 7], [19, 4.6, 5]], 11, { rim: 'a', mid: 'b', lit: 'c', spark: 'd' });
  return g.outline('o').sprite({ o: '#4a2030', a: '#b0507a', b: '#ee92b4', c: '#ffdcea', d: '#ffffff', e: '#7a5236', f: '#4a3022', l: '#a87c58' });
})();

const BAMBOO = (() => {
  const g = new G(20, 42, 3), r = rng(3);
  for (const [x, top, lean] of [[13, 7, 1.2], [5, 10, -1], [9, 1, 0.3]]) {
    const at = (y: number) => x + lean * ((41 - y) / 40) ** 2 * 4;
    g.stroke([[at(41), 41, 0.75], [at(28), 28, 0.7], [at(14), 14, 0.6], [at(top), top, 0.4]], 'b').shade('b', 'c', 'a');
    for (let y = 37; y > top; y -= 5) {
      g.rect(at(y) - 0.9, y, 2.4, 0.5, 'a').rect(at(y) - 0.6, y - 0.5, 1.6, 0.5, 'c');
      if (y > 32) continue;
      const d = r() < 0.5 ? -1 : 1;
      for (let k = 0; k < 4; k++) {
        const a = 0.2 + k * 0.42, L = 3.4 + r() * 2.4, bx = at(y) + d * 1.6, by = y - 1.4;
        g.stroke([[at(y), y, 0.1], [bx, by, 0.1]], 'a').stroke([[bx, by, 0.2], [bx + d * cos(a) * L * 0.5, by + sin(a - 0.7) * L * 0.6, 0.6], [bx + d * cos(a) * L, by + sin(a - 0.3) * L, 0.1]], k % 2 ? 'l' : 'm');
      }
    }
  }
  return g.outline('o').sprite({ o: '#12301a', a: '#2f6a30', b: '#58a24c', c: '#b0e488', l: '#3f8e40', m: '#74bc5a' });
})();

const BIGBAMBOO = (() => {
  const g = new G(34, 68, 4), r = rng(21);
  const stalks = [[7, 18, -1.6], [25, 15, 1.7], [12, 8, -0.7], [20, 5, 0.8], [16, 1, 0]];
  for (const [x, top, lean] of stalks) {
    const at = (y: number) => x + lean * ((67 - y) / 60) ** 2 * 3.4;
    g.stroke([[at(67), 67, 1.2], [at(45), 45, 1.1], [at(24), 24, 0.9], [at(top), top, 0.5]], 'k').stroke([[at(67), 67, 0.9], [at(45), 45, 0.8], [at(24), 24, 0.6], [at(top), top, 0.3]], 'b').shade('b', 'c', 'a');
    for (let y = 62; y > top + 2; y -= 6) g.rect(at(y) - 1.2, y, 3, 0.5, 'a').rect(at(y) - 0.8, y - 0.5, 2, 0.5, 'c');
  }
  // drooping leaf sprays, dense at the crown
  for (let i = 0; i < 74; i++) {
    const [x, top, lean] = stalks[i % 5], y = top + 2 + r() * (i < 52 ? 20 : 42), d = r() < 0.5 ? -1 : 1, bx = x + lean * ((67 - y) / 60) ** 2 * 3.4 + d * (1 + r() * 4), L = 4 + r() * 3.4, dr = 0.2 + r() * 0.7;
    g.stroke([[bx, y, 0.15], [bx + d * L * 0.5, y + L * 0.25 * dr, 0.7], [bx + d * L, y + L * dr, 0.05]], r() < 0.3 ? 'k' : r() < 0.55 ? 'l' : 'm');
  }
  return g.outline('o').sprite({ o: '#10281a', k: '#1e4a2a', a: '#2f6a30', b: '#5aa050', c: '#b4e690', l: '#3f8a40', m: '#86cc6a' });
})();

const ROCK = (() => {
  const g = new G(22, 15);
  g.poly([[1, 13], [2.4, 7], [7, 2], [12, 1], [17, 4.6], [20.6, 10], [20.4, 13.4]], 'b').shade('b', 'c', 'a', 1.6);
  g.poly([[4, 6.4], [7.4, 2.8], [12, 2], [10, 6.4], [6, 8]], 'd');
  g.poly([[12.6, 2.6], [16.4, 5.4], [15, 9], [10.8, 6.6]], 'c');
  g.stroke([[10.4, 6.6, 0.1], [9, 10, 0.1], [11, 13, 0.1]], 'a').stroke([[15, 9, 0.1], [17.4, 12.6, 0.1]], 'a');
  g.poly([[13, 11], [16, 9.6], [20.6, 11.6], [20.6, 14], [12, 14]], 'f').ell(4, 12.8, 3, 1.2, 'f').dot(14, 10.6, 'm').dot(16, 10.4, 'm').dot(18, 11.4, 'm').dot(3, 12, 'm').dot(5, 12.4, 'm');
  return g.outline('o').sprite({ o: '#232836', a: '#4a5266', b: '#7c8598', c: '#a8b2c4', d: '#dce4ee', f: '#5c9a52', m: '#9ad078' });
})();

const LANTERN = (() => {
  const g = new G(14, 23);
  g.rect(3, 20, 8, 2, 'b').rect(4.4, 18, 5.2, 2, 'b').rect(5.4, 11, 3.2, 7, 'b').rect(3.4, 9.4, 7.2, 1.6, 'b').shade('b', 'c', 'a');
  g.rect(4, 5, 6, 4.4, 'k').rect(4.6, 5.4, 4.8, 3.6, 'd').rect(6.6, 5, 0.5, 4.4, 'k').disc(6.5, 7.4, 1, 'w');
  g.poly([[0.4, 5], [13, 5], [10, 2.4], [8, 1.4], [5.4, 1.4], [3.4, 2.4]], 'b').shade('b', 'c', 'a').disc(6.6, 0.6, 0.8, 'c');
  return g.outline('o').sprite({ o: '#232836', a: '#5a6274', b: '#98a2b4', c: '#dfe6f0', d: '#ffc860', w: '#fff8d8', k: '#3a3240' });
})();

const PAVILION = (() => {
  const g = new G(46, 40), cx = 22.5;
  g.rect(1, 35, 44, 4, 'p').rect(3, 33, 40, 2.4, 'q').shade('p', 'q', 'n');
  for (let x = 5; x < 42; x += 6) g.rect(x, 35.6, 0.5, 3, 'n');
  g.rect(19, 35, 8, 1.4, 'q').rect(18, 37, 10, 1.4, 'q');
  // back rail, table, columns
  g.rect(8, 27, 30, 1, 'y').rect(8, 30, 30, 0.6, 'y');
  for (let x = 10; x < 37; x += 3) g.rect(x, 27.4, 0.6, 5.6, 'h');
  g.rect(20.4, 29, 5, 1, 'q').rect(22, 30, 1.6, 3, 'p').rect(22, 27.4, 1.4, 1.6, 'w');
  for (const x of [6, 14.6, 29, 37.6]) g.rect(x, 17, 2, 16.4, 'r').rect(x - 0.5, 32, 3, 1.4, 'p');
  g.shade('r', 'i', 's');
  g.rect(5, 18, 36, 1.6, 's').rect(5, 18.4, 36, 0.5, 'g');
  for (let x = 9; x < 38; x += 5) g.rect(x, 19.6, 3, 1, 'g');
  // double roof with upturned eaves
  const roof = (y: number, w: number, h: number, top: number) => {
    const pts = [[cx - w, y - 2.4], [cx - w * 0.72, y - h * 0.42], [cx - top, y - h], [cx + top, y - h], [cx + w * 0.72, y - h * 0.42], [cx + w, y - 2.4], [cx + w * 0.8, y + 0.4], [cx - w * 0.8, y + 0.4]];
    g.poly(pts, 'b').shade('b', 'c', 'a', 1.6);
    for (let i = -6; i <= 6; i++) g.stroke([[cx + (i / 6) * top, y - h, 0.05], [cx + (i / 6) * w * 0.8, y - 0.2, 0.05]], 'a');
    g.stroke([[cx - w - 0.6, y - 3.4, 0.4], [cx - w * 0.8, y + 0.2, 0.4], [cx + w * 0.8, y + 0.2, 0.4], [cx + w + 0.6, y - 3.4, 0.4]], 'g').stroke([[cx - top, y - h, 0.6], [cx + top, y - h, 0.6]], 'g');
  };
  roof(17.4, 21.6, 9, 9);
  g.rect(cx - 7, 7, 15, 2.6, 's').rect(cx - 6, 7.6, 13, 0.8, 'g');
  roof(7.4, 13, 6, 1.4);
  g.stroke([[cx + 0.2, 1.4, 1], [cx + 0.2, -0.4, 0.4]], 'g');
  return g.outline('o').sprite({ o: '#14242c', a: '#1c5058', b: '#2f8480', c: '#8adcc8', g: '#f4c860', s: '#6a1a18', r: '#b8342a', i: '#f07a5a', y: '#8a2a20', h: '#d88a5a', n: '#565e70', p: '#828a9c', q: '#c8d0dc', w: '#ffffff' });
})();

const pool = (w: number, h: number, seed: number, dress: (g: G, r: () => number) => void) => {
  const g = new G(w, h), r = rng(seed), cx = w / 2 - 0.5, cy = h / 2 - 0.5;
  // a ring of individual stones
  for (let i = 0; i < 26; i++) { const a = (i / 26) * PI * 2, s = 1.6 + r() * 1; g.ell(cx + cos(a) * (cx - 1.6), cy + sin(a) * (cy - 1.2), s + 0.5, s * 0.75 + 0.5, 'k').ell(cx + cos(a) * (cx - 1.6), cy + sin(a) * (cy - 1.2), s, s * 0.75, 'a').shade('a', 'b', 'k'); }
  dress(g, r);
  return g;
};
const POND = pool(48, 24, 9, (g) => {
  g.ell(23.5, 11.5, 20, 8.6, 's').ell(23.5, 12.2, 19.4, 7.8, 'c').ell(24, 13, 14, 5, 'h');
  for (const [x, y, w] of [[12, 8, 7], [26, 6.6, 9], [30, 15, 8], [15, 16, 6], [22, 11, 5]]) g.rect(x, y, w, 0.5, 'd').rect(x + 1.6, y + 1, w * 0.5, 0.5, 'd');
  for (const [x, y, r] of [[13, 12.4, 2.6], [31, 8.4, 2.2], [35, 14, 2.8], [21, 6.6, 1.8]]) g.ell(x + 0.3, y + 0.4, r, r * 0.55, 's').ell(x, y, r, r * 0.55, 'e').shade('e', 'm', 's').poly([[x, y], [x + r, y - 0.8], [x + r, y + 0.2]], 'c');
  for (const [x, y] of [[31, 6.8], [13.6, 10.8]]) g.poly([[x - 2, y - 0.6], [x, y + 1], [x + 2, y - 0.6], [x, y - 2.4]], 'f').poly([[x - 0.8, y - 0.6], [x, y + 0.6], [x + 0.8, y - 0.6], [x, y - 1.8]], 'w');
}).outline('o').sprite({ o: '#2c3444', k: '#525a6e', a: '#8a92a6', b: '#ccd4e0', s: '#24688e', c: '#3f9cc8', h: '#6cc4e4', d: '#e4f8ff', e: '#4a9a50', m: '#94d47a', f: '#f28ab0', w: '#ffe4f0' });

const LAVA = pool(44, 22, 4, (g, r) => {
  g.ell(21.5, 10.5, 18.4, 7.8, 'k').ell(21.5, 11, 17.4, 7, 'b').ell(21.5, 11.2, 15, 5.6, 'c').ell(22, 11.4, 10, 3.6, 'e').ell(20, 11, 4.6, 1.6, 'd');
  // drifting crust plates
  for (let i = 0; i < 11; i++) { const a = r() * PI * 2, d = 0.5 + r() * 0.45, x = 21.5 + cos(a) * 15 * d, y = 11 + sin(a) * 5.6 * d; g.poly([[x - 1.6 - r(), y], [x, y - 0.9], [x + 1.8 + r(), y - 0.2], [x + 0.6, y + 1]], 'p'); }
  for (const [x, y] of [[13, 9], [29, 8], [25, 14]]) g.disc(x, y, 0.8, 'd').dot(x, y - 0.5, 'w');
}).outline('o').sprite({ o: '#100608', k: '#2a1212', a: '#43302e', b: '#a42410', c: '#f0561c', d: '#ffe070', e: '#ff9a34', p: '#6a1c14', w: '#ffffff' });
// the rim stones of the lava pool are lit from below
LAVA.pal.b = '#c03a18';

const FLOWERS = (() => {
  const g = new G(16, 12), r = rng(17);
  for (let i = 0; i < 9; i++) { const x = 1.4 + r() * 12, y = 11; g.stroke([[x, y, 0.2], [x + (r() - 0.5) * 3, y - 3 - r() * 3, 0.05]], i % 2 ? 'e' : 'k'); }
  for (const [x, y, p, c] of [[3, 5, 'a', 'c'], [8, 2.6, 'b', 'd'], [12.4, 5.4, 'a', 'c'], [6, 8, 'b', 'd'], [10.6, 8.6, 'a', 'c']] as [number, number, string, string][]) {
    g.stroke([[x, y, 0.1], [x, 11, 0.1]], 'e');
    for (let k = 0; k < 5; k++) { const a = -PI / 2 + (k * PI * 2) / 5; g.disc(x + cos(a) * 1.1, y + sin(a) * 1, 0.5, p); }
    g.rect(x - 0.25, y - 0.25, 1, 1, c);
  }
  return g.sprite({ a: '#ffffff', b: '#f2a6c0', c: '#ffd24a', d: '#ffe0ec', e: '#5aaa50', k: '#33803c' });
})();

const CLOUD = (() => {
  const g = new G(72, 30);
  for (const [x, y, rx, ry, c] of [[36, 16, 35, 12, 'c'], [22, 14, 17, 9, 'b'], [46, 13, 20, 10, 'b'], [34, 10, 14, 8, 'a'], [56, 17, 13, 7, 'b']] as [number, number, number, number, string][]) g.glow(x, y, rx, ry, c);
  return g.sprite({ a: 'rgba(255,255,255,0.8)', b: 'rgba(250,253,255,0.6)', c: 'rgba(236,244,255,0.4)' });
})();

// ---------- 荒村 / 竹海 ----------
const DEADTREE = (() => {
  const g = new G(26, 32);
  const br = (pts: number[][]) => g.stroke(pts, 'b');
  br([[12.5, 31, 2.6], [12, 22, 1.8], [13.4, 15, 1.4], [12, 7, 0.8], [13.6, 1, 0.1]]);
  br([[12, 21, 1.3], [6, 14, 0.8], [3, 13, 0.4], [0.6, 9, 0.05]]); br([[6, 14, 0.6], [6.4, 7.6, 0.05]]);
  br([[13, 16, 1.1], [19, 10, 0.7], [24.6, 8.6, 0.05]]); br([[19, 10, 0.5], [19.4, 4, 0.05]]); br([[12.4, 9, 0.6], [8.6, 3, 0.05]]);
  br([[11, 30, 1], [7, 31.4, 0.3]]); br([[14, 30, 1], [18.6, 31.4, 0.3]]);
  g.shade('b', 'c', 'a').ell(12.2, 23, 0.8, 1.4, 'a');
  return g.outline('o').sprite({ o: '#181216', a: '#30262a', b: '#544440', c: '#8a7668' });
})();
const GRAVE = (() => {
  const g = new G(16, 18);
  g.poly([[2.6, 16], [2.6, 5], [5, 1.6], [10, 1.6], [12.6, 5], [12.6, 16]], 'b').shade('b', 'c', 'k').rect(1, 14.6, 13.4, 2.4, 'b').shade('b', 'c', 'k');
  for (const y of [5, 8, 11]) g.rect(6.4, y, 2.4, 0.5, 'k').rect(7.2, y - 0.6, 0.5, 2, 'k');
  g.stroke([[11, 3, 0.05], [10, 6, 0.05], [11.4, 8.6, 0.05]], 'k').ell(3.6, 16.4, 3, 1, 'd').ell(12, 16.6, 2.6, 0.9, 'd').rect(7, 13.4, 1, 1.2, 'e');
  return g.outline('o').sprite({ o: '#22222c', k: '#565664', b: '#8c8c9a', c: '#c8c8d4', d: '#4a6a3a', e: '#e8c050' });
})();
const HUT = (() => {
  const g = new G(38, 28);
  g.rect(5, 12, 28, 14, 'b').shade('b', 'c', 'k');
  for (let x = 8; x < 33; x += 3.4) g.rect(x, 12, 0.5, 14, 'k');
  g.rect(9, 16, 6, 10, 'f').rect(9.6, 16.6, 2.4, 9.4, 'd').rect(21, 16, 7, 5, 'f').rect(21.6, 16.6, 5.8, 3.8, 'w').rect(24.2, 16, 0.5, 5, 'f').rect(21, 18.2, 7, 0.5, 'f');
  g.poly([[0, 13], [7, 2], [30, 1], [38, 12.6], [34, 14], [3, 14.4]], 'e').shade('e', 'l', 'd', 1.6);
  const r = rng(8);
  for (let i = 0; i < 46; i++) { const u = r(), x = 5 + u * 27, y = 2.6 + r() * 9; g.stroke([[x, y, 0.05], [x + (u - 0.5) * 3, y + 2.4, 0.05]], r() < 0.5 ? 'd' : 'l'); }
  g.rect(3, 25.4, 32, 1.4, 'k');
  return g.outline('o').sprite({ o: '#1c1618', k: '#3a2a22', b: '#7a5a40', c: '#a8845e', d: '#544a44', e: '#86786a', l: '#b8aa92', f: '#1c1418', w: '#ffc46a' });
})();
const REDLANTERN = (() => {
  const g = new G(13, 24);
  g.stroke([[1.4, 23, 0.6], [1.8, 2, 0.5], [8, 1, 0.4]], 'e').shade('e', 'l', 'a').rect(7.8, 1.4, 0.5, 3, 'a');
  g.ell(8, 8.4, 3.8, 3.8, 'b').shade('b', 'c', 'k').rect(6, 4.4, 4.4, 0.8, 'g').rect(6, 11.8, 4.4, 0.8, 'g').ell(8, 8.6, 1.4, 1.9, 'd');
  g.rect(5.8, 5.6, 0.4, 5.6, 'k').rect(10, 5.6, 0.4, 5.6, 'k').rect(7.9, 12.8, 0.5, 3.4, 'c').rect(7.4, 13.8, 1.5, 0.5, 'g');
  return g.outline('o').sprite({ o: '#241012', a: '#30201c', e: '#5a4034', l: '#8a6a50', k: '#80141a', b: '#d02824', c: '#ff7a5a', d: '#ffe08a', g: '#f0c050' });
})();
const tuftOf = (seed: number, n: number, w: number, h: number, pal: Record<string, string>) => {
  const g = new G(w, h), r = rng(seed);
  for (let i = 0; i < n; i++) { const u = i / (n - 1) - 0.5, x = w / 2 + u * w * 0.35, L = h * (0.55 + r() * 0.4); g.stroke([[x, h - 1, 0.35], [x + u * w * 0.5, h - 1 - L * 0.7, 0.3], [x + u * w * 0.95, h - 1 - L + Math.abs(u) * 3, 0.05]], 'abc'[i % 3]); }
  return g.outline('o').sprite(pal);
};
const WEEDS = tuftOf(6, 11, 13, 9, { o: '#26301e', a: '#4a5a3a', b: '#6a7a50', c: '#9a9a6a' });
const FERN = (() => {
  const g = new G(20, 13);
  for (const [a, L] of [[-1.25, 10], [1.25, 10], [-0.75, 11.6], [0.75, 11.6], [-0.2, 11.4], [0.3, 10.6]]) {
    let x = 9.5, y = 11.6;
    for (let k = 0; k < L; k++) {
      const d = a * (0.45 + (k / L) * 0.95), nx = x + sin(d), ny = y - cos(d), w = 2.1 * (1 - k / L) + 0.3;
      g.stroke([[x, y, 0.05], [x + cos(d) * w, y + sin(d) * w + 0.5, 0.05]], k % 2 ? 'a' : 'b').stroke([[x, y, 0.05], [x - cos(d) * w, y - sin(d) * w + 0.5, 0.05]], k % 2 ? 'b' : 'c').stroke([[x, y, 0.1], [nx, ny, 0.05]], 'c');
      x = nx; y = ny;
    }
  }
  return g.outline('o').sprite({ o: '#12301c', a: '#8ad070', b: '#54a24c', c: '#2f7238' });
})();
const STUPA = (() => {
  const g = new G(18, 26);
  g.rect(1, 23, 15.4, 2.4, 'b').rect(3, 20, 11.4, 3, 'b').shade('b', 'c', 'a').rect(4.4, 13, 8.6, 7, 'c').shade('c', 'l', 'b').rect(6.6, 14.6, 4, 5.4, 'd').disc(8.6, 17.6, 0.9, 'y');
  for (const [y, w] of [[12.6, 7.4], [8.4, 5.6]] as [number, number][]) g.poly([[8.7 - w, y - 1], [8.7 - w * 0.55, y - 3.4], [8.7 + w * 0.55, y - 3.4], [8.7 + w, y - 1], [8.7 + w * 0.8, y + 0.8], [8.7 - w * 0.8, y + 0.8]], 'b').shade('b', 'c', 'a');
  g.rect(6.4, 5.4, 4.6, 2, 'c').stroke([[8.7, 5, 0.9], [8.7, 0.4, 0.2]], 'g').rect(7.4, 2.6, 2.8, 0.5, 'y').rect(7.6, 4, 2.4, 0.5, 'y');
  g.ell(4, 23.6, 2.4, 0.9, 'e').ell(13, 20.4, 1.8, 0.8, 'e').ell(5.4, 9.4, 1.4, 0.6, 'e');
  return g.outline('o').sprite({ o: '#22281f', a: '#565f56', b: '#87928a', c: '#aeb8ae', l: '#dce4da', d: '#2a2e2c', e: '#5a9a4a', g: '#c89a3a', y: '#ffe090' });
})();
const STELE = (() => {
  const g = new G(15, 21);
  g.poly([[2, 18], [2, 3.4], [4.4, 1], [10, 1], [12.4, 3.4], [12.4, 18]], 'b').shade('b', 'c', 'a').rect(0.8, 17, 12.8, 3, 'b').shade('b', 'c', 'a');
  for (let y = 5; y < 15.6; y += 2.2) for (const x of [4.6, 7, 9.4]) g.rect(x, y, 1.2, 0.5, 'd').rect(x + 0.4, y - 0.6, 0.5, 1.6, 'd');
  g.ell(3, 17.6, 2.4, 1, 'e').stroke([[12, 16, 0.5], [12.6, 10, 0.4], [11.4, 6, 0.1]], 'e').ell(11, 19.6, 3, 0.8, 'f');
  return g.outline('o').sprite({ o: '#22281f', a: '#565f56', b: '#7f8a80', c: '#b8c2b6', d: '#444c46', e: '#62a852', f: '#4a8a40' });
})();

// ---------- 赤焰火山 ----------
const SPIRE = (() => {
  const g = new G(18, 27);
  g.poly([[2, 25.4], [4, 15], [6.4, 11], [8, 0.4], [10.6, 8], [12, 13], [15, 17], [16.4, 25.4]], 'b').shade('b', 'c', 'a', 1.6);
  g.poly([[8, 0.4], [6.6, 11], [8.6, 14], [9.6, 7]], 'c').poly([[4.2, 15.4], [3.6, 24], [6, 25], [6, 17]], 'c');
  g.stroke([[9.6, 11, 0.2], [8.6, 15.4, 0.4], [10.8, 18.4, 0.4], [9.8, 24.6, 0.3]], 'd').stroke([[10.8, 18.4, 0.3], [13.4, 22, 0.1]], 'd').stroke([[8.7, 15, 0.05], [10.6, 18.4, 0.05]], 'e');
  return g.outline('o').glow(8.6, 19, 9, 8, 'z').sprite({ o: '#08060c', a: '#181222', b: '#30263c', c: '#5c4a70', d: '#ff6a2a', e: '#ffe080', z: 'rgba(255,100,40,0.18)' });
})();
const BASALT = (() => {
  const g = new G(24, 19);
  for (const [x, h, w] of [[2.4, 8, 4], [18, 9, 4], [6.6, 13, 4.4], [14, 12, 4.4], [10.4, 17, 4.6], [4.6, 5, 4.4], [15.8, 5.4, 4.6], [10, 8, 4.6]]) {
    const y = 18 - h;
    g.rect(x - 0.5, y - 0.5, w + 1, h + 0.5, 'a').rect(x, y, w, h, 'b').shade('b', 'c', 'a').poly([[x - 0.4, y], [x + w * 0.3, y - 1.4], [x + w * 0.8, y - 1.4], [x + w, y], [x + w * 0.6, y + 1], [x + w * 0.2, y + 1]], 'd');
  }
  g.stroke([[10, 10, 0.2], [9.4, 14, 0.3], [10, 17.6, 0.2]], 'f').stroke([[15, 12.4, 0.2], [15.4, 17.4, 0.3]], 'f').stroke([[4.4, 13, 0.1], [4.6, 17.4, 0.2]], 'f');
  return g.outline('o').sprite({ o: '#0c0708', a: '#221614', b: '#443230', c: '#6c5248', d: '#94786a', f: '#ff7430' });
})();
const BONES = (() => {
  const g = new G(20, 11);
  for (let i = 0; i < 4; i++) g.stroke([[9 + i * 2.6, 8.6, 0.3], [8.4 + i * 2.8, 4, 0.45], [10.4 + i * 2.6, 1.6 + i * 0.4, 0.1]], 'b');
  g.stroke([[7, 8.8, 0.7], [18.6, 9, 0.4]], 'b').ell(4.2, 6, 3.4, 2.9, 'b').rect(2.4, 8, 3.8, 1.6, 'b').shade('b', 'w', 'a');
  g.ell(3, 6.2, 0.9, 1, 'k').ell(5.6, 6.2, 0.8, 1, 'k').rect(4, 7.6, 0.6, 0.8, 'k').rect(3.4, 9, 0.4, 1, 'k').rect(4.6, 9, 0.4, 1, 'k');
  return g.outline('o').sprite({ o: '#2a2022', a: '#9a8c7a', b: '#dcd2be', w: '#fffaf0', k: '#241a1c' });
})();
const CRYSTAL = (() => {
  const g = new G(22, 25);
  for (const [x, y, tx, ty, w] of [[6, 22, 1.6, 12, 2.2], [16, 22, 20, 10, 2.4], [8, 23, 6.6, 6, 2.8], [14, 23, 14.6, 8, 2.4], [11, 23.4, 10.6, 0.6, 3.4]]) {
    const mx = tx + (x - tx) * 0.26, my = ty + (y - ty) * 0.26;
    g.poly([[x - w * 0.8, y], [mx - w, my], [tx, ty], [mx + w, my], [x + w * 0.8, y]], 'b').shade('b', 'c', 'a').poly([[x - w * 0.5, y], [mx - w * 0.7, my + 0.4], [tx, ty + 1], [mx - w * 0.1, my + 1], [x, y]], 'c').stroke([[tx, ty + 1.4, 0.05], [mx, my + 1, 0.05], [x + 0.2, y - 2, 0.05]], 'd');
  }
  g.ell(10.8, 23.4, 8.4, 1.2, 'k');
  return g.outline('o').glow(10.6, 14, 12, 12, 'z').sprite({ o: '#1c0808', k: '#2a1414', a: '#7a1810', b: '#e8502a', c: '#ffa868', d: '#fff4d0', z: 'rgba(255,120,60,0.22)' });
})();

/** 千年古树: the seasonal giant */
export const BIGTREE = (() => {
  const g = new G(92, 100, 2), cx = 45;
  g.glow(cx, 95, 30, 5, 's');
  const t = (pts: number[][]) => g.stroke(pts, 'e');
  t([[cx - 2, 95, 8], [cx, 82, 6], [cx - 1, 66, 5.4], [cx + 2, 48, 4]]);
  t([[cx - 1, 70, 3.6], [cx - 14, 56, 2.6], [cx - 24, 48, 1.6]]); t([[cx + 1, 66, 3.4], [cx + 15, 54, 2.4], [cx + 26, 46, 1.4]]);
  for (const [x, y] of [[-17, 97.4], [-9, 98.6], [8, 98.4], [17, 96.6]]) t([[cx + x * 0.3, 91, 3], [cx + x, y, 0.8]]);
  g.shade('e', 'l', 'f', 1.6);
  for (const [x, y, k] of [[-3, 90, 0], [1.6, 86, 1], [-2.4, 74, 0], [3, 78, 1], [0, 62, 0]]) g.stroke([[cx + x, y, 0.1], [cx + x + (k ? 1 : -1), y - 8, 0.1]], 'f');
  g.ell(cx + 1.6, 73, 1.6, 2.4, 'k');
  // red prayer ribbons
  for (const [x, y] of [[-20, 57], [-12, 61], [17, 59], [25, 54], [9, 63]]) g.stroke([[cx + x, y, 0.3], [cx + x + 0.8, y + 6, 0.4]], 'r').rect(cx + x + 0.2, y + 5, 1.4, 2, 'g');
  foliage(g, [[15, 42, 14], [75, 41, 14.4], [30, 50, 12], [60, 50, 12.6], [22, 25, 14], [68, 24, 14.6], [45, 39, 16], [35, 14, 12.6], [56, 13, 12.4], [45, 24, 14]], 77, { rim: 'a', mid: 'b', lit: 'c', spark: 'd' });
  return g.outline('o').sprite({ o: '#2a1c22', s: 'rgba(8,14,30,0.42)', e: '#7a5236', f: '#46301f', l: '#b08860', k: '#20140e', r: '#d8342c', g: '#ffd060', a: '#b0507a', b: '#ee92b4', c: '#ffdcea', d: '#ffffff' });
})();

// ---------- projectiles & pickups ----------
const SWORD = (() => {
  const g = new G(7, 17);
  g.poly([[3, -0.6], [4.9, 2.6], [4.7, 11.4], [1.3, 11.4], [1.1, 2.6]], 'a').poly([[3, 0.4], [3, 11], [1.8, 11], [1.7, 3]], 'w').poly([[3.2, 0.4], [4.3, 3], [4.2, 11], [3.2, 11]], 'b');
  g.stroke([[0, 11.4, 0.5], [3, 12, 0.7], [6, 11.4, 0.5]], 'c').rect(2.5, 12.6, 1.4, 3, 'd').disc(3, 16, 0.6, 'c').dot(3, 12, 'r');
  g.glow(3, 6, 4, 9, 'z');
  return g.sprite({ a: '#38b8d8', b: '#b8ecfa', w: '#ffffff', c: '#ffcf60', d: '#8a4a26', r: '#ff5040', z: 'rgba(90,220,255,0.28)' });
})();
const QI = (() => {
  const g = new G(10, 17);
  const arc = (r0: number, w: number, c: string) => g.stroke([[1, 0.6, 0.1], [4.4 + r0, 3.6, w * 0.7], [6 + r0, 8, w], [4.4 + r0, 12.4, w * 0.7], [1, 15.4, 0.1]], c);
  arc(-1.6, 1.5, 'c'); arc(-0.4, 1.3, 'a'); arc(0.4, 0.8, 'b'); arc(0.7, 0.3, 'w');
  return g.sprite({ c: 'rgba(60,190,230,0.45)', a: '#4fd6e0', b: '#b8fbff', w: '#ffffff' });
})();
const FIREBALL = frames(3, (f) => {
  const g = new G(12, 12), r = rng(f * 7 + 3);
  g.glow(5.5, 5.5, 6.5, 6.5, 'z').disc(5.5, 5.5, 3.6, 'a');
  for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2 + f * 0.5, L = 4 + r() * 1.6; g.stroke([[5.5 + cos(a) * 2.6, 5.5 + sin(a) * 2.6, 1.1], [5.5 + cos(a + 0.4) * L, 5.5 + sin(a + 0.4) * L, 0.2]], 'a'); }
  g.disc(5.5, 5.5, 2.8, 'b').disc(5.2, 5.2, 1.8, 'c').disc(4.8, 4.8, 0.8, 'w');
  return g.sprite({ a: '#d8401a', b: '#ff8a34', c: '#ffd868', w: '#fffbe0', z: 'rgba(255,120,40,0.35)' });
});
const gem = (a: string, b: string, c: string, z: string, big = 0) => {
  const g = new G(8 + big, 9 + big), cx = 3.5 + big / 2, cy = 4 + big / 2, w = 3 + big / 2, h = 4 + big / 2;
  g.glow(cx, cy, w + 1.6, h + 1, 'z').poly([[cx, cy - h], [cx + w, cy - 0.6], [cx, cy + h], [cx - w, cy - 0.6]], 'a').poly([[cx, cy - h + 0.8], [cx + w - 0.8, cy - 0.6], [cx, cy - 0.2], [cx - w + 0.8, cy - 0.6]], 'c').poly([[cx - w + 0.8, cy - 0.2], [cx - 0.2, cy + 0.2], [cx - 0.2, cy + h - 1.2]], 'b').dot(cx - 0.8, cy - h * 0.45, 'w').dot(cx - 0.3, cy - h * 0.45, 'w').dot(cx - 0.8, cy - h * 0.45 - 0.5, 'w');
  return g.outline('o').sprite({ o: a, a, b, c, w: '#ffffff', z });
};
const GEMS = [
  gem('#146a9a', '#48c8f8', '#b8f2ff', 'rgba(80,210,255,0.3)'),
  gem('#9a6a10', '#ffc83a', '#fff2b0', 'rgba(255,210,80,0.34)', 1),
  gem('#5a1a9a', '#b468ff', '#ecd0ff', 'rgba(190,120,255,0.36)', 1),
  gem('#9a1430', '#ff4a68', '#ffc8d2', 'rgba(255,90,120,0.4)', 2),
];
const CHEST = (() => {
  const g = new G(17, 14);
  g.rect(1, 6, 15, 7, 'b').shade('b', 'c', 'k').poly([[1, 6], [1.6, 2.4], [4, 0.6], [12.6, 0.6], [15, 2.4], [16, 6]], 'b').shade('b', 'c', 'k');
  for (const x of [2.6, 12.6]) g.rect(x, 0.8, 1.6, 12, 'd').rect(x, 0.8, 0.5, 12, 'e');
  g.rect(1, 5.6, 15, 1, 'd').rect(1, 12.4, 15, 0.6, 'd').rect(7, 4.6, 3, 3.4, 'd').rect(7.4, 5, 1, 2.6, 'e').rect(8.2, 6, 0.6, 1.2, 'k');
  return g.outline('o').glow(8, 7, 9.4, 7.6, 'z').sprite({ o: '#1e0e06', k: '#5a2a12', b: '#a4581e', c: '#e09a4c', d: '#f0b838', e: '#fff2b0', z: 'rgba(255,210,90,0.3)' });
})();
const ball = (o: string, a: string, b: string, c: string, z: string) => { const g = new G(9, 9); return g.disc(4, 4, 3.3, 'b').shade('b', 'c', 'a').disc(2.9, 2.7, 0.7, 'w').outline('o').glow(4, 4, 5.2, 5.2, 'z').sprite({ o, a, b, c, w: '#ffffff', z }); };
const PILL = ball('#4a0e08', '#901c10', '#e04a2a', '#ffb088', 'rgba(255,110,70,0.35)');
const ORB = ball('#1c3a7a', '#3a6cc0', '#80c4ff', '#e0f6ff', 'rgba(130,200,255,0.4)');
const FLAG = (() => {
  // planted in the ground: the foot of the pole is the flag's position, the image's centre
  const g = new G(16, 24);
  g.stroke([[3, 12, 0.5], [3, 0.4, 0.4]], 'a').shade('a', 'l', 'a').disc(3, -0.2, 0.7, 'd');
  g.poly([[3.6, 1], [9, 2], [14, 1], [12.4, 4.6], [14, 8], [9, 7.4], [3.6, 8.4]], 'b').shade('b', 'c', 'k').stroke([[3.8, 1.2, 0.1], [9, 2.2, 0.1], [13.6, 1.2, 0.1]], 'd').stroke([[3.8, 8.2, 0.1], [9, 7.2, 0.1], [13.6, 7.8, 0.1]], 'd');
  g.disc(8, 4.7, 1.5, 'd').disc(8, 4.7, 0.7, 'b').ell(3, 12.4, 2.4, 0.8, 'l');
  return g.outline('o').sprite({ o: '#14281e', a: '#5a3a1a', l: '#a87a48', k: '#16705a', b: '#2aa888', c: '#a8f8dc', d: '#ffe14a' });
})();
const TORB = frames(4, (f) => {
  const g = new G(15, 15), r = rng(f * 13 + 5);
  g.glow(7, 7, 8, 8, 'z').disc(7, 7, 3.8, 'a').disc(7, 7, 3, 'b').disc(6.6, 6.6, 1.9, 'c').disc(6.4, 6.4, 1, 'w');
  for (let i = 0; i < 4; i++) { let a = (i / 4) * PI * 2 + f * 0.7, d = 3; let x = 7 + cos(a) * d, y = 7 + sin(a) * d; for (let k = 0; k < 3; k++) { d += 1.4; a += (r() - 0.5) * 0.9; const nx = 7 + cos(a) * d, ny = 7 + sin(a) * d; g.stroke([[x, y, 0.1], [nx, ny, 0.1]], k ? 'c' : 'w'); x = nx; y = ny; } }
  return g.sprite({ a: '#6a40e0', b: '#a47cff', c: '#e0d0ff', w: '#ffffff', z: 'rgba(150,100,255,0.35)' });
});

export const PROPS: Record<string, Sprite[]> = {
  torb: TORB, flag: [FLAG], pine: [PINE], peach: [PEACH], rock: [ROCK], lantern: [LANTERN], pavilion: [PAVILION], bamboo: [BAMBOO], bigbamboo: [BIGBAMBOO],
  pond: [POND], cloud: [CLOUD], flowers: [FLOWERS], deadtree: [DEADTREE], grave: [GRAVE], hut: [HUT], redlantern: [REDLANTERN], weeds: [WEEDS], fern: [FERN], stupa: [STUPA], stele: [STELE],
  spire: [SPIRE], basalt: [BASALT], bones: [BONES], crystal: [CRYSTAL], lava: [LAVA],
  sword: [SWORD], qi: [QI], fireball: FIREBALL, gem0: [GEMS[0]], gem1: [GEMS[1]], gem2: [GEMS[2]], gem3: [GEMS[3]], chest: [CHEST], pill: [PILL], orb: [ORB],
};

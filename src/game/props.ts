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

/** 迎客松: flat clouds of needles on a leaning trunk */
const PINE = (() => {
  const g = new G(56, 60);
  g.area([[24, 59], [26, 44], [22, 32], [28, 18], [32, 18], [28, 32], [32, 44], [33, 59]], 'e');
  g.stroke([[31, 58, 0.5], [30, 45, 0.5], [26, 32, 0.5], [30, 20, 0.5]], 'f').stroke([[25, 34, 0.5], [12, 30, 0.5]], 'e').stroke([[29, 40, 0.5], [46, 36, 0.5]], 'e').stroke([[26, 57, 0.1], [28, 46, 0.1]], 'l');
  for (const [x, y, w] of [[12, 28, 12], [45, 33, 11], [20, 17, 13], [40, 20, 12], [30, 8, 13]]) {
    g.oval(x - w - 1, y - 5, x + w + 1, y + 6, 'o').oval(x - w, y - 4, x + w, y + 5, 'a').oval(x - w + 1, y - 4, x + w - 2, y + 2, 'b');
    for (let k = -w + 3; k < w - 3; k += 5) g.oval(x + k - 1, y - 5, x + k + 3, y - 2, 'c');
    for (let k = -w + 4; k < w - 2; k += 4) g.dot(x + k, y + 4, 'o');
  }
  return g.outline('o').sprite({ o: '#1a1b2e', a: '#2f6a5c', b: '#4a8f74', c: '#7dbb93', e: '#6e4a3a', f: '#4a2f2c', l: '#9a6e52' });
})();

const PEACH = (() => {
  const g = new G(50, 52), r = rng(4);
  g.area([[20, 51], [23, 38], [18, 28], [22, 27], [26, 34], [32, 24], [35, 26], [29, 38], [31, 51]], 'e').stroke([[23, 50, 0.1], [25, 40, 0.1]], 'l').stroke([[29, 50, 0.4], [27, 40, 0.4]], 'f');
  const ball = (x: number, y: number, s: number, c: string) => g.oval(x - s, y - s + 2, x + s, y + s - 2, c);
  for (const [x, y, s] of [[14, 24, 10], [36, 23, 11], [25, 14, 12], [25, 26, 9]]) ball(x, y, s, 'a');
  const tops = [[12, 21, 8], [35, 20, 9], [24, 11, 10], [25, 23, 6]];
  for (const [x, y, s] of tops) ball(x, y, s, 'b');
  for (let i = 0; i < 48; i++) { const [x, y, s] = tops[i % 4], a = r() * PI * 2, d = Math.sqrt(r()) * 0.86; g.rect(Math.round(x + cos(a) * s * d), Math.round(y + sin(a) * (s - 2) * d), 2, 1, i % 9 ? 'c' : 'd'); }
  return g.outline('o').sprite({ o: '#1a1b2e', a: '#d9738f', b: '#f2a5b8', c: '#fcd7de', d: '#ffffff', e: '#5a3a3a', f: '#41282c', l: '#7e5650' });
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
  const g = new G(33, 20);
  const stone = (x: number, y: number, w: number, h: number) => {
    const at = (p: number[][]) => p.map(([u, v]) => [x + u * w, y + v * h]);
    g.area(at([[0, 1], [0.08, 0.45], [0.35, 0], [0.62, 0.12], [0.92, 0.5], [0.96, 1]]), 'b').area(at([[0.1, 0.5], [0.35, 0.07], [0.58, 0.2], [0.4, 0.55]]), 'c').area(at([[0.62, 0.3], [0.86, 0.55], [0.96, 1], [0.6, 1]]), 'a');
  };
  stone(11, 1, 21, 17);
  g.outline('o');
  stone(1, 10, 13, 8);
  g.area([[14, 17], [17, 16], [20, 18], [14, 18]], 'f').dot(16, 16, 'm').dot(4, 17, 'f').dot(5, 17, 'm').dot(6, 17, 'f');
  return g.outline('o').sprite({ o: '#1a1b2e', a: '#626a80', b: '#8c93a4', c: '#b3bac8', d: '#dce4ee', f: '#5b9070', m: '#8dc096' });
})();

const LANTERN = (() => {
  const g = new G(14, 23);
  g.rect(3, 20, 8, 2, 'b').rect(4.4, 18, 5.2, 2, 'b').rect(5.4, 11, 3.2, 7, 'b').rect(3.4, 9.4, 7.2, 1.6, 'b').shade('b', 'c', 'a');
  g.rect(4, 5, 6, 4.4, 'k').rect(4.6, 5.4, 4.8, 3.6, 'd').rect(6.6, 5, 0.5, 4.4, 'k').disc(6.5, 7.4, 1, 'w');
  g.poly([[0.4, 5], [13, 5], [10, 2.4], [8, 1.4], [5.4, 1.4], [3.4, 2.4]], 'b').shade('b', 'c', 'a').disc(6.6, 0.6, 0.8, 'c');
  return g.outline('o').sprite({ o: '#232836', a: '#5a6274', b: '#98a2b4', c: '#dfe6f0', d: '#ffc860', w: '#fff8d8', k: '#3a3240' });
})();

/** 凉亭: two sweeping teal roofs over red columns on a stone terrace */
const PAVILION = (() => {
  const g = new G(70, 66);
  g.rect(8, 56, 54, 8, 'p').rect(8, 56, 54, 2, 'q').rect(8, 62, 54, 2, 'n').rect(28, 57, 14, 8, 'q').rect(28, 59, 14, 1, 'n').rect(28, 62, 14, 1, 'n');
  g.rect(18, 36, 34, 20, 'k').rect(22, 38, 26, 17, 'w').rect(27, 38, 1, 17, 'v').rect(42, 38, 1, 17, 'v').rect(33, 38, 4, 17, 't');
  for (const x of [14, 24, 43, 53]) g.rect(x, 34, 3, 22, 'r').rect(x, 34, 1, 22, 'i');
  g.rect(14, 50, 12, 2, 'r').rect(44, 50, 12, 2, 'r');
  g.area([[0, 37], [3, 33], [14, 27], [22, 20], [48, 20], [56, 27], [67, 33], [70, 37], [60, 36], [10, 36]], 'a').area([[5, 33], [15, 27], [23, 21], [47, 21], [55, 27], [65, 33]], 'b');
  g.area([[14, 28], [23, 21], [47, 21], [50, 24], [22, 24], [15, 29]], 'c');
  for (let x = 12; x < 60; x += 4) g.line(35 + (x - 35) * 0.55, 21, x, 33, 'd');
  g.area([[22, 19], [18, 17], [28, 11], [33, 4], [37, 4], [42, 11], [52, 17], [48, 19]], 'a').area([[22, 17], [29, 11], [34, 5], [36, 5], [41, 11], [48, 17]], 'b').area([[29, 11], [34, 5], [35, 5], [32, 12], [26, 15]], 'c');
  g.rect(10, 36, 51, 1, 'g').rect(20, 19, 31, 1, 'g').oval(33, 0, 37, 4, 'g').dot(34, 1, 'h');
  for (const x of [2, 68]) g.rect(x - 1, 38, 3, 4, 'r').dot(x, 40, 'g');
  return g.outline('o').sprite({ o: '#1a1b2e', a: '#2c6470', b: '#3f8a92', c: '#74bcb8', d: '#2c6470', g: '#f0c060', h: '#fff4c0', k: '#4a3038', t: '#7a3a38', w: '#f2d9a0', v: '#c8a870', r: '#b8383e', i: '#e06a5a', n: '#8a8da0', p: '#b8bac6', q: '#dfe1ea' });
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

/** 祥云: a drifting bank of cloud, flat-bottomed, in three tones */
const CLOUD = (() => {
  const g = new G(72, 26);
  const puffs: [number, number, number, number][] = [[14, 17, 13, 6], [28, 12, 12, 9], [43, 10, 13, 10], [58, 16, 13, 7]];
  for (const [x, y, a, b] of puffs) g.ell(x, y, a, b, 'c');
  g.rect(6, 19, 60, 4, 'c');
  for (const [x, y, a, b] of puffs) g.ell(x - 1, y - 1, a - 2, b - 2, 'b');
  g.rect(8, 17, 56, 3, 'b');
  for (const [x, y, a, b] of puffs) g.ell(x - 3, y - 3, a - 6, Math.max(1, b - 5), 'a');
  return g.sprite({ a: 'rgba(255,255,255,0.72)', b: 'rgba(247,251,255,0.58)', c: 'rgba(205,222,240,0.5)' });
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
  return g.outline('o').sprite({ o: '#08060c', a: '#181222', b: '#30263c', c: '#5c4a70', d: '#ff6a2a', e: '#ffe080' });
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
  return g.outline('o').sprite({ o: '#1c0808', k: '#2a1414', a: '#7a1810', b: '#e8502a', c: '#ffa868', d: '#fff4d0' });
})();

/** 千年古树: the seasonal giant */
export const BIGTREE = (() => {
  const g = new G(92, 100, 2), cx = 45;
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
  return g.sprite({ a: '#38b8d8', b: '#b8ecfa', w: '#ffffff', c: '#ffcf60', d: '#8a4a26', r: '#ff5040' });
})();
/** 剑气: a hard-edged crescent */
const QI = (() => {
  const g = new G(12, 25), r = 12;
  for (let y = -r; y <= r; y++)
    for (let x = 0; x <= r; x++) {
      const q = Math.hypot(x, y);
      if (q <= r && Math.hypot(x + r * 0.38, y) > r * 0.98) g.dot(x - 1, y + r, q > r - 1.5 ? 'w' : q > r - 3.2 ? 'b' : 'a');
    }
  return g.sprite({ a: '#4fd6e0', b: '#a8f0f8', w: '#ffffff' });
})();
const FIREBALL = frames(3, (f) => {
  const g = new G(12, 12), r = rng(f * 7 + 3);
  g.disc(5.5, 5.5, 3.6, 'a');
  for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2 + f * 0.5, L = 4 + r() * 1.6; g.stroke([[5.5 + cos(a) * 2.6, 5.5 + sin(a) * 2.6, 1.1], [5.5 + cos(a + 0.4) * L, 5.5 + sin(a + 0.4) * L, 0.2]], 'a'); }
  g.disc(5.5, 5.5, 2.8, 'b').disc(5.2, 5.2, 1.8, 'c').disc(4.8, 4.8, 0.8, 'w');
  return g.sprite({ a: '#d8401a', b: '#ff8a34', c: '#ffd868', w: '#fffbe0' });
});
const gem = (a: string, b: string, c: string, z: string, big = 0) => {
  const g = new G(8 + big, 9 + big), cx = 3.5 + big / 2, cy = 4 + big / 2, w = 3 + big / 2, h = 4 + big / 2;
  g.poly([[cx, cy - h], [cx + w, cy - 0.6], [cx, cy + h], [cx - w, cy - 0.6]], 'a').poly([[cx, cy - h + 0.8], [cx + w - 0.8, cy - 0.6], [cx, cy - 0.2], [cx - w + 0.8, cy - 0.6]], 'c').poly([[cx - w + 0.8, cy - 0.2], [cx - 0.2, cy + 0.2], [cx - 0.2, cy + h - 1.2]], 'b').dot(cx - 0.8, cy - h * 0.45, 'w').dot(cx - 0.3, cy - h * 0.45, 'w').dot(cx - 0.8, cy - h * 0.45 - 0.5, 'w');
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
  return g.outline('o').sprite({ o: '#1e0e06', k: '#5a2a12', b: '#a4581e', c: '#e09a4c', d: '#f0b838', e: '#fff2b0' });
})();
const ball = (o: string, a: string, b: string, c: string, z: string) => { const g = new G(9, 9); return g.disc(4, 4, 3.3, 'b').shade('b', 'c', 'a').disc(2.9, 2.7, 0.7, 'w').outline('o').sprite({ o, a, b, c, w: '#ffffff', z }); };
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
  g.disc(7, 7, 3.8, 'a').disc(7, 7, 3, 'b').disc(6.6, 6.6, 1.9, 'c').disc(6.4, 6.4, 1, 'w');
  for (let i = 0; i < 4; i++) { let a = (i / 4) * PI * 2 + f * 0.7, d = 3; let x = 7 + cos(a) * d, y = 7 + sin(a) * d; for (let k = 0; k < 3; k++) { d += 1.4; a += (r() - 0.5) * 0.9; const nx = 7 + cos(a) * d, ny = 7 + sin(a) * d; g.stroke([[x, y, 0.1], [nx, ny, 0.1]], k ? 'c' : 'w'); x = nx; y = ny; } }
  return g.sprite({ a: '#6a40e0', b: '#a47cff', c: '#e0d0ff', w: '#ffffff' });
});

export const PROPS: Record<string, Sprite[]> = {
  torb: TORB, flag: [FLAG], pine: [PINE], peach: [PEACH], rock: [ROCK], lantern: [LANTERN], pavilion: [PAVILION], bamboo: [BAMBOO], bigbamboo: [BIGBAMBOO],
  pond: [POND], cloud: [CLOUD], flowers: [FLOWERS], deadtree: [DEADTREE], grave: [GRAVE], hut: [HUT], redlantern: [REDLANTERN], weeds: [WEEDS], fern: [FERN], stupa: [STUPA], stele: [STELE],
  spire: [SPIRE], basalt: [BASALT], bones: [BONES], crystal: [CRYSTAL], lava: [LAVA],
  sword: [SWORD], qi: [QI], fireball: FIREBALL, gem0: [GEMS[0]], gem1: [GEMS[1]], gem2: [GEMS[2]], gem3: [GEMS[3]], chest: [CHEST], pill: [PILL], orb: [ORB],
};

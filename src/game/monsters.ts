// The creature table, plus the small shared ones: projectiles, spirit beasts, the rival swordsman, shadow.
// Heroes live in heroes.ts, regular monsters in beasts.ts, bosses in bosses.ts. 4 animation frames each.
// Pure data: no DOM / Phaser, so build scripts can import it too.

import { ARRAY_DISC, BIFANG, CRANE, FALCON, GUARD, KUI, LION, QILIN, SPIRIT, SUANNI, TIGER, TURTLE, ZHENG } from './beasts.ts';
import { BLOOD_LORD, GENERAL, NINE_TAILS, PAINTER, ROC, TAOTIE, ZHULONG } from './bosses.ts';
import { HERO_SPRITES } from './heroes.ts';
import { G, type Sprite } from './pix.ts';

const PI = Math.PI;
const sin = Math.sin;

const frames = (fn: (f: number) => Sprite): Sprite[] => [0, 1, 2, 3].map(fn);
// leg swing for a 4 frame walk cycle
const swing = (f: number, ph = 0) => sin((f / 4) * 2 * PI + ph);

// ---------- projectiles ----------
const flame = (g: G, f: number, cx: number, base: number, H: number, W: number, tips: number, cols: [string, string, string, string]) => {
  const [a, b, c, d] = cols;
  const layer = (shrink: number, col: string) => {
    const w = W - shrink;
    if (w <= 0.5) return;
    g.ell(cx, base - w * 0.7, w, w * 0.9, col);
    for (let i = 0; i < tips; i++) {
      const u = tips === 1 ? 0 : i / (tips - 1) - 0.5;
      const sway = sin((f / 4) * 2 * PI + i * 1.9) * 1.2;
      const h = (H - shrink * 1.4) * (1 - Math.abs(u) * 0.55);
      g.poly([[cx + u * w * 1.4 - w * 0.45, base - w], [cx + u * w * 1.4 + w * 0.45, base - w], [cx + u * w * 1.1 + sway, base - h]], col);
    }
  };
  layer(0, a); layer(W * 0.3, b); layer(W * 0.55, c); layer(W * 0.75, d);
};
const EBOLT = frames((f) => {
  const g = new G(11, 9), p = f % 2 ? 0.4 : 0;
  g.stroke([[1.4, 4, 0.2], [6, 4, 2.4]], 'a').disc(6.4, 4, 2.6 + p, 'b').disc(6.8, 3.6, 1.5, 'c').disc(7, 3.4, 0.6, 'w');
  return g.sprite({ a: '#6a24a0', b: '#a840e8', c: '#e8a0ff', w: '#ffffff' });
});
const FOXFIRE = frames((f) => {
  const g = new G(10, 13);
  flame(g, f, 4.5, 11.6, 11, 3.9, 3, ['a', 'b', 'c', 'w']);
  return g.sprite({ a: '#2a6ad0', b: '#5ab0ff', c: '#b0e8ff', w: '#ffffff' });
});

// 灵鹿: spirit deer with glowing antlers
const DEER = frames((f) => {
  const g = new G(24, 25), s = swing(f), bob = f % 2 ? 0 : -0.4;
  const leg = (x: number, ph: number, c: string) => { const k = swing(f, ph) * 1.4; g.stroke([[x, 15 + bob, 1.1], [x + k * 0.4, 19, 0.6], [x + k, 23, 0.5]], c).rect(x + k - 0.5, 23, 1.5, 1, 'k'); };
  leg(7, PI, 'a'); leg(15.4, 0, 'a');
  g.ell(10.4, 14 + bob, 6.4, 3.4, 'b').stroke([[15, 13 + bob, 2.4], [17.6, 8 + bob, 1.6]], 'b').ell(18.6, 6.8 + bob, 2.5, 1.9, 'b').poly([[19, 5.6 + bob], [23, 7.2 + bob], [22.6, 8.6 + bob], [19, 8.8 + bob]], 'b').poly([[16.6, 5.6 + bob], [14, 4.4 + bob], [16.6, 7 + bob]], 'b');
  leg(6, 0, 'b'); leg(14, PI, 'b');
  g.shade('b', 'c', 'a').ell(10, 16.4 + bob, 4.4, 0.9, 'w').disc(4, 12.6 + bob, 1, 'w').dot(20, 6.4 + bob, 'k').dot(20, 6.9 + bob, 'k').dot(23, 7.4 + bob, 'k');
  for (const [x, y] of [[7, 12], [9.4, 11.6], [11.6, 12.6], [8.4, 13.6], [13, 12]]) g.dot(x, y + bob, 'w');
  g.outline('o');
  g.stroke([[17.6, 5 + bob, 0.3], [15.6, 1.6 + bob, 0.25], [16.4, -0.6 + bob, 0.05]], 'f').stroke([[15.8, 2 + bob, 0.2], [13.4, 1 + bob, 0.05]], 'f').stroke([[18.8, 5 + bob, 0.3], [20.6, 1.8 + bob, 0.25], [19.8, -0.6 + bob, 0.05]], 'f').stroke([[20.4, 2 + bob, 0.2], [22.6, 1.4 + bob + s * 0.1, 0.05]], 'f');
  return g.sprite({ o: '#3a2414', k: '#1a1010', a: '#94632f', b: '#cf9a5e', c: '#f6d6a0', w: '#fffaf0', f: '#aef0ff' });
});
// 灵狐幼崽: white fox kit
const KIT = frames((f) => {
  const g = new G(26, 19), s = [0, 1.5, 0, -1.5][f], b = f % 2, t = [0, 1, 0, -1][f];
  const y = (pts: number[][]) => pts.map(([u, v]) => [u, v - b]);
  g.stroke([[7, 12 - b, 1.6], [3, 8 - b, 2.6], [3 + t, 3 - b, 1.6], [5 + t, 1 - b, 0.3]], 'w').ell(3 + t, 3 - b, 1.8, 2, 'f').disc(4 + t, 1.4 - b, 0.8, 'r');
  g.stroke([[9 - s, 17, 0.7], [9, 13 - b, 1]], 's').stroke([[16 + s, 17, 0.7], [16, 13 - b, 1]], 's');
  g.ell(12, 12 - b, 5.6, 3.2, 'w').ell(11, 14 - b, 4, 1, 's');
  g.stroke([[7 + s, 17, 0.7], [7.6, 13 - b, 1.2]], 'w').stroke([[14 - s, 17, 0.7], [14.6, 13 - b, 1.2]], 'w');
  g.area(y([[15, 9], [14, 2], [18, 5], [21, 2], [22, 7], [25, 10], [21, 12], [16, 12]]), 'w').area(y([[15, 5], [15, 4], [17, 6]]), 'r').area(y([[18, 12], [24, 10], [21, 12]]), 's');
  g.dot(20, 8 - b, 'e').dot(20, 9 - b, 'e').dot(25, 10 - b, 'e').dot(18, 6 - b, 'r');
  return g.outline('o').sprite({ o: '#1a1b2e', e: '#1a1b2e', w: '#fdf6ec', s: '#e4c9bb', r: '#d8404c', f: '#f08048' });
});
// 正道剑修: rival swordsman, straw hat and long blade
const HUNTER = frames((f) => {
  const g = new G(21, 24), s = swing(f), bob = f % 2 ? 0 : -0.6;
  g.poly([[6, 9 + bob], [9, 9 + bob], [6 + s * 0.6, 20], [1.6 + s, 18]], 'd').shade('d', 'b', 'k');
  g.stroke([[8.4, 17, 1.1], [8.4 + s * 1.4, 21.4, 0.9]], 'k').stroke([[11.2, 17, 1.1], [11.2 - s * 1.4, 21.4, 0.9]], 'k');
  g.poly([[6.4, 8.6 + bob], [13.2, 8.6 + bob], [14.6 + s * 0.5, 19.4], [5 + s * 0.5, 19.4]], 'e').shade('e', 'w', 'u');
  g.poly([[8.6, 8.6 + bob], [11, 8.6 + bob], [11.4, 19.4], [8.6, 19.4]], 'f').shade('f', 'b', 'd').rect(6.2, 12.8 + bob, 8, 1.2, 'k');
  g.stroke([[12.4, 10 + bob, 1.5], [15.4, 13 + bob, 1.4]], 'e').shade('e', 'w', 'u').disc(16.4, 13.6 + bob, 0.7, 's');
  g.stroke([[16.4, 15.6 + bob, 0.3], [16.4, 13 + bob, 0.3]], 'h').stroke([[15, 12.6 + bob, 0.3], [17.8, 12.6 + bob, 0.3]], 'g').poly([[15.8, 12.2 + bob], [17.2, 12.2 + bob], [17.2, 2 + bob], [16.4, 0 + bob], [15.8, 2 + bob]], 'l').stroke([[16.1, 11.8 + bob, 0.05], [16.1, 2 + bob, 0.05]], 'w');
  g.ell(9.8, 5.8 + bob, 3.4, 3.2, 's').shade('s', 't', 'n').rect(8.8, 6 + bob, 0.7, 1, 'k').rect(11.6, 6 + bob, 0.7, 1, 'k');
  g.poly([[2.6, 4.8 + bob], [9.6, -0.4 + bob], [17, 4.8 + bob], [13, 5.6 + bob], [6.4, 5.6 + bob]], 'h').shade('h', 'y', 'q');
  return g.outline('o').sprite({ o: '#0a0e1a', k: '#1a2036', e: '#e4ecf8', w: '#ffffff', u: '#8ea2c8', f: '#2a62c0', b: '#74b8f4', d: '#1c3a78', s: '#f2c9a0', t: '#ffe4cc', n: '#c08c68', h: '#b08a4c', y: '#ecd090', q: '#6e5028', l: '#a8e0ff', g: '#ffd060' });
});
/** 精魄: white, tinted with the affix colour */
const SOUL = (() => { const g = new G(9, 11); return [g.disc(4, 7, 2.6, 'b').poly([[1.6, 6.4], [4.6, -0.4], [6.6, 6.4]], 'b').shade('b', 'w', 'a').disc(3.6, 7.2, 1, 'w').sprite({ a: '#a8a8bc', b: '#e0e0ec', w: '#ffffff' })]; })();

/** contact shadow, soft at the rim */
const SHADOW = (() => { const g = new G(26, 10); g.ell(12.5, 4.5, 12.6, 4.2, 's'); return [g.sprite({ s: 'rgba(26,27,60,0.34)' })]; })();

export const CREATURES: Record<string, Sprite[]> = {
  ...HERO_SPRITES,
  shadow: SHADOW,
  zheng: ZHENG,
  falcon: FALCON,
  spirit: SPIRIT,
  lion: LION,
  guard: GUARD,
  tiger: TIGER,
  crane: CRANE,
  bifang: BIFANG,
  turtle: TURTLE,
  kui: KUI,
  suanni: SUANNI,
  qilin: QILIN,
  eye: ARRAY_DISC,
  deer: DEER,
  kit: KIT,
  hunter: HUNTER,
  soul: SOUL,
  boss: BLOOD_LORD,
  fox: NINE_TAILS,
  roc: ROC,
  general: GENERAL,
  taotie: TAOTIE,
  zhulong: ZHULONG,
  painter: PAINTER,
  ebolt: EBOLT,
  foxfire: FOXFIRE,
};

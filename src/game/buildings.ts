// Temples, gates and cranes, drawn with the shape kit in pix.ts. Pure data: no DOM / Phaser.
import { G, INK, type Sprite } from './pix.ts';

const PAL = {
  o: INK, a: '#2c6470', b: '#3f8a92', c: '#74bcb8', d: '#2c6470', g: '#f0c060', h: '#fff4c0', r: '#b8383e', i: '#e06a5a', s: '#7a2430',
  k: '#4a3038', w: '#f2d9a0', v: '#c8a870', t: '#7a3a38', n: '#8a8da0', p: '#b8bac6', q: '#dfe1ea', m: '#5b9070', f: '#8dc096', u: '#e8e0cc', x: '#c4b89c',
};

/** a roof whose eaves sweep up at the tips: `w` half its width, `top` half the ridge */
function roof(g: G, cx: number, y: number, w: number, h: number, top: number): void {
  g.area([[cx - w, y - 3], [cx - w * 0.9, y - h * 0.3], [cx - w * 0.6, y - h * 0.62], [cx - top, y - h], [cx + top, y - h], [cx + w * 0.6, y - h * 0.62], [cx + w * 0.9, y - h * 0.3], [cx + w, y - 3], [cx + w * 0.86, y], [cx - w * 0.86, y]], 'a');
  g.area([[cx - w * 0.86, y - h * 0.26], [cx - w * 0.57, y - h * 0.58], [cx - top + 1, y - h + 1], [cx + top - 1, y - h + 1], [cx + w * 0.57, y - h * 0.58], [cx + w * 0.86, y - h * 0.26], [cx + w * 0.82, y - 2], [cx - w * 0.82, y - 2]], 'b');
  g.area([[cx - w * 0.57, y - h * 0.58], [cx - top + 1, y - h + 1], [cx + top - 1, y - h + 1], [cx, y - h * 0.72], [cx - w * 0.5, y - h * 0.44]], 'c');
  for (let x = -Math.floor(w * 0.8); x <= w * 0.8; x += 4) g.line(cx + (x * top) / (w * 0.8), y - h + 1, cx + x, y - 2, 'd');
  g.rect(cx - w * 0.84, y, w * 1.68 + 1, 1, 'g');
}
const post = (g: G, x: number, y: number, h: number) => g.rect(x, y, 3, h, 'r').rect(x, y, 1, h, 'i');
const terrace = (g: G, x: number, y: number, w: number, h: number) => g.rect(x, y, w, h, 'p').rect(x, y, w, 2, 'q').rect(x, y + h - 2, w, 2, 'n');

// 古寺: a hall under two roofs on a stone terrace
const TEMPLE = (() => {
  const g = new G(104, 78), cx = 51.5;
  terrace(g, 6, 64, 92, 12);
  for (let i = 0; i < 4; i++) g.rect(40 - i * 2, 65 + i * 3, 24 + i * 4, 2, 'q').rect(40 - i * 2, 67 + i * 3, 24 + i * 4, 1, 'n');
  g.rect(16, 42, 72, 22, 'k');
  for (const x of [22, 34, 64, 76]) g.rect(x, 46, 7, 13, 'w').rect(x + 3, 46, 1, 13, 'v').rect(x, 52, 7, 1, 'v');
  g.rect(45, 45, 14, 19, 't').rect(51, 45, 2, 19, 's').dot(50, 55, 'g').dot(53, 55, 'g');
  for (const x of [14, 30, 42, 59, 71, 87]) post(g, x, 41, 23);
  roof(g, cx, 41, 51, 17, 27);
  g.rect(26, 21, 52, 3, 'k').rect(43, 26, 18, 9, 'g').rect(45, 28, 14, 5, 'k').rect(47, 30, 2, 2, 'h').rect(51, 30, 2, 2, 'h').rect(55, 30, 2, 2, 'h');
  roof(g, cx, 21, 35, 16, 15);
  g.rect(35, 3, 34, 2, 'g').rect(34, 1, 3, 4, 'g').rect(67, 1, 3, 4, 'g').disc(cx, 1.5, 1.6, 'g');
  for (const x of [2, 101]) g.rect(x - 1, 42, 3, 4, 'r').dot(x, 44, 'g');
  g.rect(7, 72, 9, 2, 'm').rect(9, 71, 4, 1, 'f').rect(82, 73, 12, 2, 'm').rect(86, 72, 5, 1, 'f');
  return g.outline('o').sprite(PAL);
})();

// 舍利塔: seven tiers narrowing to a gilded spire
const PAGODA = (() => {
  const g = new G(48, 98), cx = 23.5;
  terrace(g, 5, 88, 38, 9);
  let y = 88;
  for (let t = 0; t < 6; t++) {
    const w = 12 - t * 1.5, h = 8 - (t >> 1);
    g.rect(cx - w, y - h, w * 2, h, 'u').rect(cx + w - 3, y - h, 3, h, 'x').rect(cx - 1.5, y - h + 1, 4, h - 1, 't').rect(cx - w, y - 1, w * 2, 1, 'v');
    y -= h;
    roof(g, cx, y, w + 7, 6, w - 2);
    y -= 5;
  }
  g.rect(cx - 0.5, y - 10, 2, 11, 'g').rect(cx - 2.5, y - 3, 6, 1, 'g').rect(cx - 2.5, y - 6, 6, 1, 'g').rect(cx - 1.5, y - 9, 4, 1, 'h');
  return g.outline('o').sprite(PAL);
})();

// 牌坊: a gate of red posts under three little roofs
const PAIFANG = (() => {
  const g = new G(76, 62), cx = 37.5;
  for (const x of [9, 24, 48, 63]) { post(g, x, 22, 34); g.rect(x - 2, 54, 7, 6, 'p').rect(x - 2, 54, 7, 1, 'q').rect(x - 2, 59, 7, 1, 'n'); }
  g.rect(6, 26, 63, 4, 'r').rect(6, 26, 63, 1, 'i').rect(6, 34, 63, 3, 'r');
  roof(g, 14, 24, 14, 9, 6);
  roof(g, 61, 24, 14, 9, 6);
  g.rect(27, 15, 21, 10, 's');
  roof(g, cx, 14, 21, 12, 9);
  g.rect(29, 17, 17, 8, 'g').rect(30, 18, 15, 6, 'k').rect(32, 20, 2, 2, 'h').rect(36, 20, 2, 2, 'h').rect(40, 20, 2, 2, 'h');
  g.disc(cx, 1.4, 1.4, 'g');
  return g.outline('o').sprite(PAL);
})();

// 山神祠: a small shrine hung with lanterns
const SHRINE = (() => {
  const g = new G(64, 60), cx = 31.5;
  terrace(g, 4, 50, 56, 9);
  g.rect(24, 51, 16, 2, 'q').rect(22, 54, 20, 2, 'q').rect(24, 53, 16, 1, 'n').rect(22, 56, 20, 1, 'n');
  g.rect(11, 28, 42, 22, 'k').rect(16, 33, 7, 11, 'w').rect(19, 33, 1, 11, 'v').rect(41, 33, 7, 11, 'w').rect(44, 33, 1, 11, 'v');
  g.rect(26, 31, 12, 19, 't').rect(31, 31, 2, 19, 's').dot(30, 41, 'g').dot(33, 41, 'g');
  for (const x of [9, 23, 38, 52]) post(g, x, 27, 23);
  roof(g, cx, 27, 31, 18, 13);
  g.rect(17, 8, 30, 2, 'g').rect(16, 6, 3, 4, 'g').rect(45, 6, 3, 4, 'g').disc(cx, 6, 2, 'g');
  for (const x of [14, 49]) g.rect(x, 28, 1, 3, 'k').ell(x, 33, 2.4, 2.4, 'r').rect(x - 1, 31, 3, 1, 'g').dot(x - 1, 32, 'i');
  return g.outline('o').sprite(PAL);
})();

// 仙鹤: wings up, wings down
const crane = (up: boolean): Sprite => {
  const g = new G(30, 24), y = 7;
  const wing = (pts: number[][], c: string) => g.area(up ? pts : pts.map(([u, v]) => [u, 18 - v]), c);
  wing([[16, 9], [22, 1], [26, 0], [22, 8]], 's'); wing([[26, 0], [22, 2], [24, 3]], 'o');
  if (up) wing([[10, 9], [3, 2], [1, 0], [13, 4], [17, 9]], 'w');
  g.oval(9, y, 19, y + 4, 'w').stroke([[18, y + 2, 0.4], [24, y + 4, 0.3], [28, y + 3, 0.2]], 'w').dot(27, y + 2, 'r').dot(26, y + 2, 'r').dot(29, y + 3, 'y');
  if (!up) wing([[10, 9], [3, 2], [1, 0], [13, 4], [17, 9]], 'w');
  wing([[1, 0], [4, 3], [8, 5], [4, 1]], 'o');
  g.line(9, y + 3, 3, y + 5, 'l').dot(8, y + 2, 'o').dot(7, y + 3, 'o');
  return g.outline('o').sprite({ o: INK, w: '#ffffff', s: '#dfe7f0', r: '#e0403a', y: '#f0c060', l: '#e8a040' });
};

export const BUILDINGS: Record<string, Sprite> = {
  'lm-temple': TEMPLE, 'lm-pagoda': PAGODA, 'lm-paifang': PAIFANG, 'lm-shrine': SHRINE, 'st-crane0': crane(true), 'st-crane1': crane(false),
};

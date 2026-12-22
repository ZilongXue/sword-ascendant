// Monsters, bosses and the hero, drawn with the shape kit in pix.ts: a few primitives per body part,
// then light from the top-left and an outline. Every creature has 4 animation frames.
// Pure data: no DOM / Phaser, so build scripts can import it too.

import { G, type Sprite } from './pix.ts';

const PI = Math.PI;
const sin = Math.sin, cos = Math.cos;

const frames = (fn: (f: number) => Sprite): Sprite[] => [0, 1, 2, 3].map(fn);
// leg swing for a 4 frame walk cycle
const swing = (f: number, ph = 0) => sin((f / 4) * 2 * PI + ph);

// ===================== regular monsters =====================

// 小妖狼: grey-violet wolf with a pale mane, red eyes, bushy tail
const WOLF = frames((f) => {
  const g = new G(24, 16), bob = f % 2 ? 0 : -0.5;
  // far legs (darker) first
  const leg = (x: number, ph: number, c: string) => {
    const s = swing(f, ph) * 1.6;
    g.stroke([[x, 9 + bob, 1.5], [x + s * 0.5, 12.5, 1], [x + s, 14.5, 0.8]], c);
    g.rect(x + s - 0.5, 15, 2.5, 1, c);
  };
  leg(6.5, PI, 'a'); leg(16, 0, 'a');
  const tw = swing(f) * 1.2;
  g.stroke([[4, 7 + bob, 2], [1.5, 4 + tw, 2.2], [0.5, 1.5 + tw, 1.2]], 'b');
  g.stroke([[1, 2.5 + tw, 1], [0.3, 1.2 + tw, 0.6]], 'd');
  g.ell(10, 8 + bob, 7, 3.6, 'b');
  g.ell(16, 6.5 + bob, 3.6, 4, 'b');
  g.ell(18.5, 4.5 + bob, 3, 2.8, 'b');
  g.poly([[19, 3 + bob], [23.6, 4.6 + bob], [23.6, 6.4 + bob], [19, 7.4 + bob]], 'b');
  g.poly([[16.5, 2 + bob], [17.5, -0.6 + bob], [19, 2 + bob]], 'b');
  g.poly([[18.6, 2 + bob], [20, -0.4 + bob], [21, 2.4 + bob]], 'b');
  leg(5, 0, 'b'); leg(14.5, PI, 'b');
  g.shade('b', 'c', 'a');
  // mane & belly fur
  for (let i = 0; i < 3; i++) g.line(14.5 + i * 1.2, 4.5 + bob + i * 0.4, 13 + i * 1.2, 9.5 + bob, i === 1 ? 'd' : 'c');
  g.line(6, 11.4 + bob, 12, 11.4 + bob, 'c');
  for (let x = 4; x < 13; x += 3) g.set(x, 6 + bob, 'a');
  g.set(19, 1 + bob, 'e').set(20.3, 1.4 + bob, 'e'); // inner ears
  g.rect(19.5, 3.6 + bob, 1.5, 1, 'r'); // eye
  g.set(23.6, 4.8 + bob, 'o'); // nose
  g.line(20, 6.2 + bob, 23, 6.2 + bob, 'a');
  g.set(22, 7 + bob, 'w').set(20.6, 7 + bob, 'w'); // fangs
  return g.outline('o').sprite({ o: '#1c1828', a: '#4a4660', b: '#706c8c', c: '#9c98b8', d: '#dedaee', e: '#d88a9a', r: '#ff3048', y: '#ffe060', w: '#ffffff' });
});

// 毒蜂: fat striped hornet with buzzing wings and a stinger
const BEE = frames((f) => {
  const g = new G(16, 14), bob = [0, -0.5, 0, 0.5][f];
  // wings behind
  const wy = [1.5, 3, 4.5, 3][f], wr = [2.4, 1.6, 1.2, 1.6][f];
  g.ell(6.5, wy + bob, 3.4, wr, 'w');
  g.ell(9.5, wy + 0.5 + bob, 2.6, wr * 0.8, 'w');
  g.shade('w', 'v', 'u');
  g.line(5, wy + bob, 8, wy + bob, 'u');
  // abdomen
  g.ell(5.5, 8.5 + bob, 4.6, 3.6, 'y');
  g.poly([[1.5, 8 + bob], [1.5, 10 + bob], [-0.5, 9.5 + bob]], 'k');
  g.shade('y', 'l', 'm');
  for (const x of [3, 6]) g.rect(x, 5 + bob, 1.5, 8, 'k');
  // thorax + head
  g.disc(10.5, 7.5 + bob, 2.4, 'k');
  g.disc(13, 6.5 + bob, 2.2, 'h');
  g.shade('h', 'n', 'k');
  g.set(13.5, 6 + bob, 'r').set(14, 6 + bob, 'r').set(14, 5 + bob, 'p');
  g.line(13, 4.5 + bob, 12.5, 2 + bob, 'k').line(14, 4.5 + bob, 15, 2.5 + bob, 'k');
  // legs
  for (const x of [9.5, 11]) g.line(x, 9.5 + bob, x - 0.5 + (f % 2), 11.5 + bob, 'k');
  return g.outline('o').sprite({ o: '#1a1008', k: '#2a1a0a', y: '#f0c040', l: '#ffe890', m: '#c08a20', h: '#3a2a14', n: '#6a5030', r: '#ff3048', p: '#ffffff', w: 'rgba(214,238,255,0.8)', v: 'rgba(255,255,255,0.9)', u: 'rgba(130,175,220,0.85)' });
});

// 鬼火: blue will-o'-wisp with flickering flame tongues and hollow eyes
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
const GHOST = frames((f) => {
  const g = new G(13, 17);
  flame(g, f, 6, 15.5, 16, 5.8, 3, ['a', 'b', 'c', 'w']);
  // little trailing wisps
  g.disc(1 + (f % 2), 14 - (f >> 1), 0.8, 'b');
  // face
  const ey = 10.5;
  g.rect(3.5, ey, 1.5, 2, 'k').rect(7.5, ey, 1.5, 2, 'k');
  g.set(4.5, ey, 'w').set(8.5, ey, 'w');
  g.line(5, ey + 3, 7.5, ey + 3, 'k');
  return g.outline('o').sprite({ o: '#0a1a40', a: '#2a6ad0', b: '#3fa0ff', c: '#9ad8ff', w: '#f0fcff', k: '#0a1a40' });
});

// 石傀儡: hulking stone golem, mossy head, glowing cyan rune and eyes, swinging fists
const GOLEM = frames((f) => {
  const g = new G(24, 24), s = swing(f), bob = f % 2 ? 0 : -1;
  // legs
  g.rect(7 + s * 0.8, 17, 4, 6.5 - Math.max(0, s), 'b').rect(13 - s * 0.8, 17, 4, 6.5 - Math.max(0, -s), 'b');
  // body
  g.poly([[5, 8 + bob], [19, 8 + bob], [17, 18 + bob], [7, 18 + bob]], 'b');
  // head
  g.rect(9, 2 + bob, 6, 6, 'b');
  // shoulders + arms (swing)
  g.disc(4.5, 9 + bob, 3.2, 'b').disc(19.5, 9 + bob, 3.2, 'b');
  g.stroke([[3.5, 10 + bob, 2.2], [2.5, 15 + bob - s, 2.6]], 'b');
  g.stroke([[20.5, 10 + bob, 2.2], [21.5, 15 + bob + s, 2.6]], 'b');
  g.shade('b', 'c', 'a');
  g.speckle('b', 'a', 0.025).speckle('b', 'c', 0.03, 3);
  // cracks and rock seams
  g.line(8, 11 + bob, 10, 14 + bob, 'a').line(15, 10 + bob, 16, 13 + bob, 'a').line(10, 17 + bob, 14, 17 + bob, 'a');
  g.line(2, 13 + bob - s, 4, 13 + bob - s, 'a').line(20, 13 + bob + s, 22, 13 + bob + s, 'a');
  g.set(6, 9 + bob, 'd').set(18, 9 + bob, 'd').set(10, 3 + bob, 'd');
  // moss
  g.rect(9, 1 + bob, 6, 1, 'm').set(10, 2 + bob, 'g').set(13, 2 + bob, 'g').rect(3, 6 + bob, 3, 1, 'm').rect(19, 6 + bob, 2, 1, 'm');
  // glowing eyes + rune
  const glow = f % 2 ? 'e' : 'w';
  g.rect(10, 4 + bob, 1.5, 1, glow).rect(13, 4 + bob, 1.5, 1, glow);
  g.line(12, 10 + bob, 12, 14 + bob, 'e').line(10.5, 12 + bob, 13.5, 12 + bob, 'e').set(12, 12 + bob, glow);
  return g.outline('o').sprite({ o: '#1e1e26', a: '#555a68', b: '#7c8292', c: '#a6acba', d: '#d0d4de', m: '#5aa050', g: '#8ad070', e: '#4fd6e0', w: '#e8ffff' });
});

// 魔修弟子: hooded demonic cultist with a dark orb staff (ranged)
const DEMON = frames((f) => {
  const g = new G(17, 23), bob = [0, -0.5, -1, -0.5][f], hem = swing(f) * 0.8;
  // staff behind
  g.line(14, 4 + bob, 14, 22, 'h');
  // robe
  g.poly([[5, 9 + bob], [11, 9 + bob], [13 + hem, 21], [3 + hem, 21]], 'b');
  g.shade('b', 'c', 'a');
  g.line(8, 10 + bob, 8 + hem * 0.6, 20.5, 'a');
  // sash
  g.rect(5, 13 + bob, 7, 1.2, 'g').set(8, 14 + bob, 'g').set(8, 15 + bob, 'g');
  // feet
  g.rect(4.5 + hem, 21, 2, 1, 'k').rect(9.5 + hem, 21, 2, 1, 'k');
  // hood
  g.ell(8, 5 + bob, 4.2, 4.6, 'b');
  g.poly([[8, -0.5 + bob], [10, 2 + bob], [6, 2 + bob]], 'b');
  g.shade('b', 'c', 'a');
  g.ell(8.5, 6 + bob, 2.6, 2.6, 'k');
  g.set(7.5, 6 + bob, 'e').set(9.5, 6 + bob, 'e');
  // arm and hand on the staff
  g.stroke([[10, 10 + bob, 1.2], [13.5, 12 + bob, 1]], 'c');
  g.set(13.5, 12 + bob, 's').set(14, 12 + bob, 's');
  // orb with pulsing glow
  const r = [1.8, 2.2, 2.5, 2.2][f];
  g.disc(14, 3 + bob, r, 'p');
  g.disc(13.6, 2.6 + bob, r * 0.5, 'q');
  g.set(13.2, 2.2 + bob, 'w');
  return g.outline('o').sprite({ o: '#14081a', a: '#3a1a50', b: '#5e2a80', c: '#8a48b0', k: '#0c0410', e: '#ff3050', g: '#f0c060', h: '#5a3a24', s: '#d8b8a0', p: '#c050f0', q: '#f0b0ff', w: '#ffffff' });
});

// 僵尸: hopping Qing-robed corpse with a yellow talisman on the hat
const JIANGSHI = frames((f) => {
  const g = new G(18, 26), hop = [0, -2, -3, -1][f];
  const y0 = 2 + hop + 1;
  // robe
  g.poly([[4, y0 + 8], [12, y0 + 8], [13, y0 + 20], [3, y0 + 20]], 'b');
  g.shade('b', 'c', 'a');
  g.rect(7.5, y0 + 9, 1, 11, 'a');
  g.rect(5, y0 + 12, 6, 4, 'g'); // mandarin square
  g.rect(6, y0 + 13, 4, 2, 'r');
  g.set(7.5, y0 + 13.5, 'y');
  // sleeves + arms stretched forward
  g.stroke([[10, y0 + 9, 1.8], [15.5, y0 + 9, 1.6]], 'b');
  g.shade('b', 'c', 'a');
  g.rect(16, y0 + 8, 2, 2, 's');
  g.set(17.5, y0 + 8, 's').set(17.5, y0 + 10, 'n');
  // feet together
  g.rect(4, y0 + 20, 4, 2, 'k').rect(8.5, y0 + 20, 4, 2, 'k');
  // head
  g.rect(5, y0 + 2, 6, 6, 's');
  g.shade('s', 't', 'n');
  g.set(9, y0 + 4, 'k').set(6.5, y0 + 4, 'k').set(9, y0 + 5, 'e').set(6.5, y0 + 5, 'e');
  g.line(6.5, y0 + 6.5, 9.5, y0 + 6.5, 'n');
  // official hat with crest bead
  g.rect(3.5, y0 + 1, 9, 2, 'h').rect(5, y0 - 1, 6, 2.5, 'h');
  g.set(8, y0 - 2, 'r');
  g.shade('h', 'i', 'k');
  // talisman hanging over the face
  g.rect(8, y0 + 1, 3, 6.5, 'y');
  g.line(9, y0 + 2, 9.5, y0 + 6, 'r').set(10, y0 + 3, 'r');
  return g.outline('o').sprite({ o: '#14141c', a: '#28204e', b: '#3e3480', c: '#5a50a8', g: '#c09030', r: '#d02030', y: '#f3e08a', s: '#a8d0a0', t: '#c8e8c0', n: '#709a70', e: '#ff4040', h: '#22222e', i: '#44445a', k: '#0e0e16' });
});

// 纸人: paper effigy doll, floats and flaps
const PAPER = frames((f) => {
  const g = new G(14, 21), sw = swing(f) * 0.8, bob = [0, -1, -1.5, -0.5][f];
  // body: flat paper robe
  g.poly([[4, 8 + bob], [10, 8 + bob], [11.5 + sw, 18 + bob], [2.5 + sw, 18 + bob]], 'b');
  g.shade('b', 'w', 'c');
  g.line(7, 9 + bob, 7 + sw * 0.5, 17.5 + bob, 'c');
  g.rect(4, 11 + bob, 6, 1, 'r');
  for (let x = 4; x <= 9; x += 2) g.set(x + sw * 0.3, 15 + bob, 'r');
  // arms out, flapping
  const ay = [0, -1, 0, 1][f];
  g.line(4, 9 + bob, 0.5, 11 + bob + ay, 'b').line(10, 9 + bob, 13.5, 11 + bob - ay, 'b');
  // folded legs (cut paper strips)
  g.rect(4.5 + sw, 18 + bob, 1.5, 2, 'c').rect(8 + sw, 18 + bob, 1.5, 2, 'c');
  // head
  g.ell(7, 4.5 + bob, 3.6, 3.6, 'b');
  g.shade('b', 'w', 'c');
  g.ell(7, 2 + bob, 3.6, 1.6, 'k'); // painted hair
  g.set(5.5, 4.5 + bob, 'k').set(8.5, 4.5 + bob, 'k');
  g.set(4.5, 6 + bob, 'r').set(9.5, 6 + bob, 'r');
  g.set(7, 6.5 + bob, 'r');
  return g.outline('o').sprite({ o: '#3a3a3a', b: '#f4f0e6', w: '#ffffff', c: '#cfc6b4', r: '#e04050', k: '#20202a' });
});

// 火鬼: little fire imp with flame hair, horns and a toothy grin
const IMP = frames((f) => {
  const g = new G(15, 18), s = swing(f), bob = f % 2 ? 0 : -0.5;
  // flame hair
  flame(g, f, 7, 7 + bob, 7.5, 3.6, 3, ['f', 'g', 'y', 'y']);
  // legs
  g.stroke([[5.5, 13, 1], [5.5 + s, 16.5, 0.9]], 'a').stroke([[9.5, 13, 1], [9.5 - s, 16.5, 0.9]], 'a');
  // body
  g.ell(7.5, 11 + bob, 4, 3.4, 'b');
  // head
  g.ell(7.5, 7.5 + bob, 4.2, 3.2, 'b');
  g.shade('b', 'c', 'a');
  // horns
  g.poly([[3.5, 6 + bob], [2, 2.5 + bob], [5, 5 + bob]], 'h').poly([[11.5, 6 + bob], [13, 2.5 + bob], [10, 5 + bob]], 'h');
  // eyes & grin
  g.rect(5, 7 + bob, 1.5, 1.5, 'y').rect(9, 7 + bob, 1.5, 1.5, 'y');
  g.set(5.5, 7.5 + bob, 'k').set(9.5, 7.5 + bob, 'k');
  g.line(5, 9.5 + bob, 10, 9.5 + bob, 'k');
  g.set(6, 9.5 + bob, 'w').set(8, 9.5 + bob, 'w').set(10, 9.5 + bob, 'w');
  // belly glow + claws
  g.ell(7.5, 12 + bob, 1.8, 1.4, 'g');
  g.stroke([[3.5, 11 + bob, 0.8], [1.5, 12 + bob - s * 0.5, 0.6]], 'b').stroke([[11.5, 11 + bob, 0.8], [13.5, 12 + bob + s * 0.5, 0.6]], 'b');
  return g.outline('o').sprite({ o: '#2a0808', a: '#7a1808', b: '#c83018', c: '#ff6a3a', f: '#e04a20', g: '#ffb050', y: '#fff0a0', h: '#f0e0c0', k: '#2a0808', w: '#ffffff' });
});

// 熔岩兽: armoured lava beast with glowing fissures and a burning crest
const MAGMA = frames((f) => {
  const g = new G(26, 17), s = swing(f), glow = f % 2;
  const leg = (x: number, ph: number, c: string) => {
    const k = swing(f, ph) * 1.4;
    g.stroke([[x, 10, 1.6], [x + k, 15, 1.3]], c);
  };
  leg(6, PI, 'a'); leg(17, 0, 'a');
  // shell
  g.ell(11, 8, 10, 5.8, 'b');
  // head
  g.ell(21, 9 + s * 0.3, 3.6, 3.2, 'b');
  g.poly([[23, 7], [26, 6], [24, 9]], 'b'); // horn snout
  leg(4, 0, 'b'); leg(15, PI, 'b');
  g.shade('b', 'c', 'a');
  // plates
  for (let i = 0; i < 4; i++) g.ell(5 + i * 4.3, 4 - (i === 1 || i === 2 ? 1 : 0), 2, 1.4, 'c');
  // lava fissures (pulse)
  const L = glow ? 'e' : 'd';
  g.line(3, 8, 7, 6, L).line(7, 6, 11, 9, L).line(11, 9, 15, 6, L).line(15, 6, 19, 8, L);
  g.line(9, 12, 13, 11, 'd').set(5, 11, 'd');
  g.set(11, 9, 'f').set(15, 6, glow ? 'f' : 'e');
  // eye
  g.rect(21.5, 8 + s * 0.3, 1.5, 1, 'f');
  // embers above the back
  g.set(6 + f * 2, 0 - (f % 2), 'e').set(14 - f, 1 + (f % 2), 'd');
  return g.outline('o').sprite({ o: '#140808', a: '#2e1c18', b: '#4a3028', c: '#6a4a3c', d: '#ff6a2a', e: '#ffb040', f: '#fff0a0' });
});

// ===================== bosses =====================

// 血魔老祖: towering crimson-robed demon elder, horns, white mane, orbiting blood orbs
const BLOOD_DEMON = frames((f) => {
  const W = 58, H = 60, g = new G(W, H, 4), cx = W / 2 - 0.5;
  const bob = [0, -0.5, -1, -0.5][f], sw = swing(f);
  // orbs behind the body (back half of the orbit)
  const orbs = (front: boolean) => {
    for (let i = 0; i < 5; i++) {
      const a = ((i + f / 4) / 5) * 2 * PI;
      if (sin(a) > 0 !== front) continue;
      const ox = cx + cos(a) * 26, oy = 34 + sin(a) * 8 + bob;
      g.disc(ox, oy, front ? 2.4 : 1.8, 'r');
      g.set(ox - 0.7, oy - 0.7, 'q');
    }
  };
  orbs(false);
  // flowing white mane behind the shoulders, in strands
  g.poly([[cx - 9, 8 + bob], [cx + 9, 8 + bob], [cx + 15 + sw, 36], [cx - 15 + sw, 36]], 'h');
  for (let x = -14; x <= 14; x += 3) g.line(cx + x * 0.55, 12 + bob, cx + x + sw, 35, 'i');
  // robe body
  g.poly([[cx - 10, 19 + bob], [cx + 10, 19 + bob], [cx + 18 + sw, 57], [cx - 18 + sw, 57]], 'b');
  g.shade('b', 'c', 'a', 2);
  // inner robe and gold trim, cloud motifs on the hem
  g.poly([[cx - 3, 21 + bob], [cx + 3, 21 + bob], [cx + 7 + sw, 57], [cx - 7 + sw, 57]], 'd');
  g.line(cx - 3, 21 + bob, cx - 7 + sw, 57, 'g').line(cx + 3, 21 + bob, cx + 7 + sw, 57, 'g');
  g.line(cx - 18 + sw, 57, cx + 18 + sw, 57, 'g');
  for (const x of [-13, 11]) {
    g.line(cx + x + sw, 53, cx + x + 3 + sw, 53, 'g').set(cx + x + sw, 52, 'g').set(cx + x + 3 + sw, 52, 'g').set(cx + x + 1.5 + sw, 51, 'g');
  }
  // belt with skull buckle
  g.rect(cx - 10, 31 + bob, 21, 2, 'k');
  g.disc(cx, 32 + bob, 2, 'w');
  g.set(cx - 0.7, 32 + bob, 'k').set(cx + 0.7, 32 + bob, 'k');
  g.line(cx - 1, 34 + bob, cx - 2 + sw, 42, 'r').line(cx + 1, 34 + bob, cx + 2 + sw, 41, 'r');
  // wide bell sleeves (dark rim first so they read against the robe)
  const ay = (f % 2) * -1;
  for (const sgn of [-1, 1]) {
    const pts = [[cx + sgn * 9, 20 + bob, 3.5], [cx + sgn * 15, 29 + bob + ay, 4.5], [cx + sgn * 18, 37 + bob + ay, 5.5]];
    g.stroke(pts.map(([x, y, r]) => [x, y, r + 1]), 'k');
    g.stroke(pts, 'b');
  }
  g.shade('b', 'c', 'a', 2);
  for (const sgn of [-1, 1]) g.line(cx + sgn * 13, 41 + bob + ay, cx + sgn * 23, 41 + bob + ay, 'g');
  // clawed hands with blood flames
  for (const sgn of [-1, 1]) {
    const hx = cx + sgn * 18, hy = 44 + bob + ay;
    g.disc(hx, hy, 2.2, 's');
    for (let k = -1; k <= 1; k++) g.line(hx + k * 1.4, hy + 1, hx + k * 1.8, hy + 4, 'n');
    g.disc(hx + sgn * 0.5, hy - 5.5 - (f % 2), 1.6, 'r');
    g.set(hx + sgn * 0.5, hy - 8 - (f % 2), 'r').set(hx + sgn * 0.5, hy - 5.5 - (f % 2), 'q');
  }
  // spiked collar
  for (const sgn of [-1, 1]) {
    g.poly([[cx + sgn * 4, 20 + bob], [cx + sgn * 13, 17 + bob], [cx + sgn * 17, 9 + bob], [cx + sgn * 10, 15 + bob]], 'a');
    g.line(cx + sgn * 11, 17 + bob, cx + sgn * 16.5, 10 + bob, 'g');
  }
  // head
  g.ell(cx, 13 + bob, 6, 7, 's');
  g.shade('s', 't', 'n');
  // horns curving outward
  for (const sgn of [-1, 1]) g.stroke([[cx + sgn * 4, 8 + bob, 1.8], [cx + sgn * 9, 4 + bob, 1.6], [cx + sgn * 11, -0.5 + bob, 0.8], [cx + sgn * 9.5, -2 + bob, 0.3]], 'x');
  g.shade('x', 'y', 'k');
  // brow, glowing eyes, fangs, beard
  g.line(cx - 5, 11 + bob, cx - 1, 12 + bob, 'k').line(cx + 5, 11 + bob, cx + 1, 12 + bob, 'k');
  g.rect(cx - 4, 12.5 + bob, 2.5, 1.5, 'e').rect(cx + 2, 12.5 + bob, 2.5, 1.5, 'e');
  g.set(cx - 3, 13 + bob, 'w').set(cx + 3, 13 + bob, 'w');
  g.poly([[cx - 4, 17 + bob], [cx + 4, 17 + bob], [cx + sw * 0.5, 28 + bob]], 'h');
  g.line(cx - 1, 19 + bob, cx + sw * 0.3, 26 + bob, 'i');
  g.line(cx - 2.5, 16.5 + bob, cx + 2.5, 16.5 + bob, 'k');
  g.set(cx - 2, 17.5 + bob, 'w').set(cx + 2, 17.5 + bob, 'w');
  // blood-red third eye on the forehead
  g.rect(cx - 0.5, 8 + bob, 1.5, 2, 'r');
  orbs(true);
  g.outline('o');
  // blood aura and mist (outside the outline)
  g.glow(cx, 56, 26, 4, 'm');
  g.glow(cx, 32, 26, 30, 'z');
  return g.sprite({
    o: '#12060a', z: 'rgba(255,40,70,0.16)', m: 'rgba(200,20,40,0.35)', a: '#5a0e1a', b: '#8a1e2e', c: '#c03848', d: '#3a0810', g: '#ffd24a', k: '#1a0608',
    h: '#ece4ee', w: '#ffffff', i: '#b0a8c0', s: '#d8a0a0', t: '#f0c8c0', n: '#a06068', x: '#2a1a1a', y: '#6a5050', e: '#ffd24a', r: '#ff2030', q: '#ffb0b8',
  });
});

// 九尾妖狐: golden nine-tailed fox with a fan of white-tipped tails and floating foxfire
const FOX = frames((f) => {
  const W = 62, H = 46, g = new G(W, H, 3);
  const bob = [0, -0.5, -1, -0.5][f];
  // nine tails fanned behind, each with a dark rim so they read separately
  const bx = 28, by = 29 + bob;
  for (let i = 0; i < 9; i++) {
    const a = PI * (0.42 + (i / 8) * 0.62) + sin((f / 4) * 2 * PI + i * 0.8) * 0.07;
    const L = 25 - Math.abs(i - 4) * 0.8;
    const ca = cos(a), sa = sin(a);
    const pts = [[bx, by, 2.2], [bx + ca * L * 0.5 - sa * 2, by - sa * L * 0.5 - ca * 2, 3.6], [bx + ca * L * 0.85, by - sa * L * 0.85, 2.6], [bx + ca * (L + 3), by - sa * (L + 3), 0.6]];
    g.stroke(pts.slice(1).map(([x, y, r]) => [x, y, r + 1]), 'o');
    g.stroke(pts, 'b');
    g.stroke([[bx + ca * L * 0.93, by - sa * L * 0.93, 2.2], pts[3]], 't');
  }
  g.shade('b', 'c', 'a');
  // hind legs
  const s = swing(f) * 1.2;
  g.stroke([[29, 33 + bob, 4.2], [28 + s, 39, 2.4], [27 + s, 43, 1.8]], 'b');
  // body
  g.ell(36, 30 + bob, 9.5, 6.5, 'b');
  // front legs
  g.stroke([[42, 33 + bob, 2.6], [42 - s, 39, 2], [42.5 - s, 43, 1.8]], 'b');
  g.stroke([[46, 32 + bob, 2.6], [46 + s, 39, 2], [46.5 + s, 43, 1.8]], 'b');
  // chest
  g.ell(44, 26 + bob, 6, 7, 'b');
  // head
  g.ell(49, 17 + bob, 6.5, 5.5, 'b');
  g.poly([[53, 16 + bob], [61, 19 + bob], [53, 22 + bob]], 'b'); // muzzle
  g.poly([[44, 14 + bob], [44.5, 5 + bob], [49, 12 + bob]], 'b'); // ears
  g.poly([[49, 12 + bob], [52, 4 + bob], [54, 13 + bob]], 'b');
  g.shade('b', 'c', 'a');
  // white chest ruff, cheeks and muzzle
  g.ell(45, 27 + bob, 3.6, 5, 'w');
  g.poly([[52, 19 + bob], [60, 20 + bob], [53, 23 + bob]], 'w');
  g.ell(47, 20.5 + bob, 3, 1.6, 'w');
  g.poly([[45, 12 + bob], [45.5, 7.5 + bob], [47.5, 11.5 + bob]], 'p');
  g.poly([[50.5, 11 + bob], [52, 6.5 + bob], [53, 12 + bob]], 'p');
  // feet
  for (const x of [27 + s, 42.5 - s, 46.5 + s]) g.rect(x - 1.5, 44, 4, 1, 'w');
  // face: slanted eye, red markings, nose
  g.line(50, 15.5 + bob, 53, 16 + bob, 'k');
  g.rect(51, 16 + bob, 1.5, 1, 'e');
  g.line(49, 14 + bob, 51, 12.5 + bob, 'r').line(47.5, 18 + bob, 46, 19.5 + bob, 'r');
  g.set(61, 19 + bob, 'k');
  g.line(55, 21.5 + bob, 59, 21 + bob, 'n');
  // forehead jewel
  g.set(48, 12.5 + bob, 'j');
  // floating foxfire
  for (let i = 0; i < 3; i++) {
    const a = ((i + f / 4) / 3) * 2 * PI;
    const fx = 30 + cos(a) * 16, fy = 3 + sin(a) * 2.5;
    g.disc(fx, fy, 1.8, 'v').set(fx, fy, 'u').set(fx, fy - 2.4, 'v');
  }
  return g.outline('o').sprite({ o: '#4a1e08', a: '#c06a1a', b: '#f0a040', c: '#ffd080', t: '#fff8ec', w: '#fff6e8', p: '#ffb0b0', k: '#2a0a08', e: '#ff2050', r: '#e02040', n: '#c08060', j: '#8ad8ff', v: '#5ab0ff', u: '#ffffff' });
});

// 雷翼鹏王: giant thunder roc, wings spread, crackling lightning, golden crest and talons
const ROC = frames((f) => {
  const W = 66, H = 46, g = new G(W, H, 7), cx = W / 2 - 0.5;
  // wing pose per frame: up, mid, down, mid
  const lift = [-9, 0, 7, 0][f];
  const bob = [1, 0, -1, 0][f];
  // left wing as a fan of feathers (mirrored later)
  const shoulder = [cx - 5, 18 + bob];
  for (let i = 0; i < 7; i++) {
    const u = i / 6;
    const tipX = cx - 12 - u * 21, tipY = 14 + bob + lift * (0.5 + u) + u * u * 8 - (1 - u) * 6;
    const pts = [[shoulder[0], shoulder[1] + i * 0.8, 3], [(shoulder[0] + tipX) / 2, (shoulder[1] + tipY) / 2 - 1, 3.2], [tipX, tipY + 6 + u * 3, 1.2]];
    g.stroke(pts.map(([x, y, r]) => [x, y, r + 1]), 'a');
    g.stroke(pts, i % 2 ? 'b' : 'c');
  }
  // coverts
  g.stroke([[shoulder[0], shoulder[1], 4], [cx - 16, 15 + bob + lift * 0.5, 3.6], [cx - 22, 14 + bob + lift * 0.8, 1.6]], 'd');
  // tail feathers
  for (let i = -2; i <= 0; i++) g.stroke([[cx, 30 + bob, 2.4], [cx + i * 3, 40 + bob, 2], [cx + i * 4, 44, 1]], i % 2 ? 'b' : 'c');
  // body
  g.ell(cx + 0.5, 23 + bob, 6.5, 9, 'b');
  // talons
  g.stroke([[cx - 3, 30 + bob, 1.6], [cx - 4, 35 + bob, 1]], 'g');
  g.line(cx - 5.5, 36 + bob, cx - 4, 35 + bob, 'k').line(cx - 3, 36.5 + bob, cx - 4, 35 + bob, 'k');
  // head
  g.ell(cx + 0.5, 10 + bob, 4.6, 4.6, 'd');
  g.mirror();
  g.shade('b', 'c', 'a');
  g.shade('c', 'l', 'b');
  g.shade('d', 'w', 'c');
  // belly feathers pattern
  for (let y = 18; y < 30; y += 3) for (let x = -3; x <= 3; x += 3) g.set(cx + 0.5 + x + ((y / 3) % 2), y + bob, 'w');
  // golden crest plumes
  g.stroke([[cx + 0.5, 6 + bob, 1.4], [cx - 2, 1 + bob, 0.9], [cx - 4, -1 + bob, 0.4]], 'g');
  g.stroke([[cx + 0.5, 6 + bob, 1.4], [cx + 3, 1 + bob, 0.9], [cx + 5, -1 + bob, 0.4]], 'g');
  g.stroke([[cx + 0.5, 6 + bob, 1.2], [cx + 0.5, 0 + bob, 0.5]], 'y');
  // beak and fierce eyes
  g.poly([[cx - 1.5, 11 + bob], [cx + 2.5, 11 + bob], [cx + 0.5, 16 + bob]], 'g');
  g.line(cx - 1, 11 + bob, cx + 2, 11 + bob, 'y');
  g.line(cx - 4, 8 + bob, cx - 1.5, 9.5 + bob, 'k').line(cx + 5, 8 + bob, cx + 2.5, 9.5 + bob, 'k');
  g.set(cx - 2.5, 10 + bob, 'e').set(cx + 3.5, 10 + bob, 'e');
  // lightning crackling along the wings (changes each frame)
  const zig = (x0: number, y0: number, dir: number) => {
    let x = x0, y = y0;
    for (let k = 0; k < 6; k++) {
      const nx = x + dir * 3, ny = y + ((k + f) % 2 ? 2 : -2);
      g.line(x, y, nx, ny, 'z');
      x = nx; y = ny;
    }
  };
  zig(cx - 8, 20 + bob + lift * 0.3, -1);
  zig(cx + 9, 20 + bob + lift * 0.3, 1);
  if (f % 2) { g.set(cx - 14, 8 + bob, 'z').set(cx + 15, 9 + bob, 'z'); }
  return g.outline('o').sprite({ o: '#0e1a36', a: '#1e3e78', b: '#3a6ab0', c: '#6aa0e0', l: '#9ac8f8', d: '#d8ecff', w: '#ffffff', g: '#ffc040', y: '#fff0a0', k: '#0e1a36', e: '#ff4030', z: '#ffe860' });
});

// 石魔将: armoured stone general with a red plume, glowing visor and a huge glaive
const GENERAL = frames((f) => {
  const W = 46, H = 58, g = new G(W, H, 4), cx = 20;
  const st = [0, 1, 0, -1][f], bob = f % 2 ? -0.5 : 0;
  // glaive shaft behind the body (right hand)
  g.line(38, 6 + bob, 38, 56, 'h');
  g.line(39, 6 + bob, 39, 56, 'i');
  // glaive blade
  g.poly([[38, -0.5 + bob], [44, 5 + bob], [44.5, 15 + bob], [39.5, 12 + bob], [37, 6 + bob]], 'm');
  g.shade('m', 'w', 'n');
  g.line(39, 2 + bob, 43.5, 13 + bob, 'w');
  g.rect(36.5, 13 + bob, 4, 2, 'g');
  g.set(38.5, 16 + bob, 'r').set(38.5, 17 + bob, 'r');
  // legs (stomping)
  g.rect(cx - 9, 40, 7, 16 - Math.max(0, st) * 2, 'b').rect(cx + 2, 40, 7, 16 - Math.max(0, -st) * 2, 'b');
  // skirt plates
  g.poly([[cx - 12, 33 + bob], [cx + 12, 33 + bob], [cx + 13, 44 + bob], [cx - 13, 44 + bob]], 'b');
  // torso
  g.poly([[cx - 11, 15 + bob], [cx + 11, 15 + bob], [cx + 9, 34 + bob], [cx - 9, 34 + bob]], 'b');
  // pauldrons
  g.ell(cx - 13, 18 + bob, 7, 6, 'k').ell(cx + 13, 18 + bob, 7, 6, 'k');
  g.ell(cx - 13, 18 + bob, 6, 5, 'b').ell(cx + 13, 18 + bob, 6, 5, 'b');
  // arms
  g.stroke([[cx - 15, 21 + bob, 3.4], [cx - 16, 30 + bob, 3.2], [cx - 15, 35 + bob, 3]], 'b');
  g.stroke([[cx + 15, 21 + bob, 3.4], [cx + 17, 27 + bob, 3], [cx + 18, 30 + bob, 2.8]], 'b');
  g.shade('b', 'c', 'a', 2);
  g.speckle('b', 'a', 0.02).speckle('b', 'c', 0.025, 3);
  // armour plate lines and rivets
  for (let y = 36; y <= 42; y += 3) g.line(cx - 12, y + bob, cx + 12, y + bob, 'a');
  g.line(cx, 16 + bob, cx, 33 + bob, 'a');
  g.line(cx - 18, 17 + bob, cx - 9, 17 + bob, 'd').line(cx + 9, 17 + bob, cx + 18, 17 + bob, 'd');
  for (const x of [-15, -11, 11, 15]) g.set(cx + x, 19 + bob, 'g');
  // fists
  g.disc(cx - 15, 36 + bob, 3, 'c');
  g.disc(cx + 18, 30 + bob, 3, 'c');
  g.rect(35.5, 28 + bob, 5, 4, 'c');
  // feet
  g.rect(cx - 10, 55 - Math.max(0, st) * 2, 9, 2, 'a').rect(cx + 1, 55 - Math.max(0, -st) * 2, 9, 2, 'a');
  // lava cracks through the stone (pulse)
  const L = f % 2 ? 'e' : 'l';
  g.line(cx - 6, 20 + bob, cx - 3, 26 + bob, L).line(cx - 3, 26 + bob, cx - 6, 30 + bob, L);
  g.line(cx + 5, 21 + bob, cx + 3, 25 + bob, 'l').line(cx - 14, 26 + bob, cx - 16, 31 + bob, 'l');
  // demon face on the breastplate
  g.disc(cx, 24 + bob, 3, 'a');
  g.set(cx - 1, 23.5 + bob, L).set(cx + 1, 23.5 + bob, L).line(cx - 1.5, 26 + bob, cx + 1.5, 26 + bob, 'k');
  // helmet with visor and horns
  g.ell(cx, 9 + bob, 6.5, 6.5, 'b');
  g.rect(cx - 7, 11 + bob, 14, 4, 'b');
  g.shade('b', 'c', 'a');
  g.rect(cx - 5, 9 + bob, 10, 2.5, 'k');
  g.rect(cx - 4, 9.5 + bob, 2.5, 1, L).rect(cx + 1.5, 9.5 + bob, 2.5, 1, L);
  g.stroke([[cx - 6, 6 + bob, 1.4], [cx - 10, 2 + bob, 0.9], [cx - 10, -1 + bob, 0.3]], 'g');
  g.stroke([[cx + 6, 6 + bob, 1.4], [cx + 10, 2 + bob, 0.9], [cx + 10, -1 + bob, 0.3]], 'g');
  // red plume swaying
  const pw = swing(f);
  g.stroke([[cx, 3 + bob, 1.6], [cx - 3 + pw, -0.5 + bob, 1.8], [cx - 8 + pw * 2, 1 + bob, 1.2], [cx - 11 + pw * 2, 5 + bob, 0.5]], 'r');
  g.shade('r', 'p', 'q');
  return g.outline('o').sprite({
    o: '#1a1a22', a: '#4a4e5a', b: '#6e7484', c: '#98a0b0', d: '#c8ced8', k: '#14141a', g: '#f0c060', h: '#5a3a24', i: '#3a2416',
    m: '#a8b8c8', w: '#f0f8ff', n: '#6a7a8a', e: '#ffd060', l: '#ff7030', r: '#d03028', p: '#ff6a50', q: '#8a1a14',
  });
});

// 饕餮: a squat bronze-and-violet beast that is mostly mouth, ram horns ringed with gold
const TAOTIE = frames((f) => {
  const W = 60, H = 50, g = new G(W, H), cx = W / 2 - 0.5;
  const bob = [0, -0.5, -1, -0.5][f], open = [0, 1.5, 3, 1.5][f];
  // hunched back with a ridge of spines
  for (let i = 0; i < 5; i++) { const x = cx - 13 + i * 4; g.poly([[x - 3, 10 + bob], [x - 1.5 - (2 - i) * 0.8, 0.5 + Math.abs(i - 2) * 2.5 + bob], [x + 3, 10 + bob]], 'v'); }
  g.shade('v', 'c', 'a');
  g.ell(cx, 23 + bob, 22, 17, 'b');
  // forelegs and claws
  g.stroke([[cx - 17, 28 + bob, 6], [cx - 21, 38, 5], [cx - 20, 44, 5]], 'b');
  g.mirror();
  g.shade('b', 'c', 'a', 2);
  for (const sg of [-1, 1]) {
    for (let k = -1; k <= 1; k++) g.poly([[cx + sg * 20 + k * 3.6 - 1.6, 45], [cx + sg * 20 + k * 3.6 + 1.6, 45], [cx + sg * 20 + k * 3.6 - sg * 0.6, 49.5]], 'w');
    // bronze bands and swirls on the shoulders
    g.stroke([[cx + sg * 16, 20 + bob, 0.7], [cx + sg * 21, 23 + bob, 0.7], [cx + sg * 20, 28 + bob, 0.7], [cx + sg * 16.5, 26.5 + bob, 0.6]], 't');
    g.line(cx + sg * 17, 38, cx + sg * 25, 38, 'g').line(cx + sg * 17, 40, cx + sg * 25, 40, 't');
  }
  // the maw
  g.ell(cx, 31 + bob + open * 0.4, 14.5, 9 + open * 0.5, 'k');
  g.ell(cx, 34 + bob + open * 0.5, 10.5, 5, 'm');
  g.ell(cx, 37 + bob + open, 6, 3, 'n');
  g.shade('m', 'n', 'k');
  for (let i = 0; i < 7; i++) {
    const x = cx - 11.4 + i * 3.8, y = 23.5 + bob + Math.abs(i - 3) * 0.9, L = i === 1 || i === 5 ? 7 : 4;
    g.poly([[x - 1.9, y], [x + 1.9, y], [x, y + L]], 'w');
  }
  for (let i = 0; i < 6; i++) { const x = cx - 9 + i * 3.6, y = 41 + bob + open - Math.abs(i - 2.5) * 1.1; g.poly([[x - 1.7, y], [x + 1.7, y], [x, y - 4]], 'w'); }
  g.shade('w', 'w', 'i');
  // brow plate, snout, burning eyes
  g.poly([[cx - 15, 15 + bob], [cx - 3, 19 + bob], [cx, 16 + bob], [cx + 3, 19 + bob], [cx + 15, 15 + bob], [cx + 9, 11 + bob], [cx - 9, 11 + bob]], 'g');
  g.shade('g', 'y', 't');
  g.ell(cx, 21 + bob, 4.5, 2.4, 'c').dot(cx - 2, 21.5 + bob, 'k').dot(cx + 1.6, 21.5 + bob, 'k');
  for (const sg of [-1, 1]) {
    g.ell(cx + sg * 8.5, 18.5 + bob, 3.6, 2, 'k').ell(cx + sg * 8.5, 18.5 + bob, 2.8, 1.4, 'e');
    g.rect(cx + sg * 8.5 - 0.25, 17.4 + bob, 0.5, 2.4, 'k');
    // ram horns
    const horn = [[cx + sg * 11, 11 + bob, 3.6], [cx + sg * 20, 5 + bob, 3.4], [cx + sg * 26, 10 + bob, 2.6], [cx + sg * 25, 16.5 + bob, 1.6], [cx + sg * 21.5, 17 + bob, 0.5]];
    g.stroke(horn.map(([x, y, r]) => [x, y, r + 0.7]), 'k').stroke(horn, 'x');
  }
  g.shade('x', 'y', 'a');
  for (const sg of [-1, 1]) for (const [x, y] of [[15.5, 8], [20, 5.4], [24.4, 8.4]]) g.line(cx + sg * x, y - 3 + bob, cx + sg * (x + 0.8), y + 3 + bob, 'g');
  g.outline('o');
  g.glow(cx, 30, 29, 24, 'z');
  return g.sprite({ o: '#140a1e', a: '#38245a', b: '#6a4a9c', c: '#a486d6', v: '#8a5ab8', t: '#3a9a8a', g: '#d8a040', y: '#ffe29a', x: '#8a6a4a', k: '#1a0a14', m: '#8a1a34', n: '#e0506a', w: '#fff4dc', i: '#b89a78', e: '#ffe14a', z: 'rgba(160,90,255,0.22)' });
});

// 烛龙: a coiling red serpent dragon with flame mane and one candle-bright eye
const ZHULONG = frames((f) => {
  const W = 70, H = 56, g = new G(W, H), ph = (f / 4) * 2 * PI;
  const wave = (u: number) => sin(ph + u * 5) * 1.6;
  // body: an S-shaped coil from tail (0) to neck (1)
  const spine: number[][] = [];
  const key = [[4, 20], [10, 34], [24, 41], [40, 45], [52, 40], [46, 30], [32, 29], [25, 20], [32, 12], [44, 11]];
  for (let i = 0; i < key.length - 1; i++)
    for (let k = 0; k < 5; k++) {
      const t = k / 5, p0 = key[Math.max(0, i - 1)], p1 = key[i], p2 = key[i + 1], p3 = key[Math.min(key.length - 1, i + 2)];
      const cr = (a: number) => 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t * t * t);
      const u = (i + t) / (key.length - 1);
      spine.push([cr(0), cr(1) + 3 + wave(u), 1.2 + Math.min(1, u * 2.2) * 4.6]);
    }
  const n = spine.length;
  const part = (a: number, b: number) => {
    const s = spine.slice(a, b);
    // fins stand up along the back
    for (let i = 1; i < s.length - 1; i += 2) {
      const [x, y, r] = s[i], [x2, y2] = s[i + 1], d = Math.hypot(x2 - x, y2 - y) || 1, nx = (y2 - y) / d, ny = -(x2 - x) / d;
      g.poly([[x - (x2 - x) * 0.9, y - (y2 - y) * 0.9], [x + nx * (r + 4.5), y + ny * (r + 4.5)], [x2, y2]], i % 4 === 1 ? 'f' : 'y');
    }
    g.stroke(s.map(([x, y, r]) => [x, y, r + 0.9]), 'k').stroke(s, 'b');
    g.shade('b', 'c', 'a');
    for (let i = 0; i < s.length - 1; i++) {
      const [x, y, r] = s[i], [x2, y2] = s[i + 1], d = Math.hypot(x2 - x, y2 - y) || 1, nx = -(y2 - y) / d, ny = (x2 - x) / d;
      // belly plates on the inner side, scale arcs on the outer
      g.stroke([[x + nx * r * 0.45, y + ny * r * 0.45, 0.4], [x + nx * r * 0.95, y + ny * r * 0.95, 0.5]], 'g');
      if (r > 3) g.dot(x - nx * r * 0.2, y - ny * r * 0.2, 'd').dot(x - nx * r * 0.65 + 1, y - ny * r * 0.65, 'd').dot(x - nx * r * 0.45 - 1, y - ny * r * 0.45, 'l');
    }
  };
  part(0, 18);
  part(17, 30);
  // clawed foreleg
  g.stroke([[45, 41, 2.2], [50, 47, 1.7], [48, 51, 1.3]], 'b').shade('b', 'c', 'a');
  for (const k of [-1, 0, 1]) g.line(48 + k * 1.6, 51.5, 48.4 + k * 2.6, 54, 'w');
  part(29, n);
  // flame mane
  for (let i = 0; i < 6; i++) {
    const a = 2.3 + i * 0.34 + sin(ph + i) * 0.08, L = 11 + (i % 2) * 3.5;
    g.stroke([[46, 12, 3.2], [46 + cos(a) * L * 0.6, 12 - sin(a) * L * 0.6 + 1, 2], [46 + cos(a) * L, 12 - sin(a) * L + sin(ph + i * 2), 0.3]], i % 2 ? 'f' : 'y');
  }
  g.shade('f', 'y', 'a');
  // head and jaws
  const jaw = [0.5, 1.2, 2, 1.2][f];
  g.poly([[48, 17], [63, 19 + jaw], [62, 21.5 + jaw], [48, 22 + jaw * 0.5]], 'a');
  g.ell(49, 13, 6.5, 5.6, 'b');
  g.poly([[50, 8.5], [60, 10.5], [66, 13], [66.5, 16], [62, 17.4], [48, 18]], 'b');
  g.shade('b', 'c', 'a');
  for (const x of [54, 57.5, 61]) g.poly([[x - 1, 17], [x + 1, 17], [x, 19.6]], 'w');
  g.poly([[63, 16.6], [65.5, 16], [64.5, 20.5]], 'w').poly([[58, 21 + jaw], [60, 21 + jaw], [59, 18.4 + jaw]], 'w');
  g.stroke([[52, 7.8, 1.2], [47, 2.5, 1], [41, 0.5, 0.3]], 'g').stroke([[48, 3.4, 0.8], [47.5, -0.5, 0.3]], 'g');
  g.shade('g', 'y', 'd');
  g.stroke([[65, 14.5, 0.5], [68.5, 18 + wave(0), 0.4], [66, 25 + wave(1), 0.2]], 'y');
  g.line(50, 9.4, 57, 10.6, 'd');
  // the candle eye
  g.ell(54.5, 12.4, 2.4, 1.7, 'k').ell(54.5, 12.4, 1.7, 1.2, 'e').dot(54.6, 12, 'w');
  g.outline('o');
  g.glow(54.5, 12.5, 11, 10, 'q');
  g.glow(36, 30, 34, 27, 'z');
  return g.sprite({ o: '#240608', k: '#3a0a10', a: '#7a1420', b: '#cc3224', c: '#ff7a48', d: '#8a1a1c', l: '#ffa060', f: '#ff7a20', y: '#ffd860', g: '#f0c070', w: '#fff8e8', e: '#fff0a0', q: 'rgba(255,220,110,0.4)', z: 'rgba(255,90,30,0.16)' });
});

// 画中仙: a scholar painted in ink and white paper, giant brush, trailing wash
const PAINTER = frames((f) => {
  const W = 50, H = 58, g = new G(W, H), cx = 24, sw = swing(f), bob = [0, -0.6, -1.2, -0.6][f];
  // an unrolled scroll drifting behind
  g.poly([[3, 10 + bob], [17, 6 + bob], [19, 30 + bob], [5, 34 + bob]], 'p').shade('p', 'w', 'i');
  g.stroke([[2.5, 9.6 + bob, 0.9], [17.5, 5.4 + bob, 0.9]], 'h').stroke([[4.5, 34.6 + bob, 0.9], [19.5, 30.4 + bob, 0.9]], 'h');
  g.poly([[6, 27 + bob], [10, 17 + bob], [12, 22 + bob], [14, 15 + bob], [17.5, 26 + bob]], 'm').disc(8.4, 14.5 + bob, 1.4, 'r');
  // robe dissolving into ink at the hem
  g.poly([[cx - 6, 18 + bob], [cx + 6, 18 + bob], [cx + 14 + sw * 1.5, 52], [cx - 13 + sw * 1.5, 52]], 'b');
  g.shade('b', 'w', 'c', 2);
  for (let i = 0; i < 7; i++) {
    const x = cx - 12 + i * 4 + sw * 1.5;
    g.poly([[x - 2.6, 44 + (i % 3) * 2], [x + 2.6, 45 + (i % 2) * 2], [x + 1.5 + sw, 56 - (i % 3) * 1.6], [x - 1.5 + sw, 55 - (i % 2) * 2]], 'k');
  }
  g.shade('k', 'm', 'k');
  for (const x of [-7, -3, 4, 8]) g.stroke([[cx + x * 0.5, 26 + bob, 0.3], [cx + x + sw, 44, 0.6]], 'c');
  // black outer robe and sash
  g.poly([[cx - 7, 18 + bob], [cx - 2, 18 + bob], [cx - 6 + sw, 46], [cx - 14 + sw, 48]], 'm');
  g.poly([[cx + 2, 18 + bob], [cx + 7, 18 + bob], [cx + 14 + sw, 48], [cx + 7 + sw, 46]], 'm');
  g.shade('m', 'n', 'k', 2);
  g.rect(cx - 6, 29 + bob, 12, 2, 'r').stroke([[cx + 1, 31 + bob, 0.7], [cx + 2 + sw, 40 + bob, 0.7]], 'r');
  // sleeves
  g.stroke([[cx - 6, 21 + bob, 2.6], [cx - 11, 28 + bob, 3.6], [cx - 12, 34 + bob, 4.4]], 'b');
  g.stroke([[cx + 6, 21 + bob, 2.6], [cx + 12, 24 + bob, 3.4], [cx + 15, 29 + bob, 4]], 'b');
  g.shade('b', 'w', 'c');
  g.line(cx - 16, 37.5 + bob, cx - 8, 38 + bob, 'k').line(cx + 11.5, 32.5 + bob, cx + 19, 31.5 + bob, 'k');
  // the brush, taller than its owner
  g.stroke([[cx + 13, 44 + bob, 0.9], [cx + 18, 12 + bob, 0.9]], 'h').shade('h', 'y', 'k');
  g.rect(cx + 16.5, 11 + bob, 4, 1.6, 'g');
  g.poly([[cx + 16, 11 + bob], [cx + 21.5, 11.5 + bob], [cx + 21, 5 + bob], [cx + 19.4 + sw, -0.5 + bob]], 'k').line(cx + 18, 9 + bob, cx + 19.2, 4 + bob, 'n');
  g.disc(cx + 16, 27.5 + bob, 1.5, 's');
  // head, long hair, jade crown
  g.poly([[cx - 6, 9 + bob], [cx + 4, 9 + bob], [cx + 1 + sw, 33 + bob], [cx - 10 + sw, 32 + bob]], 'k');
  g.ell(cx + 0.5, 11.5 + bob, 5, 5.6, 's').shade('s', 'w', 't');
  g.ell(cx - 0.5, 6.8 + bob, 5.8, 3.6, 'k').rect(cx - 6, 7 + bob, 2.5, 9, 'k');
  g.shade('k', 'n', 'k');
  g.ell(cx - 0.5, 2.6 + bob, 2.4, 2.2, 'k').rect(cx - 3, 4 + bob, 5, 1.4, 'g').rect(cx - 5.5, 4.4 + bob, 10, 0.5, 'y');
  g.line(cx - 1, 11.4 + bob, cx + 1, 11.8 + bob, 'k').line(cx + 3, 11.8 + bob, cx + 4.8, 11.4 + bob, 'k');
  g.dot(cx + 2.6, 15.4 + bob, 'r').dot(cx + 3.1, 15.4 + bob, 'r').dot(cx + 1.8, 9 + bob, 'r');
  // floating ink drops
  for (let i = 0; i < 4; i++) { const a = ((i + f / 4) / 4) * 2 * PI; g.disc(cx + cos(a) * 22, 42 + sin(a) * 6 + bob, 1.1 + (i % 2) * 0.5, 'k'); }
  g.outline('o');
  g.glow(cx, 53, 22, 5, 'z');
  return g.sprite({ o: '#0c0c14', k: '#14141e', m: '#2c2c3e', n: '#5e5e7a', b: '#ece8de', w: '#ffffff', c: '#a8a6b0', p: '#f0e8d2', i: '#c4b89a', s: '#f4e4d4', t: '#c8b0a4', h: '#7a4a2a', y: '#e8c070', g: '#5ac0a0', r: '#d0342c', z: 'rgba(20,20,34,0.5)' });
});

// 符师: talisman shaman in an ochre robe and tall hat, paper charms circling
const SHAMAN = frames((f) => {
  const g = new G(20, 25), s = swing(f), bob = f % 2 ? 0 : -0.5;
  const charm = (i: number) => { const a = ((i + f / 4) / 3) * 2 * PI; g.rect(9 + cos(a) * 8.5, 12 + sin(a) * 2.5 + bob, 1.5, 3, 'y').dot(9.5 + cos(a) * 8.5, 13 + sin(a) * 2.5 + bob, 'r'); };
  charm(0);
  g.poly([[6, 10 + bob], [13, 10 + bob], [15 + s * 0.6, 23], [4 + s * 0.6, 23]], 'b').shade('b', 'c', 'a');
  g.poly([[8.4, 10 + bob], [11, 10 + bob], [10.6 + s * 0.4, 23], [8.4 + s * 0.4, 23]], 'r');
  g.rect(6, 15 + bob, 8, 1, 'k').line(4 + s * 0.6, 22.6, 15 + s * 0.6, 22.6, 'y');
  g.stroke([[6.5, 11 + bob, 1.4], [3.6, 15 + bob, 1.6]], 'b').stroke([[12.6, 11 + bob, 1.4], [16, 13.5 + bob + s * 0.5, 1.6]], 'b').shade('b', 'c', 'a');
  // bell in hand
  g.disc(16.6, 15.6 + bob + s * 0.5, 0.5, 's').poly([[15.6, 19 + bob + s * 0.5], [18.8, 19 + bob + s * 0.5], [17.2, 15.6 + bob + s * 0.5]], 'y');
  g.ell(9.6, 7.4 + bob, 3.2, 3, 's').shade('s', 't', 'n');
  g.poly([[7.6, 8.6 + bob], [11.8, 8.6 + bob], [10 + s * 0.3, 13.5 + bob]], 'w');
  g.dot(8.8, 7 + bob, 'k').dot(11, 7 + bob, 'k').dot(8.8, 7.5 + bob, 'k').dot(11, 7.5 + bob, 'k');
  g.ell(9.5, 4.8 + bob, 5, 1.2, 'k').poly([[6.6, 4.6 + bob], [12.6, 4.6 + bob], [11, -0.4 + bob], [8.2, -0.4 + bob]], 'k').shade('k', 'm', 'k');
  g.rect(8.6, 1.4 + bob, 2, 3, 'y').dot(9.4, 2 + bob, 'r').dot(9.4, 3 + bob, 'r');
  charm(1); charm(2);
  return g.outline('o').sprite({ o: '#1a1408', a: '#6a4016', b: '#b0762a', c: '#e8b050', k: '#1c1a22', m: '#4a4658', r: '#c02a28', y: '#ffe890', s: '#f0c8a0', t: '#ffe0c0', n: '#c09070', w: '#f0ece4' });
});

// 血蛊: a crimson beetle with needle legs and a pulsing sac
const GU = frames((f) => {
  const g = new G(16, 14), s = swing(f);
  for (let i = 0; i < 3; i++) {
    const k = (i % 2 ? s : -s) * 1.2, x = 5 + i * 2.6;
    g.stroke([[x, 8, 0.4], [x - 1 + k, 11, 0.4], [x - 1.4 + k, 13, 0.2]], 'k').stroke([[x + 0.6, 6, 0.4], [x + k, 3, 0.4], [x - 0.4 + k, 1, 0.2]], 'k');
  }
  g.ell(5.4, 7, 4.8 + (f % 2) * 0.4, 4 + (f % 2) * 0.4, 'b').shade('b', 'c', 'a');
  g.line(5.4, 3.4, 5.4, 10.6, 'a').disc(3.6, 5.6, 0.7, 'e').disc(7, 8.4, 0.7, 'e');
  g.disc(11, 7, 2.7, 'd').shade('d', 'c', 'a');
  g.stroke([[12.8, 5.6, 0.5], [15, 5, 0.4], [15.4, 6.6, 0.2]], 'k').stroke([[12.8, 8.4, 0.5], [15, 9, 0.4], [15.4, 7.6, 0.2]], 'k');
  g.dot(12, 6, 'y').dot(12.5, 6, 'y').dot(12, 7.6, 'y').dot(12.5, 7.6, 'y');
  return g.outline('o').sprite({ o: '#22060c', k: '#4a1018', a: '#7a1024', b: '#d02440', c: '#ff8090', d: '#a01830', e: '#ffd0a0', y: '#ffe860' });
});

// 铁骑: armoured lancer on a barded warhorse
const RIDER = frames((f) => {
  const g = new G(32, 27), s = swing(f), bob = [0, -0.8, 0, -0.8][f];
  const leg = (x: number, ph: number, c: string) => { const k = swing(f, ph) * 2.6; g.stroke([[x, 17 + bob, 1.7], [x + k * 0.4, 21, 1.1], [x + k, 24.5, 0.9]], c).rect(x + k - 1, 24.6, 2.5, 1.2, 'k'); };
  leg(9, PI, 'h'); leg(20, 0.6, 'h');
  g.stroke([[4.6, 13 + bob, 1.2], [1.6, 15 + s + bob, 1.4], [1, 20 + s, 0.5]], 'k');
  g.ell(13, 14.6 + bob, 8.6, 4, 'm');
  g.stroke([[19, 13 + bob, 3], [23.4, 7.6 + bob, 2.2]], 'm').stroke([[23.4, 7 + bob, 2], [28, 10 + bob, 1.4]], 'm');
  g.poly([[22, 6 + bob], [22.6, 2.6 + bob], [24.4, 5.6 + bob]], 'm');
  leg(7, 0, 'm'); leg(18, PI + 0.6, 'm');
  g.shade('m', 'n', 'h');
  // barding and mane
  g.poly([[6, 12 + bob], [20, 12 + bob], [21, 19 + bob], [5, 19 + bob]], 'b').shade('b', 'c', 'a');
  for (let i = 0; i < 4; i++) g.line(6 + i * 4, 13 + bob, 6 + i * 4, 18.6 + bob, 'a');
  g.line(5, 19 + bob, 21, 19 + bob, 'g').stroke([[24, 4.6 + bob, 0.9], [20.4, 7.4 + bob, 1.1], [18.4, 11 + bob, 0.6]], 'r');
  g.dot(25, 7 + bob, 'e').dot(25.5, 7 + bob, 'e').rect(25.4, 8 + bob, 2.4, 0.6, 'd');
  // rider
  g.poly([[9.6, 5.6 + bob], [15.4, 5.6 + bob], [16, 13 + bob], [8.8, 13 + bob]], 'b').ell(12.4, 6.4 + bob, 4.4, 1.8, 'b');
  g.shade('b', 'c', 'a').line(12.4, 7 + bob, 12.4, 12.6 + bob, 'a').rect(9.4, 11 + bob, 6.4, 0.7, 'g');
  g.ell(12.8, 2.6 + bob, 2.7, 2.9, 'b').shade('b', 'd', 'a').rect(12.6, 2.4 + bob, 3, 1, 'k').dot(13.6, 2.6 + bob, 'e').dot(14.6, 2.6 + bob, 'e');
  g.stroke([[12.4, 0 + bob, 0.6], [9.6, -0.6 + bob, 0.9], [7, 1.4 + bob + s * 0.4, 0.4]], 'r').shade('r', 'p', 'a');
  // lance
  g.stroke([[4, 13 + bob, 0.4], [28, 4.4 + bob, 0.4]], 'l').poly([[27, 3 + bob], [32, 2.6 + bob], [28, 5.8 + bob]], 'd').disc(15.4, 9 + bob, 1.2, 'c');
  g.poly([[24, 5.4 + bob], [26.4, 4.8 + bob], [24.6, 9 + bob + s * 0.4]], 'r');
  return g.outline('o').sprite({ o: '#14161e', a: '#343a4c', b: '#606a82', c: '#98a4bc', d: '#dce6f4', h: '#241c22', m: '#4a3a40', n: '#7a646a', k: '#17131a', g: '#d8a848', e: '#ff4030', r: '#c8302c', p: '#ff7a5a', l: '#8a5a34' });
});

// ---------- projectiles ----------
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

// ===================== hero =====================
const HERO_PAL = {
  o: '#0a0e1a', k: '#1a1c2e', j: '#4a5078', s: '#f6d0aa', t: '#ffe8d0', n: '#c8906e', e: '#eef4fb', w: '#ffffff', u: '#93a9cc', c: '#5a8fc8', d: '#2f5c98', b: '#9ad0f4',
  f: '#4fd6e0', q: '#c8fbff', m: '#c0dcec', h: '#7a4a26', g: '#ffcf66', p: '#f0a09a', v: '#2a3350', z: 'rgba(130,235,255,0.20)',
};
// 剑修: white robe over azure, topknot with a long ribbon, spirit sword on the back
export const HERO_FRAMES = frames((f) => {
  const g = new G(20, 23), s = swing(f), bob = f % 2 ? 0 : -0.6, rb = [0, 1, 0, -1][f];
  // cape-like back panel and ribbons
  g.poly([[6, 10 + bob], [9, 10 + bob], [6 + s * 0.6, 19], [1.4 + rb * 0.7, 18 + bob]], 'c').shade('c', 'b', 'd');
  g.stroke([[7, 2.4 + bob, 0.4], [4, 3.6 + bob + rb * 0.5, 0.5], [0.6, 6 + bob + rb, 0.2]], 'f').stroke([[7, 3 + bob, 0.4], [4.6, 6 + bob + rb * 0.4, 0.4], [2, 9.4 + bob + rb, 0.2]], 'f');
  // sword across the back
  g.stroke([[5, 7.4 + bob, 0.7], [16.6, 18.6 + bob, 0.7]], 'v').stroke([[3, 5.2 + bob, 0.45], [4.6, 6.8 + bob, 0.45]], 'h').stroke([[4, 8 + bob, 0.4], [6, 6 + bob, 0.4]], 'g').dot(2.6, 4.8 + bob, 'g');
  g.stroke([[15.4, 17.4 + bob, 0.5], [16.6, 18.6 + bob, 0.5]], 'g');
  // legs
  g.stroke([[8.4, 17, 1.1], [8.4 + s * 1.4, 20.6, 0.9]], 'd').stroke([[11.2, 17, 1.1], [11.2 - s * 1.4, 20.6, 0.9]], 'd');
  g.rect(7.4 + s * 1.4, 20.6, 2.8, 1.2, 'k').rect(10.2 - s * 1.4, 20.6, 2.8, 1.2, 'k');
  // robe
  g.poly([[6.6, 9.4 + bob], [13, 9.4 + bob], [15 + s * 0.6, 19], [4.6 + s * 0.6, 19]], 'e').shade('e', 'w', 'u');
  g.poly([[9.4, 9.6 + bob], [12.2, 9.6 + bob], [12.6 + s * 0.6, 19], [10 + s * 0.6, 19]], 'c').shade('c', 'b', 'd');
  g.stroke([[4.8 + s * 0.6, 18.8, 0.2], [15 + s * 0.6, 18.8, 0.2]], 'f');
  g.stroke([[8, 9.4 + bob, 0.3], [10.4, 12.6 + bob, 0.3]], 'f').rect(6.6, 13 + bob, 7.4, 1.3, 'd').rect(11, 13 + bob, 1.4, 1.4, 'g').stroke([[11.6, 14.4 + bob, 0.3], [12.2 + rb * 0.4, 17.4 + bob, 0.3]], 'f');
  // sleeve swinging
  g.stroke([[12.2, 10.4 + bob, 1.5], [14 - s * 1.2, 14.2 + bob, 2]], 'e').shade('e', 'w', 'u');
  g.stroke([[12.8 - s * 1.2, 15.8 + bob, 0.25], [15.4 - s * 1.2, 15.4 + bob, 0.25]], 'f').disc(14.6 - s * 1.2, 16.4 + bob, 0.6, 's');
  // head: hair behind, face, fringe, topknot
  g.poly([[5.6, 4 + bob], [9, 3 + bob], [8, 12 + bob], [5 + rb * 0.3, 12.6 + bob]], 'k');
  g.ell(10.4, 6.2 + bob, 3.9, 3.8, 's').shade('s', 't', 'n');
  g.ell(9.8, 3.4 + bob, 4.4, 2.2, 'k').poly([[5.6, 3 + bob], [8, 3 + bob], [7.6, 8 + bob], [6, 9 + bob]], 'k').poly([[12.4, 3 + bob], [14.4, 3.6 + bob], [14.2, 6.2 + bob]], 'k').poly([[9, 4 + bob], [12, 4 + bob], [10.4, 6 + bob]], 'k');
  g.disc(8.8, 0.8 + bob, 1.5, 'k').shade('k', 'j', 'k');
  g.rect(7.4, 1.8 + bob, 3, 0.8, 'g');
  g.rect(9.6, 6.4 + bob, 0.7, 1.4, 'k').rect(12.6, 6.4 + bob, 0.7, 1.4, 'k').dot(9.6, 6.4 + bob, 'c').dot(12.6, 6.4 + bob, 'c');
  g.dot(8.6, 8 + bob, 'p').dot(9.1, 8 + bob, 'p').dot(13.4, 8 + bob, 'p').dot(11.4, 8.8 + bob, 'n');
  return g.outline('o').sprite(HERO_PAL);
});

// 打坐: cross-legged, hands joined, sword across the knees
const HERO_SIT = (() => {
  const g = new G(20, 19);
  g.stroke([[7, 1.4, 0.4], [4, 3.4, 0.5], [2.4, 7.4, 0.2]], 'f');
  g.ell(9.6, 15, 8.6, 2.7, 'd');
  g.ell(5.4, 14.6, 4.4, 2.2, 'e').ell(13.8, 14.6, 4.4, 2.2, 'e');
  g.poly([[6, 8], [13.2, 8], [14.6, 15], [4.6, 15]], 'e').shade('e', 'w', 'u');
  g.poly([[8.4, 8.4], [10.8, 8.4], [9.6, 14]], 'c').shade('c', 'b', 'd');
  g.stroke([[6.4, 9.4, 1.4], [5, 12.6, 1.7], [8.6, 13.6, 1]], 'e').stroke([[12.8, 9.4, 1.4], [14.2, 12.6, 1.7], [10.6, 13.6, 1]], 'e').shade('e', 'w', 'u');
  g.disc(9.6, 13.4, 1.1, 's').rect(6.4, 11.4, 6.6, 0.6, 'd');
  g.stroke([[1.6, 15.8, 0.5], [17.6, 15.8, 0.5]], 'v').stroke([[1, 15.8, 0.4], [3, 15.8, 0.4]], 'h').stroke([[3.4, 14.9, 0.3], [3.4, 16.7, 0.3]], 'g');
  g.poly([[5.4, 3], [13.8, 3], [13.4, 10], [5.8, 10]], 'k');
  g.ell(9.6, 5.4, 3.7, 3.6, 's').shade('s', 't', 'n');
  g.ell(9.6, 2.6, 4.2, 1.9, 'k').disc(9.4, 0.2, 1.4, 'k').shade('k', 'j', 'k').rect(8, 1.1, 3, 0.8, 'g');
  g.rect(7.4, 6, 1.4, 0.5, 'k').rect(10.6, 6, 1.4, 0.5, 'k').dot(6.8, 7, 'p').dot(12.2, 7, 'p');
  g.outline('o').glow(9.6, 10, 10.5, 9.5, 'z');
  return [g.sprite(HERO_PAL)];
})();

// 阵眼: a hovering rune crystal
const EYE = frames((f) => {
  const g = new G(15, 17), y = [0, -0.5, -1, -0.5][f], cx = 7, cy = 8 + y;
  g.poly([[cx, cy - 7], [cx + 4.4, cy], [cx, cy + 7], [cx - 4.4, cy]], 'b').shade('b', 'd', 'a');
  g.line(cx, cy - 6, cx, cy + 6, 'c').line(cx - 4, cy, cx + 4, cy, 'c');
  g.ell(cx, cy, 2.4, 1.5, 'w').disc(cx, cy, 1, 'e');
  for (let i = 0; i < 3; i++) { const a = ((i + f / 4) / 3) * 2 * PI; g.disc(cx + cos(a) * 6.6, cy + sin(a) * 2.4, 0.5, 'e'); }
  return g.outline('o').glow(cx, cy, 8, 8.5, 'z').sprite({ o: '#2a0a2a', a: '#6a1a7a', b: '#b03ab8', c: '#f0a0f0', d: '#ffc0ff', w: '#fff0ff', e: '#ffe14a', z: 'rgba(224,96,224,0.3)' });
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
  return g.glow(18, 2, 7, 5, 'z').sprite({ o: '#3a2414', k: '#1a1010', a: '#94632f', b: '#cf9a5e', c: '#f6d6a0', w: '#fffaf0', f: '#aef0ff', z: 'rgba(120,220,255,0.4)' });
});
// 灵狐幼崽: white fox kit
const KIT = frames((f) => {
  const g = new G(20, 15), s = swing(f), bob = f % 2 ? 0 : -0.4;
  g.stroke([[4.6, 9 + bob, 1.3], [2, 6 + bob + s * 0.6, 2], [2.4, 2 + bob + s, 0.5]], 'b').shade('b', 'w', 'a').disc(2.4, 2.6 + bob + s, 0.7, 'f');
  for (const [x, ph] of [[6, 0], [12, PI]]) g.stroke([[x, 10 + bob, 1], [x + swing(f, ph), 13, 0.6]], 'b').stroke([[x + 1.8, 10 + bob, 1], [x + 1.8 - swing(f, ph), 13, 0.6]], 'b');
  g.ell(8.6, 8.8 + bob, 4.6, 2.8, 'b').ell(14.2, 6.6 + bob, 3, 2.6, 'b').poly([[15.6, 5.6 + bob], [19, 7.8 + bob], [15, 9 + bob]], 'b').poly([[11.4, 5 + bob], [11.8, 1 + bob], [14, 4.4 + bob]], 'b').poly([[14.2, 4.4 + bob], [16.2, 1.2 + bob], [16.8, 5 + bob]], 'b');
  g.shade('b', 'w', 'a').poly([[12.2, 4 + bob], [12.2, 2.4 + bob], [13.2, 4 + bob]], 'f').dot(15.4, 6 + bob, 'k').dot(15.4, 6.5 + bob, 'k').dot(19, 7.6 + bob, 'k').dot(14.4, 7.8 + bob, 'f');
  return g.outline('o').sprite({ o: '#4a4058', a: '#aaa2c4', b: '#ece8f6', w: '#ffffff', f: '#ffa8c4', k: '#1a1010' });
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
const SOUL = (() => { const g = new G(9, 11); return [g.disc(4, 7, 2.6, 'b').poly([[1.6, 6.4], [4.6, -0.4], [6.6, 6.4]], 'b').shade('b', 'w', 'a').disc(3.6, 7.2, 1, 'w').glow(4, 6, 5.4, 6, 'z').sprite({ a: '#a8a8bc', b: '#e0e0ec', w: '#ffffff', z: 'rgba(255,255,255,0.4)' })]; })();

/** contact shadow, soft at the rim */
const SHADOW = (() => { const g = new G(26, 10); g.glow(12.5, 4.5, 13, 5, 's').glow(12.5, 4.5, 9, 3.4, 't'); return [g.sprite({ s: 'rgba(8,14,30,0.26)', t: 'rgba(8,14,30,0.42)' })]; })();

export const CREATURES: Record<string, Sprite[]> = {
  hero: HERO_FRAMES,
  heroSit: HERO_SIT,
  shadow: SHADOW,
  wolf: WOLF,
  bee: BEE,
  ghost: GHOST,
  golem: GOLEM,
  demon: DEMON,
  jiangshi: JIANGSHI,
  paper: PAPER,
  imp: IMP,
  magma: MAGMA,
  shaman: SHAMAN,
  gu: GU,
  rider: RIDER,
  eye: EYE,
  deer: DEER,
  kit: KIT,
  hunter: HUNTER,
  soul: SOUL,
  boss: BLOOD_DEMON,
  fox: FOX,
  roc: ROC,
  general: GENERAL,
  taotie: TAOTIE,
  zhulong: ZHULONG,
  painter: PAINTER,
  ebolt: EBOLT,
  foxfire: FOXFIRE,
};

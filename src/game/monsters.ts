// Procedural pixel art for monsters and bosses.
// Each creature is drawn with a few shape primitives on a small character grid, then shaded
// (light from the top-left) and outlined, so it stays crisp pixel art but with far more detail
// than hand-typed rows. Every creature has 4 animation frames.
// Pure data: no DOM / Phaser, so build scripts can import it too.

interface Sprite {
  rows: string[];
  pal: Record<string, string>;
}

const PI = Math.PI;
const sin = Math.sin, cos = Math.cos;

class G {
  readonly w: number;
  readonly h: number;
  d: string[][];
  // 1px margin so the outline never gets clipped
  constructor(w: number, h: number) {
    this.w = w + 2;
    this.h = h + 2;
    this.d = Array.from({ length: this.h }, () => Array(this.w).fill('.'));
  }
  get(x: number, y: number): string {
    x = Math.round(x) + 1; y = Math.round(y) + 1;
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? '.' : this.d[y][x];
  }
  set(x: number, y: number, c: string): this {
    x = Math.round(x) + 1; y = Math.round(y) + 1;
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y][x] = c;
    return this;
  }
  rect(x: number, y: number, w: number, h: number, c: string): this {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
    return this;
  }
  ell(cx: number, cy: number, rx: number, ry: number, c: string): this {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / Math.max(rx, 0.5), dy = (y - cy) / Math.max(ry, 0.5);
        if (dx * dx + dy * dy <= 1.05) this.set(x, y, c);
      }
    return this;
  }
  disc(cx: number, cy: number, r: number, c: string): this {
    return this.ell(cx, cy, r, r, c);
  }
  // thick polyline whose radius is interpolated between points: [x, y, r]
  stroke(pts: number[][], c: string): this {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0, r0] = pts[i], [x1, y1, r1] = pts[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
      for (let k = 0; k <= n; k++) {
        const t = k / n, r = r0 + (r1 - r0) * t, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
        if (r < 0.6) this.set(x, y, c);
        else this.disc(x, y, r, c);
      }
    }
    return this;
  }
  line(x0: number, y0: number, x1: number, y1: number, c: string): this {
    return this.stroke([[x0, y0, 0], [x1, y1, 0]], c);
  }
  poly(pts: number[][], c: string): this {
    const ys = pts.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++)
      for (let x = Math.floor(Math.min(...pts.map((p) => p[0]))); x <= Math.ceil(Math.max(...pts.map((p) => p[0]))); x++) {
        let inside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [xi, yi] = pts[i], [xj, yj] = pts[j];
          if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
        }
        if (inside) this.set(x, y, c);
      }
    return this;
  }
  // top / left edges of a colour region get `light`, bottom / right edges get `dark`
  shade(base: string, light: string, dark: string, deep = 1): this {
    const snap = this.d.map((r) => [...r]);
    const is = (x: number, y: number) => y >= 0 && y < this.h && x >= 0 && x < this.w && snap[y][x] === base;
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (snap[y][x] !== base) continue;
        let up = !is(x, y - 1), dn = false;
        for (let k = 1; k <= deep; k++) if (!is(x, y + k) || !is(x + k, y)) dn = true;
        if (dn) this.d[y][x] = dark;
        else if (up || !is(x - 1, y)) this.d[y][x] = light;
      }
    return this;
  }
  outline(c: string): this {
    const snap = this.d.map((r) => [...r]);
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (snap[y][x] !== '.') continue;
        const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
          const v = snap[y + dy]?.[x + dx];
          return v !== undefined && v !== '.';
        });
        if (n) this.d[y][x] = c;
      }
    return this;
  }
  // soft aura: only fills transparent pixels, so call it after outline()
  glow(cx: number, cy: number, rx: number, ry: number, c: string): this {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        if (dx * dx + dy * dy <= 1 && this.get(x, y) === '.') this.set(x, y, c);
      }
    return this;
  }
  // deterministic stone / fur texture
  speckle(base: string, c: string, density: number, seed = 7): this {
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const hsh = Math.abs(Math.sin(x * 12.9898 + y * 78.233 + seed) * 43758.5453) % 1;
        if (this.d[y][x] === base && hsh < density) this.d[y][x] = c;
      }
    return this;
  }
  // copy the left half onto the right half (for front-facing figures)
  mirror(): this {
    for (const row of this.d) for (let x = 0; x < this.w / 2; x++) row[this.w - 1 - x] = row[x];
    return this;
  }
  sprite(pal: Record<string, string>): Sprite {
    return { rows: this.d.map((r) => r.join('')), pal };
  }
}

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
  g.speckle('b', 'a', 0.08).speckle('b', 'c', 0.06, 3);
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
  const W = 58, H = 60, g = new G(W, H), cx = W / 2 - 0.5;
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
  const W = 62, H = 46, g = new G(W, H);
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
  const W = 66, H = 46, g = new G(W, H), cx = W / 2 - 0.5;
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
  const W = 46, H = 58, g = new G(W, H), cx = 20;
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
  g.speckle('b', 'a', 0.06).speckle('b', 'c', 0.05, 3);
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

// ---------- boss projectiles (slightly bigger, animated-looking) ----------
const EBOLT: Sprite = {
  rows: ['..aaa..', '.abbba.', 'abbcbba', 'abcccba', 'abbcbba', '.abbba.', '..aaa..'],
  pal: { a: '#5a1a7a', b: '#c050f0', c: '#ffffff' },
};
const FOXFIRE: Sprite = {
  rows: ['...a...', '..aba..', '.abba..', '.abcba.', 'abccba.', 'abccbba', '.abbba.', '..aaa..'],
  pal: { a: '#2a6ad0', b: '#8ad8ff', c: '#ffffff' },
};

// ===================== hero =====================
// 剑修: white-and-cyan robed sword cultivator, topknot with a ribbon, sword on the back
export const HERO_FRAMES = frames((f) => {
  const g = new G(17, 21), s = swing(f), bob = f % 2 ? 0 : -0.5, rb = [0, 1, 0, -1][f];
  // ribbon trailing behind the topknot
  g.stroke([[6, 2 + bob, 0.6], [3, 2.5 + bob + rb * 0.5, 0.8], [0.5, 4 + bob + rb, 0.5]], 'f');
  // sword on the back (hilt over the shoulder)
  g.line(4, 6 + bob, 14.5, 16.5 + bob, 'm');
  g.line(3, 5 + bob, 4.5, 7 + bob, 'h').set(3, 4.6 + bob, 'g').rect(4.5, 7.5 + bob, 1.5, 1, 'g');
  // legs
  g.stroke([[7, 16, 1], [7 + s, 19, 0.8]], 'k').stroke([[10, 16, 1], [10 - s, 19, 0.8]], 'k');
  g.rect(6 + s, 19.5, 2.5, 1, 'k').rect(9 - s, 19.5, 2.5, 1, 'k');
  // robe
  g.poly([[5.5, 8.5 + bob], [11.5, 8.5 + bob], [13 + s * 0.4, 17.5], [4 + s * 0.4, 17.5]], 'e');
  g.shade('e', 'w', 'u');
  g.poly([[8, 9 + bob], [10.5, 9 + bob], [9.5 + s * 0.4, 17.5]], 'c');
  g.line(4 + s * 0.4, 17.5, 13 + s * 0.4, 17.5, 'f');
  g.rect(5.5, 12 + bob, 6.5, 1.2, 'f').set(11, 13 + bob, 'f').set(11.5, 14 + bob, 'f');
  // sleeve / arm swinging
  g.stroke([[10.5, 9.5 + bob, 1.5], [12 - s * 0.6, 12.5 + bob, 1.4]], 'e');
  g.shade('e', 'w', 'u');
  g.set(12.6 - s * 0.6, 13.6 + bob, 's');
  // head
  g.ell(9.2, 5.4 + bob, 3.8, 3.6, 's');
  g.shade('s', 't', 'n');
  // hair cap, back hair and topknot
  g.ell(8.8, 2.6 + bob, 3.9, 1.8, 'k').rect(5.2, 3 + bob, 2, 4.5, 'k').set(12, 3.6 + bob, 'k');
  g.disc(7.8, 0.4 + bob, 1.3, 'k');
  g.rect(6.6, 1.2 + bob, 2.4, 0.8, 'f');
  g.shade('k', 'j', 'k');
  g.rect(10.8, 5 + bob, 1, 1.6, 'k').set(10.8, 5 + bob, 'j'); // eye
  g.set(8.5, 7 + bob, 'p'); // blush
  return g.outline('o').sprite({ o: '#0a0a14', k: '#1c1c2c', j: '#3a3a56', s: '#f2c9a0', t: '#ffe0c0', n: '#c89a78', e: '#e8eef5', w: '#ffffff', u: '#b0c0d4', c: '#bcd0e0', f: '#4fd6e0', m: '#a8c8d8', h: '#8a5a2a', g: '#f0c060', p: '#f4a8a0' });
});

export const MONSTER_SPRITES: Record<string, Sprite[]> = {
  wolf: WOLF,
  bee: BEE,
  ghost: GHOST,
  golem: GOLEM,
  demon: DEMON,
  jiangshi: JIANGSHI,
  paper: PAPER,
  imp: IMP,
  magma: MAGMA,
  boss: BLOOD_DEMON,
  fox: FOX,
  roc: ROC,
  general: GENERAL,
  ebolt: [EBOLT],
  foxfire: [FOXFIRE],
};

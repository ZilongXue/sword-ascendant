import type Phaser from 'phaser';
import type { Fx, Hazard } from './GameScene';
import type { LightMap } from './light';
import { fxLevel, isLite } from './perf';
import { KY, UNDER, type Vfx } from './vfx';

// How every spell, blast and danger zone looks. The simulation only says what is where and how far
// along it is; both co-op sides draw from the same data.

const TAU = Math.PI * 2;
const { sin, cos, max, min } = Math;
const ease = (p: number) => 1 - (1 - p) ** 3;

// ---------------------------------------------------------------- things that shine
/** sprite name (without its frame number) → light colour, light radius at night, tail [width, length] */
const SHINE: Record<string, [number, number, [number, number]?]> = {
  sword: [0x58d8ff, 34, [9, 26]],
  qi: [0x60e0ff, 40],
  fireball: [0xff8a34, 62, [13, 34]],
  torb: [0xa078ff, 66, [12, 26]],
  ebolt: [0xc060ff, 40, [8, 22]],
  foxfire: [0x60b8ff, 44, [9, 24]],
  eye: [0xe060e0, 60],
  ghost: [0x4a9cff, 40],
  imp: [0xff7a30, 34],
  magma: [0xff7a30, 44],
  zhulong: [0xff9040, 120],
  boss: [0xff3850, 100],
  fox: [0xffb060, 90],
  roc: [0x80c0ff, 100],
  taotie: [0xa060ff, 90],
  deer: [0x90e8ff, 60],
  soul: [0xe0d0ff, 50],
  orb: [0x80c4ff, 40],
  pill: [0xff7050, 32],
  chest: [0xffd060, 44],
};
const known = new Map<string, (typeof SHINE)[string] | null>();
const shineOf = (key: string) => {
  let d = known.get(key);
  if (d === undefined) known.set(key, d = SHINE[key] ?? SHINE[key.replace(/\d+$/, '')] ?? null);
  return d;
};

/** tails behind, and light around everything on screen that glows */
export function drawAuras(v: Vfx, lm: LightMap, imgs: Iterable<Phaser.GameObjects.Image>, dt: number): void {
  if (isLite()) return;
  const lvl = fxLevel();
  v.dark = lm.night;
  let n = 0;
  for (const i of imgs) {
    const d = shineOf(i.texture.key);
    if (!d || !i.visible || i.alpha < 0.2) continue;
    if (++n > (lvl ? 40 : 130)) return;
    const [c, light, tail] = d, s = i.scaleX;
    if (light) lm.add(i.x, i.y, light * s, c, 0.6);
    if (tail && !lvl) v.tail(i, i.x, i.y, dt, tail[0] * s, tail[1] * s, c, 0.6, i.depth - 1);
  }
}

/** 火莲: a burning mandala around the hero */
export function drawLotus(v: Vfx, lm: LightMap, x: number, y: number, r: number, a: number): void {
  v.put('fx-dot', x, y, r * 1.9, r * 1.9 * KY, 0xff6a20, 0.2, { depth: UNDER });
  v.circle('fx-lotus', x, y, r, 0xff7a2a, 0.9, a * 0.5);
  v.circle('fx-lotus', x, y, r * 0.62, 0xffd060, 0.7, -a * 0.8);
  v.put('fx-ring', x, y, r * 2.1, r * 2.1 * KY, 0xff9030, 0.75 + 0.15 * sin(a * 5), { depth: UNDER });
  if (!isLite()) for (let i = 0; i < 8; i++) {
    const t = a * 0.8 + (i * TAU) / 8, f = 0.8 + 0.25 * sin(a * 9 + i * 2);
    v.put('fx-tail', x + cos(t) * r * 0.9, y + sin(t) * r * 0.9 * KY, 13 * f, 7, 0xff9a3a, 0.9, { rot: -Math.PI / 2, add: true, ox: 0.2, depth: UNDER + 1 });
  }
  lm.add(x, y, r * 1.8, 0xff8a3a, 0.45);
}

/** a boss about to charge */
export function drawCharge(v: Vfx, x1: number, y1: number, x2: number, y2: number, now: number): void {
  const p = 0.5 + 0.5 * sin(now * 22);
  v.beam(x1, y1, x2, y2, 20, 0xff2030, 0.4 + 0.25 * p, false, UNDER);
  v.beam(x1, y1, x2, y2, 5, 0xff3838, 0.7 + 0.3 * p, false, UNDER);
  v.put('fx-zone', x2, y2, 26, 26 * KY, 0xff3040, 0.7 + 0.3 * p, { depth: UNDER });
}

// ---------------------------------------------------------------- hazards
export function drawHazards(v: Vfx, lm: LightMap, o: Phaser.GameObjects.Graphics, hs: Hazard[], now: number, me: { x: number; y: number }, view: { x: number; y: number; width: number; height: number }): void {
  // 江山入画只给离自己最近的那幅画卷铺留白，免得两幅互相盖住
  let scroll: Hazard | null = null;
  const near = (h: Hazard) => (h.x - me.x) ** 2 + (h.y - me.y) ** 2;
  for (const h of hs) if (h.kind === 'scroll' && h.delay <= 0 && (!scroll || near(h) < near(scroll))) scroll = h;
  const under = { depth: UNDER }, shine = { add: true, depth: UNDER };
  for (const h of hs) {
    const w = h.r * 2, d = w * KY, { x, y, r } = h;
    /** 0 when the warning appears, 1 when it lands */
    const due = max(0, 1 - h.delay / max(0.01, h.d0 ?? 1));
    switch (h.kind) {
      case 'pool': {
        const a = min(1, h.life / 1.5);
        v.put('fx-pool', x, y, w * 1.08, d * 1.08, 0xb01028, 0.85 * a, under);
        v.put('fx-swirl', x, y, w * 0.8, d * 0.8, 0xff5060, 0.3 * a, under);
        v.put('fx-ring', x, y, w * (1.02 + 0.04 * sin(now * 4 + x)), d * 1.04, 0xff3048, 0.5 * a, shine);
        lm.add(x, y, r * 1.6, 0xff2840, 0.5 * a);
        break;
      }
      case 'zone': {
        const k = min(1, h.d0 ?? 0), pulse = 0.5 + 0.3 * sin(now * 5);
        v.circle('fx-bagua', x, y, r, 0xffd070, 0.75 + 0.25 * pulse, now * 0.35);
        v.put('fx-dot', x, y, w * k, d * k, 0xfff0a0, 0.35, shine);
        v.put('fx-ring', x, y, w * 1.05, d * 1.05, 0xffc850, pulse, shine);
        lm.add(x, y, r * 1.7, 0xffd070, 0.8);
        break;
      }
      case 'safe': {
        const pulse = 0.6 + 0.4 * sin(now * 14);
        v.circle('fx-seal', x, y, r, 0xffe14a, 0.7 + 0.3 * pulse, -now * 0.5);
        v.put('fx-dot', x, y, w, d, 0xffe14a, 0.3 + 0.2 * due, shine);
        v.put('st-beam', x, y - 60, r * 1.5, 120, 0xffe890, 0.5 * pulse, { add: true, depth: y });
        lm.add(x, y, r * 2.2, 0xffe890, 1);
        break;
      }
      case 'doom':
        // 天罚将至：整个画面泛红，越来越深
        v.put('fx-vignette', view.x + view.width / 2, view.y + view.height / 2, view.width + 20, view.height + 20, 0xb00020, 0.35 + 0.6 * due * (0.75 + 0.25 * sin(now * 18)));
        break;
      case 'noheal': {
        const a = min(1, h.life);
        v.put('fx-dot', x, y, w, d, 0x2a0a2a, 0.35 * a, under);
        v.circle('fx-seal', x, y, r, 0xc050c0, 0.85 * a, -now * 0.3);
        v.put('fx-ring', x, y, w * 1.04, d * 1.04, 0xe060e0, 0.5 * a, shine);
        lm.add(x, y, r * 1.4, 0xc050d0, 0.5 * a);
        break;
      }
      case 'frost': {
        // 寒霜精英的光环：圈里的人移动变慢
        const a = min(1, h.life);
        v.put('fx-dot', x, y, w, d, 0xa0e8ff, 0.16 * a, under);
        v.circle('fx-frost', x, y, r, 0xe0f8ff, 0.7 * a, now * 0.25);
        v.put('fx-ring', x, y, w * 1.05, d * 1.05, 0xa0e8ff, 0.6 * a, shine);
        lm.add(x, y, r * 1.5, 0x90d8ff, 0.5 * a);
        break;
      }
      case 'ember':
        if (h.delay > 0) { v.put('fx-zone', x, y, w, d, 0xff8a3d, 0.7, under); break; }
        {
          const a = min(1, h.life / 0.8), f = 0.75 + 0.25 * sin(now * 18 + x);
          v.put('fx-pool', x, y, w * 1.05, d * 1.05, 0xff6a20, 0.9 * a, under);
          v.glow(x, y - 2, r * 1.4, 0xff9030, 0.55 * a * f, UNDER + 1);
          for (let i = 0; i < 3; i++) v.put('fx-tail', x + (i - 1) * r * 0.45, y, r * (1 + 0.5 * sin(now * 13 + i * 2 + x)), r * 0.7, i === 1 ? 0xffe080 : 0xff8a30, 0.9 * a, { rot: -Math.PI / 2, add: true, ox: 0.1, depth: y });
          lm.add(x, y, r * 3, 0xff8a30, 0.8 * a * f);
        }
        break;
      case 'ink': {
        const a = min(1, h.life / 1.2);
        v.put('fx-ink', x, y, w * 1.4, d * 1.4, 0x14141e, 0.85 * a, { depth: UNDER, rot: x % 0.5 });
        v.put('fx-swirl', x, y, w * 0.8, d * 0.8, 0x6a6a90, 0.4 * a, under);
        break;
      }
      case 'scroll':
        if (h.delay > 0) { v.put('fx-ring', x, y, w * 1.06, d * 1.06, 0x14141e, 0.5 + 0.45 * sin(now * 20), under); break; }
        // 圈外留白：一圈很宽的宣纸色盖住画面；圈上是墨笔
        if (h === scroll) paper(o, x, y, r);
        o.lineStyle(5, 0x1a1a28, 0.85).strokeEllipse(x, y, w, d);
        o.lineStyle(2, 0x4a4a60, 0.6).strokeEllipse(x, y, w - 6, d - 5);
        for (let i = 0; i < 12; i++) {
          const a = (i * TAU) / 12 + sin(i * 7.3) * 0.2, s = 9 + (i % 3) * 5;
          v.put('fx-ink', x + cos(a) * r, y + sin(a) * r * KY, s, s, 0x14141e, 0.85, { rot: i, depth: 1e6 + 1 });
        }
        break;
      case 'beam': {
        const ex = x + cos(h.ang!) * h.len!, ey = y + sin(h.ang!) * h.len!;
        if (h.delay > 0) {
          v.beam(x, y, ex, ey, r * 3.4 * due + 3, 0xff2040, 0.4, false, UNDER);
          v.beam(x, y, ex, ey, 3, 0xff6070, 0.6 + 0.4 * sin(now * 30), true, UNDER);
          break;
        }
        const a = max(0, h.life / 0.3);
        if (h.ink) {
          v.beam(x, y, ex, ey, r * 4.4, 0x14141e, 0.95 * a, false);
          v.beam(x, y, ex, ey, r * 1.6, 0x5a5a78, 0.8 * a, false);
        } else {
          v.beam(x, y, ex, ey, r * 7 * (0.6 + 0.4 * a), 0xff2040, 0.8 * a);
          v.beam(x, y, ex, ey, r * 3 * a, 0xffe0e0, a);
          for (let i = 1; i < 6; i++) lm.add(x + ((ex - x) * i) / 6, y + ((ey - y) * i) / 6, r * 6, 0xff4050, a);
        }
        break;
      }
      default: {
        if (h.delay <= 0) break;
        // 远期预警只画淡淡的轮廓，快落下时才亮起来
        const k = max(0, 1 - h.delay / min(1.4, max(0.01, h.d0 ?? 1))), thunder = h.kind === 'strike', c = thunder ? 0x4ab0ff : 0xff2828;
        const blink = h.delay > 1.4 ? 0.1 : 0.55 + 0.45 * sin(now * 24);
        v.put('fx-zone', x, y, w, d, c, 0.55 + 0.4 * blink, under);
        v.put('fx-dot', x, y, w * k, d * k, c, 0.5, under);
        if (!isLite() && r > 14) v.circle(thunder ? 'fx-seal' : 'fx-bagua', x, y, r * 0.9, thunder ? 0xc8ecff : 0xffb0a0, 0.25 + 0.5 * k, now * (0.6 + k));
        lm.add(x, y, r * 1.4, c, 0.4 + 0.4 * k);
      }
    }
  }
}

/** rice paper covering everything outside a circle; triangles, because a very thick stroke leaks at its joints */
function paper(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number): void {
  const n = 48, R = r + 900;
  g.fillStyle(0xf4f0e6, 0.45);
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n, b = ((i + 1) * TAU) / n, p = (t: number, q: number): [number, number] => [x + cos(t) * q, y + sin(t) * q * KY];
    g.fillTriangle(...p(a, r), ...p(a, R), ...p(b, R));
    g.fillTriangle(...p(a, r), ...p(b, R), ...p(b, r));
  }
}

// ---------------------------------------------------------------- one-shot effects
export function drawFx(v: Vfx, lm: LightMap, f: Fx): void {
  const k = max(0, f.life / f.ml), p = 1 - k, { x, y, r, color: c } = f, under = { depth: UNDER }, shine = { add: true, depth: UNDER };
  switch (f.kind) {
    case 'ring': {
      const e = 0.3 + 0.7 * ease(p), w = r * 2.15 * e;
      v.put('fx-shock', x, y, w, w * KY, c, k, under);
      v.put('fx-ring', x, y, w, w * KY, c, k, under);
      v.put('fx-ring', x, y, w, w * KY, 0xffffff, k * 0.35, shine);
      if (p < 0.5) v.glow(x, y, r * 0.9, c, (0.5 - p) * 0.9, UNDER + 1);
      lm.add(x, y, r * 1.8, c, k * 0.8);
      break;
    }
    case 'flashRing': {
      const w = r * 2.1 * ease(p);
      v.put('fx-ring', x, y, w, w * KY, c, k);
      v.put('fx-ring', x, y, w * 0.8, w * 0.8 * KY, 0xffffff, k * 0.5, { add: true });
      if (r < 200) v.put('fx-flash', x, y, r * 1.5 * (0.4 + k), r * 1.5 * (0.4 + k), c, k * k, { add: true, rot: p });
      lm.add(x, y, min(220, r * 2), c, k);
      break;
    }
    case 'boom':
      v.boom(x, y, r, c, p);
      lm.add(x, y, r * 3.2, c, k * 1.2);
      break;
    case 'bolt':
    case 'strike': {
      const pts = f.pts!;
      v.bolt(pts, c, k, f.kind === 'strike' ? 1.7 : 1);
      if (f.kind === 'strike') {
        const e = ease(p);
        v.put('fx-ring', x, y, r * 2.8 * e, r * 2.8 * KY * e, c, k, shine);
        v.put('fx-shock', x, y, r * 2.4 * e, r * 2.4 * KY * e, 0x2a2440, k * 0.6, under);
        v.glow(x, y, r * 2, c, k * 0.8);
      }
      for (const [px, py] of pts) lm.add(px, py, f.kind === 'strike' ? 70 : 34, c, k);
      break;
    }
    case 'beam': {
      const [x2, y2] = f.pts![0], w = max(2, r) * (0.4 + 0.6 * k);
      v.beam(x, y, x2, y2, w * 5, c, 0.9 * k, lm.night > 0.35);
      v.beam(x, y, x2, y2, max(2, w * 1.6), 0xfff8ea, k);
      v.put('fx-flash', x, y, w * 7, w * 7, c, k, { add: true, rot: p * 2 });
      v.put('fx-flash', x2, y2, w * 9, w * 9, c, k, { add: true, rot: -p * 2 });
      for (let i = 0; i <= 4; i++) lm.add(x + ((x2 - x) * i) / 4, y + ((y2 - y) * i) / 4, 40 + w * 3, c, k);
      break;
    }
    case 'vortex': {
      const a = min(1, k * 2), rot = p * 9 * (f.ml > 1 ? 2 : 1);
      v.put('fx-dot', x, y, r * 2, r * 2 * KY, 0x1a0a2a, 0.35 * a, under);
      v.circle('fx-swirl', x, y, r, c, a, rot);
      v.circle('fx-swirl', x, y, r * 0.62, 0xe8d0ff, a * 0.7, rot * 1.6, true);
      v.put('fx-dot', x, y, 12, 10, 0x0a0410, 0.9 * a, { depth: UNDER + 2 });
      lm.add(x, y, r * 1.4, c, 0.7 * a);
      break;
    }
    case 'ink': {
      // 泼墨：一团墨迹溅开，四周甩出墨点
      const w = r * 3 * (0.55 + 0.45 * ease(p)), rot = (x + y) % TAU;
      v.put('fx-ink', x, y, w, w * KY, 0x12121c, 0.95 * min(1, k * 2), { rot });
      v.put('fx-ink', x - r * 0.1, y - r * 0.1, w * 0.6, w * 0.6 * KY, 0x4a4a6a, 0.5 * k, { rot: rot + 2 });
      break;
    }
    case 'hit': {
      // 命中火花：一团白闪，几道顺着挥击方向迸开的亮线
      const a = f.pts![0][0], s = r * (0.7 + 0.5 * ease(p));
      v.put('fx-flash', x, y, s * 2 * k, s * 2 * k, 0xffffff, 1, { rot: a, add: true });
      v.put('fx-flash', x, y, s * 2.8 * k, s * 1.5 * k, c, 0.9 * k, { rot: a, add: true });
      const n = isLite() ? 2 : 4;
      for (let i = 0; i < n; i++) {
        const t = a + (i - (n - 1) / 2) * 0.42, d = r * (0.5 + 2 * ease(p));
        v.put('fx-tail', x + cos(t) * d, y + sin(t) * d, r * 1.7 * k, max(1.5, r * 0.3 * k), i % 2 ? c : 0xffffff, 1, { rot: t, add: true, ox: 0.9 });
      }
      break;
    }
    case 'slash': {
      // 挥击：一弯刀光顺着挥动方向扫过去；转身斩是对称的两弯
      const [ang, half, dir] = f.pts![0], full = half > 3, sweep = full ? 3.4 : half * 0.9;
      const a = ang + dir * sweep * (ease(p) - 0.62), w = r * 2.1 * (0.82 + 0.18 * ease(p)), fade = min(1, k * 1.8);
      for (let i = 0; i < (full ? 2 : 1); i++) {
        const rot = a + i * Math.PI;
        v.put('fx-slash', x, y, w, w, c, fade, { rot });
        v.put('fx-slash', x, y, w * 0.94, w * 0.94, 0xffffff, fade * 0.75 * k, { rot: rot + dir * 0.1 });
        if (!isLite()) v.put('fx-slash', x, y, w * 0.9, w * 0.9, c, fade * 0.35, { rot: rot - dir * 0.35 });
      }
      lm.add(x + cos(ang) * r * 0.5, y + sin(ang) * r * 0.5, r * 1.6, c, k * 0.8);
      break;
    }
    case 'pillar': {
      // 光柱冲天（简约模式只留脚下一圈光）
      const w = r * (0.5 + 0.5 * k), H = 230 * min(1, p * 6 + 0.3);
      v.put('fx-ring', x, y, r * 5 * ease(p), r * 5 * KY * ease(p), c, k, shine);
      v.put('fx-dot', x, y, w * 4, w * 1.8, c, 0.6 * k, shine);
      if (isLite()) break;
      v.put('st-beam', x, y - H / 2, w * 4.6, H, c, 0.9 * k, { add: true });
      v.put('st-beam', x, y - H / 2, w * 1.5, H, 0xffffff, 0.85 * k, { add: true });
      v.circle('fx-bagua', x, y, r * 2, c, k, p * 2, true, UNDER + 1);
      lm.add(x, y, 150, c, 1.2 * k);
      break;
    }
  }
}
